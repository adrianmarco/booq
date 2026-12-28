"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Calendar,
  Download,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  UserX,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingText } from "@/components/motion/motion-primitives";
import {
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  canTransitionBookingStatus,
  downloadCsv,
  formatCurrency,
  type BookingStatus,
  type PaymentStatus,
} from "@/lib/utils";

interface BookingsClientProps {
  business: { id: string; name: string; currency: string; timezone: string };
  canManagePayments: boolean;
  initialQuery: string;
  initialSelectedId: string | null;
  initialBookings: any[];
  services: any[];
  staff: any[];
  customers: any[];
}

export function BookingsClient({
  business,
  canManagePayments,
  initialQuery,
  initialSelectedId,
  initialBookings,
  services,
  staff,
  customers,
}: BookingsClientProps) {
  const router = useRouter();
  const [bookings, setBookings] = useState(initialBookings);
  const [search, setSearch] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");

  // Detail modal
  const [selectedBooking, setSelectedBooking] = useState<any | null>(
    initialSelectedId
      ? initialBookings.find((b) => b.id === initialSelectedId) || null
      : null
  );
  const [internalNote, setInternalNote] = useState("");
  const [rescheduleAt, setRescheduleAt] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [busy, setBusy] = useState(false);

  // Create booking modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newServiceId, setNewServiceId] = useState(services[0]?.id || "");
  const [newStaffId, setNewStaffId] = useState(staff[0]?.id || "");
  const [newStartAt, setNewStartAt] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (paymentFilter !== "all" && b.payment_status !== paymentFilter) return false;
      if (staffFilter !== "all" && b.staff_id !== staffFilter) return false;
      if (serviceFilter !== "all" && b.service_id !== serviceFilter) return false;
      if (q) {
        const hay = [
          b.reference,
          b.customer?.full_name,
          b.customer?.email,
          b.customer?.phone,
          b.service?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, search, statusFilter, paymentFilter, staffFilter, serviceFilter]);

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!newCustomerName.trim() || !newServiceId || !newStartAt) {
      toast.error("Customer name, service, and date/time are required.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const svc = services.find((s) => s.id === newServiceId);
      if (!svc) return;

      // Match or create customer
      let customerId: string | null = null;
      if (newCustomerEmail.trim()) {
        const existing = customers.find(
          (c) => c.email.toLowerCase() === newCustomerEmail.trim().toLowerCase()
        );
        if (existing) customerId = existing.id;
      }

      if (!customerId) {
        const { data: cust, error: custErr } = await supabase
          .from("customers")
          .insert({
            business_id: business.id,
            full_name: newCustomerName.trim(),
            email: newCustomerEmail.trim().toLowerCase(),
            phone: newCustomerPhone.trim(),
          })
          .select("*")
          .single();
        if (custErr) {
          toast.error(custErr.message);
          return;
        }
        customerId = cust.id;
      }

      const start = new Date(newStartAt);
      const end = new Date(start.getTime() + svc.duration_minutes * 60000);
      const bufferEnd = new Date(
        end.getTime() + (svc.buffer_minutes || 0) * 60000
      );
      const ref = `BQ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      const { data: created, error } = await supabase
        .from("bookings")
        .insert({
          business_id: business.id,
          reference: ref,
          customer_id: customerId,
          service_id: svc.id,
          staff_id: newStaffId || null,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          buffer_end_at: bufferEnd.toISOString(),
          timezone: business.timezone,
          status: "confirmed",
          total_price_cents: svc.price_cents,
          currency: svc.currency || business.currency,
          customer_notes: newNotes.trim(),
        })
        .select(
          `*, customer:customers(id, full_name, email, phone), service:services(id, name, duration_minutes, price_cents), staff:staff_profiles(id, full_name, job_title)`
        )
        .single();

      if (error) {
        if (error.code === "23P01") {
          toast.error("Staff member already has an overlapping booking at that time.");
        } else {
          toast.error(error.message);
        }
        return;
      }

      await supabase.from("booking_status_history").insert({
        business_id: business.id,
        booking_id: created.id,
        from_status: null,
        to_status: "confirmed",
        note: "Created manually from dashboard",
      });

      setBookings((prev) => [{ ...created, history: [] }, ...prev]);
      setCreateOpen(false);
      setNewCustomerName("");
      setNewCustomerEmail("");
      setNewCustomerPhone("");
      setNewNotes("");
      toast.success(`Booking ${ref} created`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function updateBookingStatus(toStatus: BookingStatus) {
    if (!selectedBooking) return;
    const fromStatus = selectedBooking.status as BookingStatus;
    if (!canTransitionBookingStatus(fromStatus, toStatus)) {
      toast.error(`Cannot change status from ${fromStatus} to ${toStatus}.`);
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("bookings")
        .update({
          status: toStatus,
          ...(toStatus === "cancelled"
            ? { cancelled_at: new Date().toISOString() }
            : {}),
        })
        .eq("id", selectedBooking.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      const { data: histRow } = await supabase
        .from("booking_status_history")
        .insert({
          business_id: business.id,
          booking_id: selectedBooking.id,
          from_status: fromStatus,
          to_status: toStatus,
          note: `Updated from booking detail panel`,
        })
        .select("*")
        .single();

      const updated = {
        ...selectedBooking,
        status: toStatus,
        history: histRow
          ? [histRow, ...(selectedBooking.history || [])]
          : selectedBooking.history,
      };
      setSelectedBooking(updated);
      setBookings((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
      toast.success(`Status updated to ${BOOKING_STATUS_META[toStatus].label}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReschedule() {
    if (!selectedBooking || !rescheduleAt) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const durationMs =
        new Date(selectedBooking.end_at).getTime() -
        new Date(selectedBooking.start_at).getTime();
      const bufferMs =
        new Date(selectedBooking.buffer_end_at).getTime() -
        new Date(selectedBooking.end_at).getTime();
      const nextStart = new Date(rescheduleAt);
      const nextEnd = new Date(nextStart.getTime() + durationMs);
      const nextBuf = new Date(nextEnd.getTime() + bufferMs);

      const { error } = await supabase
        .from("bookings")
        .update({
          start_at: nextStart.toISOString(),
          end_at: nextEnd.toISOString(),
          buffer_end_at: nextBuf.toISOString(),
          status: "rescheduled",
        })
        .eq("id", selectedBooking.id);

      if (error) {
        toast.error(
          error.code === "23P01"
            ? "Time slot conflicts with another booking for this staff member."
            : error.message
        );
        return;
      }

      await supabase.from("booking_status_history").insert({
        business_id: business.id,
        booking_id: selectedBooking.id,
        from_status: selectedBooking.status,
        to_status: "rescheduled",
        note: `Rescheduled to ${nextStart.toLocaleString()}`,
      });

      const updated = {
        ...selectedBooking,
        start_at: nextStart.toISOString(),
        end_at: nextEnd.toISOString(),
        buffer_end_at: nextBuf.toISOString(),
        status: "rescheduled",
      };
      setSelectedBooking(updated);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setRescheduleAt("");
      toast.success("Booking rescheduled");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBooking) return;
    const cents = Math.round(parseFloat(payAmount || "0") * 100);
    if (cents <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const ref = `PAY-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const { data: payment, error: pErr } = await supabase
        .from("payments")
        .insert({
          business_id: business.id,
          booking_id: selectedBooking.id,
          customer_id: selectedBooking.customer_id,
          amount_cents: cents,
          currency: selectedBooking.currency,
          method: payMethod,
          status: "paid",
          reference: ref,
        })
        .select("*")
        .single();
      if (pErr) {
        toast.error(pErr.message);
        return;
      }

      await supabase.from("transactions").insert({
        business_id: business.id,
        booking_id: selectedBooking.id,
        payment_id: payment.id,
        customer_id: selectedBooking.customer_id,
        type: "payment",
        amount_cents: cents,
        currency: selectedBooking.currency,
        status: "completed",
        method: payMethod,
        reference: ref,
        description: `Payment for booking ${selectedBooking.reference}`,
      });

      const nextPaid = (selectedBooking.amount_paid_cents || 0) + cents;
      const nextPayStatus: PaymentStatus =
        nextPaid >= selectedBooking.total_price_cents ? "paid" : "partially_paid";

      await supabase
        .from("bookings")
        .update({ amount_paid_cents: nextPaid, payment_status: nextPayStatus })
        .eq("id", selectedBooking.id);

      const updated = {
        ...selectedBooking,
        amount_paid_cents: nextPaid,
        payment_status: nextPayStatus,
      };
      setSelectedBooking(updated);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setPayAmount("");
      toast.success(`Recorded ${formatCurrency(cents, selectedBooking.currency)} payment`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveInternalNotes() {
    if (!selectedBooking) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("bookings")
      .update({ internal_notes: internalNote })
      .eq("id", selectedBooking.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    const updated = { ...selectedBooking, internal_notes: internalNote };
    setSelectedBooking(updated);
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    toast.success("Internal note saved");
  }

  function exportBookingsCsv() {
    downloadCsv(
      `booq-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Reference", "Customer", "Email", "Service", "Staff", "Start", "Status", "Payment", "Total"],
      filtered.map((b) => [
        b.reference,
        b.customer?.full_name || "",
        b.customer?.email || "",
        b.service?.name || "",
        b.staff?.full_name || "",
        b.start_at,
        b.status,
        b.payment_status,
        (b.total_price_cents / 100).toFixed(2),
      ])
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Bookings"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Search, filter, manage statuses, record payments, and review full booking histories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/calendar">
            <Button variant="outline" size="sm">
              <Calendar className="h-4 w-4" /> Calendar View
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={exportBookingsCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Booking
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#69766B]" />
            <Input
              className="pl-9"
              placeholder="Search customer, email, phone, reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No Show</option>
          </Select>
          <Select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)}>
            <option value="all">All Services</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="all">All Payments</option>
            <option value="unpaid">Unpaid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </Select>
        </CardContent>
      </Card>

      {/* Bookings Table */}
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No bookings match your filters"
                description="Create a booking manually or share your public booking link to receive customer reservations."
                action={
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" /> Create Booking
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3E9E1] bg-[#F7F9F6] text-xs font-semibold uppercase text-[#69766B]">
                    <th className="px-4 py-3">Booking ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E9E1]">
                  {filtered.map((b) => {
                    const sMeta =
                      BOOKING_STATUS_META[b.status as BookingStatus] ||
                      BOOKING_STATUS_META.confirmed;
                    const pMeta =
                      PAYMENT_STATUS_META[b.payment_status as PaymentStatus] ||
                      PAYMENT_STATUS_META.unpaid;
                    const d = new Date(b.start_at);
                    return (
                      <tr
                        key={b.id}
                        className="hover:bg-[#F7F9F6]/80 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#245C35]">
                          {b.reference}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#17251B]">
                            {b.customer?.full_name || "Guest"}
                          </p>
                          <p className="text-xs text-[#69766B]">
                            {b.customer?.email || b.customer?.phone || ""}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#17251B]">
                          {b.service?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-[#69766B]">
                          {b.staff?.full_name || "Unassigned"}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#17251B]">
                            {d.toLocaleDateString()}
                          </p>
                          <p className="text-xs text-[#69766B]">
                            {d.toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#17251B]">
                          {formatCurrency(b.total_price_cents, b.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={`${sMeta.bg} ${sMeta.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${sMeta.dot}`} />
                            {sMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={`${pMeta.bg} ${pMeta.text}`}>
                            {pMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedBooking(b);
                              setInternalNote(b.internal_notes || "");
                              setPayAmount(
                                String(
                                  Math.max(
                                    0,
                                    (b.total_price_cents - (b.amount_paid_cents || 0)) / 100
                                  )
                                )
                              );
                            }}
                          >
                            Manage
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Booking"
        description="Manually schedule an appointment with server-side conflict checking."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Customer Full Name *</Label>
              <Input
                required
                placeholder="Taylor Kim"
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
              />
            </div>
            <div>
              <Label>Customer Email</Label>
              <Input
                type="email"
                placeholder="taylor@example.com"
                value={newCustomerEmail}
                onChange={(e) => setNewCustomerEmail(e.target.value)}
              />
            </div>
            <div>
              <Label>Customer Phone</Label>
              <Input
                placeholder="+1 (555) 234-5678"
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
              />
            </div>
            <div>
              <Label>Service *</Label>
              <Select
                required
                value={newServiceId}
                onChange={(e) => setNewServiceId(e.target.value)}
              >
                <option value="">Select a service</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.duration_minutes}m · {formatCurrency(s.price_cents, s.currency)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Assigned Staff</Label>
              <Select value={newStaffId} onChange={(e) => setNewStaffId(e.target.value)}>
                <option value="">Unassigned</option>
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.full_name} ({st.job_title})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Date &amp; Time *</Label>
              <Input
                type="datetime-local"
                required
                value={newStartAt}
                onChange={(e) => setNewStartAt(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Notes</Label>
              <Textarea
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E3E9E1] pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Booking
            </Button>
          </div>
        </form>
      </Modal>

      {/* Booking Detail Modal */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={
          selectedBooking
            ? `Booking ${selectedBooking.reference}`
            : "Booking Details"
        }
        description={
          selectedBooking
            ? `${selectedBooking.service?.name || "Appointment"} · ${new Date(
                selectedBooking.start_at
              ).toLocaleString()}`
            : undefined
        }
        maxWidth="xl"
      >
        {selectedBooking && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-1.5 text-xs">
                <p className="font-bold uppercase tracking-wide text-[#69766B]">
                  Customer
                </p>
                <p className="text-sm font-bold text-[#17251B]">
                  {selectedBooking.customer?.full_name}
                </p>
                <p className="text-[#69766B]">{selectedBooking.customer?.email}</p>
                <p className="text-[#69766B]">{selectedBooking.customer?.phone}</p>
              </div>
              <div className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-1.5 text-xs">
                <p className="font-bold uppercase tracking-wide text-[#69766B]">
                  Payment &amp; Status
                </p>
                <p className="text-sm font-bold text-[#245C35]">
                  Paid {formatCurrency(selectedBooking.amount_paid_cents || 0, selectedBooking.currency)}{" "}
                  / {formatCurrency(selectedBooking.total_price_cents, selectedBooking.currency)}
                </p>
                <p className="capitalize text-[#69766B]">
                  Booking: <strong>{selectedBooking.status.replace("_", " ")}</strong> · Payment:{" "}
                  <strong>{selectedBooking.payment_status.replace("_", " ")}</strong>
                </p>
              </div>
            </div>

            {/* State-machine enforced status actions */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#69766B]">
                Status Actions
              </p>
              <div className="flex flex-wrap gap-2">
                {canTransitionBookingStatus(selectedBooking.status, "confirmed") && (
                  <Button
                    size="sm"
                    onClick={() => updateBookingStatus("confirmed")}
                    disabled={busy}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm
                  </Button>
                )}
                {canTransitionBookingStatus(selectedBooking.status, "completed") && (
                  <Button
                    size="sm"
                    variant="forest"
                    onClick={() => updateBookingStatus("completed")}
                    disabled={busy}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                  </Button>
                )}
                {canTransitionBookingStatus(selectedBooking.status, "no_show") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateBookingStatus("no_show")}
                    disabled={busy}
                  >
                    <UserX className="h-3.5 w-3.5" /> No Show
                  </Button>
                )}
                {canTransitionBookingStatus(selectedBooking.status, "cancelled") && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => updateBookingStatus("cancelled")}
                    disabled={busy}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>

            {/* Reschedule */}
            {["pending", "confirmed", "rescheduled"].includes(selectedBooking.status) && (
              <div className="flex flex-wrap items-end gap-3 rounded-[10px] border border-[#E3E9E1] p-4">
                <div className="flex-1 min-w-[200px]">
                  <Label>Reschedule Appointment</Label>
                  <Input
                    type="datetime-local"
                    value={rescheduleAt}
                    onChange={(e) => setRescheduleAt(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !rescheduleAt}
                  onClick={handleReschedule}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Reschedule
                </Button>
              </div>
            )}

            {/* Record Manual Payment */}
            {canManagePayments && (
              <form
                onSubmit={handleRecordPayment}
                className="flex flex-wrap items-end gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4"
              >
                <div className="w-36">
                  <Label>Amount ({selectedBooking.currency})</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                <div className="w-40">
                  <Label>Method</Label>
                  <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                    <option value="cash">Cash</option>
                    <option value="card_in_person">Card (In-Person)</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <Button type="submit" size="sm" variant="forest" disabled={busy}>
                  <DollarSign className="h-3.5 w-3.5" /> Record Payment
                </Button>
              </form>
            )}

            {/* Internal Notes */}
            <div className="space-y-2">
              <Label>Internal Staff Notes</Label>
              <Textarea
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Private notes visible only to your team..."
              />
              <Button size="sm" variant="outline" onClick={saveInternalNotes}>
                Save Note
              </Button>
            </div>

            {/* Status History */}
            <div className="space-y-2 border-t border-[#E3E9E1] pt-4">
              <p className="text-xs font-bold uppercase tracking-wide text-[#69766B] flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Status History
              </p>
              {(selectedBooking.history || []).length === 0 ? (
                <p className="text-xs text-[#69766B]">No status changes logged yet.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {selectedBooking.history.map((h: any) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between rounded-lg bg-[#F7F9F6] px-3 py-2"
                    >
                      <span>
                        {h.from_status ? `${h.from_status} → ` : ""}
                        <strong className="capitalize text-[#245C35]">
                          {h.to_status.replace("_", " ")}
                        </strong>
                        {h.note ? ` — ${h.note}` : ""}
                      </span>
                      <span className="text-[#69766B]">
                        {new Date(h.created_at).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
