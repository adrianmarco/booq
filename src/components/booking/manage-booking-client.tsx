"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Calendar, Download, XCircle, RefreshCw, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import {
  BOOKING_STATUS_META,
  formatCurrency,
  generateIcsContent,
  type BookingStatus,
} from "@/lib/utils";

export function ManageBookingClient({
  token,
  initialBooking,
}: {
  token: string;
  initialBooking: any;
}) {
  const [booking, setBooking] = useState(initialBooking);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDateTime, setNewDateTime] = useState("");
  const [busy, setBusy] = useState(false);

  const meta =
    BOOKING_STATUS_META[booking.status as BookingStatus] ||
    BOOKING_STATUS_META.confirmed;

  const isMutable = ["pending", "confirmed", "rescheduled"].includes(booking.status);

  async function handleCancel() {
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("cancel_public_booking_by_token", {
        p_token: token,
        p_reason: cancelReason,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setBooking((prev: any) => ({
        ...prev,
        status: "cancelled",
        cancellation_reason: cancelReason || "Cancelled by customer",
      }));
      setShowCancel(false);
      toast.success("Your booking has been cancelled.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReschedule() {
    if (!newDateTime) {
      toast.error("Please select a new date and time.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc(
        "reschedule_public_booking_by_token",
        {
          p_token: token,
          p_new_start_at: new Date(newDateTime).toISOString(),
        }
      );
      if (error) {
        toast.error(error.message);
        return;
      }
      setBooking((prev: any) => ({
        ...prev,
        status: "rescheduled",
        start_at: data.start_at,
        end_at: data.end_at,
      }));
      setShowReschedule(false);
      toast.success("Your booking has been rescheduled!");
    } finally {
      setBusy(false);
    }
  }

  function downloadIcs() {
    const ics = generateIcsContent({
      title: `${booking.service?.name || "Appointment"} — ${booking.business?.name}`,
      description: `Reference: ${booking.reference}`,
      location: booking.business?.address || booking.business?.name || "",
      startIso: booking.start_at,
      endIso: booking.end_at,
      uid: booking.id,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `booq-${booking.reference}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F7F9F6] px-4 py-12">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BooqLogo variant="compact" size="sm" />
          </Link>
          <Badge className={`${meta.bg} ${meta.text}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </Badge>
        </div>

        <Card>
          <CardContent className="p-6 space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#69766B]">
                Booking Reference: {booking.reference}
              </p>
              <h1 className="mt-1 font-heading text-2xl font-extrabold text-[#17251B]">
                {booking.service?.name || "Appointment"}
              </h1>
              <p className="text-sm text-[#69766B]">{booking.business?.name}</p>
            </div>

            <div className="rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#69766B]">Date &amp; Time</span>
                <span className="font-semibold text-[#17251B]">
                  {new Date(booking.start_at).toLocaleString()}
                </span>
              </div>
              {booking.staff && (
                <div className="flex justify-between">
                  <span className="text-[#69766B]">Specialist</span>
                  <span className="font-semibold text-[#17251B]">
                    {booking.staff.full_name}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#69766B]">Booked For</span>
                <span className="font-semibold text-[#17251B]">
                  {booking.customer?.full_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#69766B]">Amount</span>
                <span className="font-semibold text-[#245C35]">
                  {formatCurrency(booking.total_price_cents, booking.currency)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={downloadIcs}>
                <Download className="h-4 w-4" /> Add to Calendar
              </Button>
              {isMutable && booking.settings?.allow_customer_reschedule && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setShowReschedule(!showReschedule);
                    setShowCancel(false);
                  }}
                >
                  <RefreshCw className="h-4 w-4" /> Reschedule
                </Button>
              )}
              {isMutable && booking.settings?.allow_customer_cancel && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => {
                    setShowCancel(!showCancel);
                    setShowReschedule(false);
                  }}
                >
                  <XCircle className="h-4 w-4" /> Cancel Booking
                </Button>
              )}
            </div>

            {showReschedule && (
              <div className="space-y-3 rounded-[10px] border border-[#A9D48F] bg-[#EAF2E6]/50 p-4">
                <Label>Select New Date &amp; Time</Label>
                <Input
                  type="datetime-local"
                  value={newDateTime}
                  onChange={(e) => setNewDateTime(e.target.value)}
                />
                <Button onClick={handleReschedule} disabled={busy} size="sm">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm New Time
                </Button>
              </div>
            )}

            {showCancel && (
              <div className="space-y-3 rounded-[10px] border border-rose-200 bg-rose-50/70 p-4">
                <Label>Reason for cancellation (optional)</Label>
                <Input
                  placeholder="Schedule conflict..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <Button
                  variant="danger"
                  onClick={handleCancel}
                  disabled={busy}
                  size="sm"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm Cancellation
                </Button>
              </div>
            )}

            {booking.settings?.cancellation_policy && (
              <p className="border-t border-[#E3E9E1] pt-3 text-xs text-[#69766B]">
                <strong>Cancellation Policy:</strong>{" "}
                {booking.settings.cancellation_policy}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="text-center">
          <Link
            href={`/book/${booking.business?.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#245C35] hover:underline"
          >
            <Calendar className="h-4 w-4" /> Book another appointment with{" "}
            {booking.business?.name}
          </Link>
        </div>
      </div>
    </div>
  );
}
