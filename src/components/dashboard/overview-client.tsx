"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  CalendarCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  DollarSign,
  AlertCircle,
  ArrowUpRight,
  Copy,
  Plus,
  Activity,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingNumber } from "@/components/ui/rolling-number";
import { RollingText } from "@/components/motion/motion-primitives";
import {
  OnboardingChecklist,
  type ChecklistItem,
} from "@/components/dashboard/onboarding-checklist";
import {
  BOOKING_STATUS_META,
  canTransitionBookingStatus,
  formatCurrency,
  type BookingStatus,
} from "@/lib/utils";

interface OverviewProps {
  business: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    is_published: boolean;
  };
  bookings: Array<{
    id: string;
    reference: string;
    start_at: string;
    end_at: string;
    status: BookingStatus;
    payment_status: string;
    total_price_cents: number;
    amount_paid_cents: number;
    currency: string;
    created_at: string;
    customer: { id: string; full_name: string; email: string } | null;
    service: { id: string; name: string } | null;
    staff: { id: string; full_name: string } | null;
  }>;
  activity: Array<{
    id: string;
    from_status: string | null;
    to_status: string;
    note: string;
    created_at: string;
    reference: string;
    customer_name: string;
  }>;
  activeServiceCount: number;
  activeStaffCount: number;
  checklistItems?: ChecklistItem[];
  checklistDismissed?: boolean;
  checklistCollapsed?: boolean;
}

type DateRangeKey = "today" | "week" | "month" | "30d";

