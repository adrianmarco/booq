import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createGoogleCalendarEvent,
  getValidGoogleAccessToken,
  sendGmailMessage,
} from "@/lib/google";

function formatBookingDateTime(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: timezone || "UTC",
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

/**
 * Post-booking external sync for Google Calendar and Gmail notifications.
 * Uses token-gated SECURITY DEFINER RPCs so unauthenticated public bookings
 * can trigger the business owner's Google Calendar & Gmail integrations safely.
 */
export async function POST(request: Request) {
  const { bookingId, manageToken } = await request.json().catch(() => ({}));
  if (!bookingId) {
    return NextResponse.json({ error: "bookingId is required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: payload, error: rpcErr } = await supabase.rpc(
    "get_booking_sync_payload",
    {
      p_booking_id: bookingId,
      p_manage_token: manageToken || null,
    }
  );

  if (rpcErr || !payload || !payload.booking) {
    return NextResponse.json({ skipped: true });
  }

  const booking = payload.booking;
  const customer = payload.customer || {};
  const service = payload.service || {};
  const business = payload.business || {};
  const calSecret = payload.google_calendar;
  const gmailSecret = payload.gmail;

  const results: Record<string, string> = {};
  const dateStr = formatBookingDateTime(
    booking.start_at,
    booking.timezone || "UTC"
  );

  // 1. Google Calendar Sync (adds to owner's calendar + invites customer)
  if (calSecret?.encrypted_payload) {
    try {
      const { accessToken, updatedEncryptedPayload } =
        await getValidGoogleAccessToken(calSecret.encrypted_payload);

      const evt = await createGoogleCalendarEvent({
        accessToken,
        summary: `${service.name || "Appointment"} — ${customer.full_name || "Customer"}`,
        description: `Booking Reference: ${booking.reference}\nCustomer: ${customer.full_name || ""}\nEmail: ${customer.email || ""}\nPhone: ${customer.phone || ""}`,
        startIso: booking.start_at,
        endIso: booking.end_at,
        attendeeEmail: customer.email || undefined,
        timezone: booking.timezone || "UTC",
      });

      await supabase.rpc("record_booking_sync_result", {
        p_booking_id: booking.id,
        p_manage_token: manageToken || null,
        p_provider: "google_calendar",
        p_updated_encrypted_payload: updatedEncryptedPayload || null,
        p_calendar_status: evt ? "success" : "failed",
        p_external_event_id: evt?.id || null,
        p_error_message: evt ? null : "Calendar API did not return event id",
      });
      results.calendar = evt ? "synced" : "failed";
    } catch (err: any) {
      await supabase.rpc("record_booking_sync_result", {
        p_booking_id: booking.id,
        p_manage_token: manageToken || null,
        p_provider: "google_calendar",
        p_calendar_status: "failed",
        p_error_message: err?.message || "Calendar sync error",
      });
      results.calendar = "failed";
    }
  } else {
    results.calendar = "not_connected";
  }

  // 2. Gmail Notifications (both Business Owner AND Customer)
  if (gmailSecret?.encrypted_payload) {
    try {
      const { accessToken, updatedEncryptedPayload } =
        await getValidGoogleAccessToken(gmailSecret.encrypted_payload);

      if (updatedEncryptedPayload) {
        await supabase.rpc("record_booking_sync_result", {
          p_booking_id: booking.id,
          p_manage_token: manageToken || null,
          p_provider: "gmail",
          p_updated_encrypted_payload: updatedEncryptedPayload,
        });
      }

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "https://booq-ebon.vercel.app";
      const ownerTo =
        business.email || gmailSecret.account_email || business.owner_email;

      const emailTasks: Promise<any>[] = [];

      if (ownerTo) {
        emailTasks.push(
          sendGmailMessage({
            accessToken,
            to: ownerTo,
            subject: `New Booking: ${service.name || "Appointment"} (${booking.reference})`,
            htmlBody: `<div style="font-family:Inter,Arial,sans-serif;color:#17251B;max-width:560px;line-height:1.5;">
              <h2 style="color:#245C35;margin-bottom:8px;">New Booking Received</h2>
              <p>A new appointment has been booked for <strong>${business.name || "your business"}</strong>.</p>
              <div style="background:#F7F9F6;border:1px solid #E3E9E1;border-radius:10px;padding:16px;margin:16px 0;">
                <p style="margin:4px 0;"><strong>Customer:</strong> ${customer.full_name || "Guest"}</p>
                <p style="margin:4px 0;"><strong>Email:</strong> ${customer.email || "—"}</p>
                <p style="margin:4px 0;"><strong>Phone:</strong> ${customer.phone || "—"}</p>
                <p style="margin:4px 0;"><strong>Service:</strong> ${service.name || "Appointment"}</p>
                <p style="margin:4px 0;"><strong>Date &amp; Time:</strong> ${dateStr} (${booking.timezone || "UTC"})</p>
                <p style="margin:4px 0;"><strong>Reference:</strong> ${booking.reference}</p>
              </div>
              <p><a href="${appUrl}/dashboard/bookings?id=${booking.id}" style="display:inline-block;background:#245C35;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Manage Booking in booq</a></p>
            </div>`,
          })
        );
      }

      if (customer.email) {
        emailTasks.push(
          sendGmailMessage({
            accessToken,
            to: customer.email,
            subject: `Booking Confirmed — ${business.name || "booq"} (${booking.reference})`,
            htmlBody: `<div style="font-family:Inter,Arial,sans-serif;color:#17251B;max-width:560px;line-height:1.5;">
              <h2 style="color:#245C35;margin-bottom:8px;">Your Booking is Confirmed!</h2>
              <p>Hi ${customer.full_name || "there"},</p>
              <p>Thank you for booking with <strong>${business.name || "us"}</strong>. Here are your appointment details:</p>
              <div style="background:#F7F9F6;border:1px solid #E3E9E1;border-radius:10px;padding:16px;margin:16px 0;">
                <p style="margin:4px 0;"><strong>Service:</strong> ${service.name || "Appointment"}</p>
                <p style="margin:4px 0;"><strong>Date &amp; Time:</strong> ${dateStr} (${booking.timezone || "UTC"})</p>
                <p style="margin:4px 0;"><strong>Reference:</strong> ${booking.reference}</p>
              </div>
              <p><a href="${appUrl}/book/manage/${booking.manage_token}" style="display:inline-block;background:#78B957;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">View, Reschedule, or Cancel Booking</a></p>
            </div>`,
          })
        );
      }

      const settled = await Promise.all(emailTasks);
      results.gmail = settled.every(Boolean) ? "sent" : "partial";
    } catch {
      results.gmail = "failed";
    }
  } else {
    results.gmail = "not_connected";
  }

  return NextResponse.json({ ok: true, results });
}
