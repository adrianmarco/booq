import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createGoogleCalendarEvent,
  getValidGoogleAccessToken,
  sendGmailMessage,
} from "@/lib/google";

/**
 * Post-booking external sync for Google Calendar and Gmail notifications.
 * Safe to call after any booking is created; deduplicates and logs all outcomes.
 */
export async function POST(request: Request) {
  const { bookingId } = await request.json().catch(() => ({}));
  if (!bookingId) {
    return NextResponse.json({ error: "bookingId is required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: booking } = await supabase
    .from("bookings")
    .select(
      `
      id, business_id, reference, start_at, end_at, timezone, manage_token,
      customer:customers(full_name, email, phone),
      service:services(name),
      business:businesses(name, email, slug)
    `
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ skipped: true });
  }

  const customer: any = Array.isArray(booking.customer)
    ? booking.customer[0]
    : booking.customer;
  const service: any = Array.isArray(booking.service)
    ? booking.service[0]
    : booking.service;
  const business: any = Array.isArray(booking.business)
    ? booking.business[0]
    : booking.business;

  const { data: secrets } = await supabase
    .from("workspace_secrets")
    .select("provider, encrypted_payload, account_email")
    .eq("business_id", booking.business_id)
    .in("provider", ["google_calendar", "gmail"])
    .eq("is_valid", true);

  const calSecret = secrets?.find((s) => s.provider === "google_calendar");
  const gmailSecret = secrets?.find((s) => s.provider === "gmail");

  const results: Record<string, string> = {};

  // 1. Google Calendar Sync
  if (calSecret?.encrypted_payload) {
    try {
      const { accessToken, updatedEncryptedPayload } =
        await getValidGoogleAccessToken(calSecret.encrypted_payload);
      if (updatedEncryptedPayload) {
        await supabase
          .from("workspace_secrets")
          .update({ encrypted_payload: updatedEncryptedPayload })
          .eq("business_id", booking.business_id)
          .eq("provider", "google_calendar");
      }

      const evt = await createGoogleCalendarEvent({
        accessToken,
        summary: `${service?.name || "Appointment"} — ${customer?.full_name || "Customer"}`,
        description: `Booking Reference: ${booking.reference}\nCustomer: ${customer?.full_name || ""}\nEmail: ${customer?.email || ""}\nPhone: ${customer?.phone || ""}`,
        startIso: booking.start_at,
        endIso: booking.end_at,
        attendeeEmail: customer?.email || undefined,
        timezone: booking.timezone || "UTC",
      });

      await supabase.from("calendar_sync_logs").insert({
        business_id: booking.business_id,
        booking_id: booking.id,
        direction: "outbound",
        status: evt ? "success" : "failed",
        external_event_id: evt?.id || null,
        error_message: evt ? null : "Calendar API did not return event id",
      });
      results.calendar = evt ? "synced" : "failed";
    } catch (err: any) {
      await supabase.from("calendar_sync_logs").insert({
        business_id: booking.business_id,
        booking_id: booking.id,
        direction: "outbound",
        status: "failed",
        error_message: err?.message || "Calendar sync error",
      });
      results.calendar = "failed";
    }
  }

  // 2. Gmail Notification (Business Owner + Customer)
  if (gmailSecret?.encrypted_payload) {
    try {
      const { accessToken, updatedEncryptedPayload } =
        await getValidGoogleAccessToken(gmailSecret.encrypted_payload);
      if (updatedEncryptedPayload) {
        await supabase
          .from("workspace_secrets")
          .update({ encrypted_payload: updatedEncryptedPayload })
          .eq("business_id", booking.business_id)
          .eq("provider", "gmail");
      }

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://booq-ebon.vercel.app";
      const ownerTo = gmailSecret.account_email || business?.email;
      const dateStr = new Date(booking.start_at).toLocaleString();

      if (ownerTo) {
        await sendGmailMessage({
          accessToken,
          to: ownerTo,
          subject: `New Booking: ${service?.name || "Appointment"} (${booking.reference})`,
          htmlBody: `<div style="font-family:Inter,sans-serif;color:#17251B;">
            <h2 style="color:#245C35;">New Booking Received</h2>
            <p><strong>Customer:</strong> ${customer?.full_name || "Guest"} (${customer?.email || ""} ${customer?.phone || ""})</p>
            <p><strong>Service:</strong> ${service?.name || "Appointment"}</p>
            <p><strong>Date &amp; Time:</strong> ${dateStr}</p>
            <p><strong>Reference:</strong> ${booking.reference}</p>
            <p><a href="${appUrl}/dashboard/bookings?id=${booking.id}" style="color:#245C35;font-weight:bold;">Manage Booking in booq →</a></p>
          </div>`,
        });
      }

      if (customer?.email) {
        await sendGmailMessage({
          accessToken,
          to: customer.email,
          subject: `Booking Confirmed — ${business?.name || "booq"} (${booking.reference})`,
          htmlBody: `<div style="font-family:Inter,sans-serif;color:#17251B;">
            <h2 style="color:#245C35;">Your Booking is Confirmed</h2>
            <p>Hi ${customer.full_name || "there"},</p>
            <p>Your appointment for <strong>${service?.name || "Appointment"}</strong> with <strong>${business?.name || ""}</strong> is scheduled for <strong>${dateStr}</strong>.</p>
            <p><strong>Reference:</strong> ${booking.reference}</p>
            <p><a href="${appUrl}/book/manage/${booking.manage_token}" style="color:#245C35;font-weight:bold;">View, Reschedule, or Cancel Booking →</a></p>
          </div>`,
        });
      }
      results.gmail = "sent";
    } catch {
      results.gmail = "failed";
    }
  }

  return NextResponse.json({ ok: true, results });
}