export function DashboardOverviewClient({
  business,
  bookings,
  activity,
  activeServiceCount,
  checklistItems = [],
  checklistDismissed = false,
  checklistCollapsed = false,
}: OverviewProps) {
  const router = useRouter();
  const [range, setRange] = useState<DateRangeKey>("30d");
  const [busyId, setBusyId] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);

  const filteredBookings = useMemo(() => {
    const start = new Date(now);
    if (range === "today") {
      start.setHours(0, 0, 0, 0);
    } else if (range === "week") {
      start.setDate(start.getDate() - 7);
    } else if (range === "month") {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
    } else {
      start.setDate(start.getDate() - 30);
    }
    return bookings.filter((b) => new Date(b.start_at) >= start);
  }, [bookings, range, now]);

  const metrics = useMemo(() => {
    const total = filteredBookings.length;
    const upcoming = bookings.filter(
      (b) =>
        new Date(b.start_at) >= now &&
        (b.status === "confirmed" || b.status === "pending" || b.status === "rescheduled")
    ).length;
    const completed = filteredBookings.filter((b) => b.status === "completed").length;
    const cancelled = filteredBookings.filter((b) => b.status === "cancelled").length;
    const pending = bookings.filter((b) => b.status === "pending").length;
    const cancellationRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;
    const revenueCents = filteredBookings
      .filter((b) => b.status !== "cancelled")
      .reduce((acc, b) => acc + (b.amount_paid_cents > 0 ? b.amount_paid_cents : b.total_price_cents), 0);

    return {
      total,
      upcoming,
      completed,
      cancellationRate,
      revenueCents,
      pending,
    };
  }, [filteredBookings, bookings, now]);

  const chartData = useMemo(() => {
    const daysCount = range === "today" ? 1 : range === "week" ? 7 : 14;
    const buckets: Record<
      string,
      { label: string; bookings: number; completed: number; cancelled: number; revenue: number }
    > = {};

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      buckets[key] = {
        label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        bookings: 0,
        completed: 0,
        cancelled: 0,
        revenue: 0,
      };
    }

    for (const b of filteredBookings) {
      const key = b.start_at.slice(0, 10);
      if (!buckets[key]) continue;
      buckets[key].bookings += 1;
      if (b.status === "completed") buckets[key].completed += 1;
      if (b.status === "cancelled") buckets[key].cancelled += 1;
      if (b.status !== "cancelled") {
        buckets[key].revenue += Math.round((b.total_price_cents || 0) / 100);
      }
    }

    return Object.values(buckets);
  }, [filteredBookings, range, now]);

  const upcomingList = useMemo(() => {
    return [...bookings]
      .filter(
        (b) =>
          new Date(b.start_at) >= now &&
          ["pending", "confirmed", "rescheduled"].includes(b.status)
      )
      .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
      .slice(0, 6);
  }, [bookings, now]);

  async function quickUpdateStatus(
    bookingId: string,
    fromStatus: BookingStatus,
    toStatus: BookingStatus
  ) {
    if (!canTransitionBookingStatus(fromStatus, toStatus)) {
      toast.error(`Cannot transition booking from ${fromStatus} to ${toStatus}`);
      return;
    }
    setBusyId(bookingId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("bookings")
        .update({
          status: toStatus,
          ...(toStatus === "cancelled" ? { cancelled_at: new Date().toISOString() } : {}),
        })
        .eq("id", bookingId);
      if (error) {
        toast.error(error.message);
        return;
      }
      await supabase.from("booking_status_history").insert({
        business_id: business.id,
        booking_id: bookingId,
        from_status: fromStatus,
        to_status: toStatus,
        note: `Quick action from dashboard overview`,
      });
      toast.success(`Booking marked as ${BOOKING_STATUS_META[toStatus].label}`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const kpiCards = [
    {
      label: "Total Bookings",
      numValue: metrics.total,
      format: "integer" as const,
      sub: `In selected range`,
      icon: CalendarCheck2,
      accent: "bg-[#EAF2E6] text-[#245C35]",
    },
    {
      label: "Upcoming Appointments",
      numValue: metrics.upcoming,
      format: "integer" as const,
      sub: "Scheduled ahead",
      icon: Clock,
      accent: "bg-[#EAF2E6] text-[#245C35]",
    },
    {
      label: "Completed",
      numValue: metrics.completed,
      format: "integer" as const,
      sub: "Fulfilled appointments",
      icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Cancellation Rate",
      numValue: metrics.cancellationRate,
      format: "percent" as const,
      sub: "Of bookings in range",
      icon: XCircle,
      accent: "bg-rose-50 text-rose-700",
    },
    {
      label: "Revenue",
      numValue: metrics.revenueCents,
      format: "currency" as const,
      sub: "Booked & recorded",
      icon: DollarSign,
      accent: "bg-[#EAF2E6] text-[#245C35]",
    },
    {
      label: "Pending Confirmations",
      numValue: metrics.pending,
      format: "integer" as const,
      sub: "Awaiting review",
      icon: AlertCircle,
      accent: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Overview"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Live operational metrics calculated directly from your workspace records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const url = `${window.location.origin}/book/${business.slug}`;
              navigator.clipboard.writeText(url);
              toast.success("Public booking link copied!");
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Copy Booking Link
          </Button>
          <Link href="/dashboard/bookings">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" /> New Booking
            </Button>
          </Link>
        </div>
      </div>

      {/* Dynamic Onboarding Checklist */}
      {checklistItems.length > 0 && (
        <OnboardingChecklist
          businessId={business.id}
          items={checklistItems}
          initialDismissed={checklistDismissed}
          initialCollapsed={checklistCollapsed}
        />
      )}

      {/* Publishing / Setup Banner if needed */}
      {(!business.is_published || activeServiceCount === 0) && (
        <div className="flex flex-col justify-between gap-3 rounded-[12px] border border-[#A9D48F] bg-[#EAF2E6] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-heading text-sm font-bold text-[#245C35]">
              {!business.is_published
                ? "Your public booking page is currently in draft mode."
                : "Add your first service to start accepting bookings."}
            </p>
            <p className="text-xs text-[#245C35]/80">
              Configure your services and publish your booking page so customers can book online.
            </p>
          </div>
          <div className="flex gap-2">
            {activeServiceCount === 0 && (
              <Link href="/dashboard/services">
                <Button size="sm" variant="forest">
                  Add Services
                </Button>
              </Link>
            )}
            {!business.is_published && (
              <Link href="/dashboard/booking-page">
                <Button size="sm">Publish Page</Button>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((k, idx) => {
          const Icon = k.icon;
          return (
            <Card
              key={k.label}
              className="booq-stagger-item transition-all hover:-translate-y-0.5"
              style={{ animationDelay: `${idx * 45}ms` }}
            >
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#69766B]">
                    {k.label}
                  </p>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
                    <RollingNumber
                      value={k.numValue}
                      format={k.format}
                      currency={business.currency}
                    />
                  </p>
                  <p className="mt-1 text-xs text-[#69766B]">{k.sub}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${k.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Chart + Activity Feed */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Bookings Overview</CardTitle>
              <CardDescription>
                Daily booking volume and completed appointments
              </CardDescription>
            </div>
            <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] p-0.5 text-xs">
              {(
                [
                  { id: "today", label: "Today" },
                  { id: "week", label: "Week" },
                  { id: "month", label: "Month" },
                  { id: "30d", label: "30 Days" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`rounded-[7px] px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                    range === opt.id
                      ? "bg-[#245C35] text-white"
                      : "text-[#69766B] hover:text-[#17251B]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="booqGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#78B957" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#78B957" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="forestGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#245C35" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#245C35" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E9E1" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#69766B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#69766B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #E3E9E1",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  name="Total Bookings"
                  stroke="#245C35"
                  strokeWidth={2.2}
                  fill="url(#forestGreenFill)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#78B957"
                  strokeWidth={2}
                  fill="url(#booqGreenFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#245C35]" /> Recent Activity
            </CardTitle>
            <CardDescription>Live booking status updates</CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#69766B]">
                Activity will appear here as bookings are created and updated.
              </p>
            ) : (
              <ul className="space-y-3">
                {activity.slice(0, 7).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-2.5 border-b border-[#E3E9E1] pb-2.5 last:border-0 last:pb-0"
                  >
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#78B957]" />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-medium text-[#17251B]">
                        <span className="font-semibold">{item.customer_name}</span>{" "}
                        {item.reference ? `(${item.reference})` : ""} marked{" "}
                        <span className="font-semibold capitalize text-[#245C35]">
                          {item.to_status.replace("_", " ")}
                        </span>
                      </p>
                      {item.note && (
                        <p className="truncate text-[#69766B]">{item.note}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-[#69766B]">
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Appointments */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Upcoming Appointments</CardTitle>
            <CardDescription>Your next scheduled bookings</CardDescription>
          </div>
          <Link
            href="/dashboard/bookings"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#245C35] hover:underline"
          >
            View all bookings <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {upcomingList.length === 0 ? (
            <EmptyState
              title="No upcoming appointments yet"
              description="Share your public booking link or create a booking manually to see upcoming appointments here."
              action={
                <Link href="/dashboard/bookings">
                  <Button size="sm">Create Booking</Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3E9E1] text-xs font-semibold uppercase text-[#69766B]">
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Service</th>
                    <th className="py-2.5 pr-4">Staff</th>
                    <th className="py-2.5 pr-4">Date &amp; Time</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E9E1]">
                  {upcomingList.map((b) => {
                    const meta = BOOKING_STATUS_META[b.status];
                    const d = new Date(b.start_at);
                    return (
                      <tr key={b.id} className="hover:bg-[#F7F9F6]/60">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#17251B]">
                            {b.customer?.full_name || "Guest"}
                          </p>
                          <p className="text-xs text-[#69766B]">{b.reference}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#17251B]">
                          {b.service?.name || "—"}
                        </td>
                        <td className="py-3 pr-4 text-[#69766B]">
                          {b.staff?.full_name || "Unassigned"}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#17251B]">
                            {d.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                          <p className="text-xs text-[#69766B]">
                            {d.toLocaleTimeString("en-US", {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge className={`${meta.bg} ${meta.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {b.status === "pending" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={busyId === b.id}
                                onClick={() =>
                                  quickUpdateStatus(b.id, b.status, "confirmed")
                                }
                              >
                                Confirm
                              </Button>
                            )}
                            {b.status === "confirmed" && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === b.id}
                                onClick={() =>
                                  quickUpdateStatus(b.id, b.status, "completed")
                                }
                              >
                                Complete
                              </Button>
                            )}
                            <Link href={`/dashboard/bookings?id=${b.id}`}>
                              <Button size="sm" variant="ghost">
                                Details
                              </Button>
                            </Link>
                          </div>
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
    </div>
  );
}
