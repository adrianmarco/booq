"use client";

import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RollingNumber } from "@/components/ui/rolling-number";
import { RollingText } from "@/components/motion/motion-primitives";
import { downloadCsv, formatCurrency } from "@/lib/utils";

export function AnalyticsClient({
  business,
  bookings,
  customers,
}: {
  business: { id: string; name: string; currency: string };
  bookings: any[];
  customers: any[];
}) {
  const [days, setDays] = useState<number>(30);

  const filtered = useMemo(() => {
    if (days === 0) return bookings;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return bookings.filter((b) => new Date(b.start_at) >= cutoff);
  }, [bookings, days]);

  const summary = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((b) => b.status === "completed").length;
    const cancelled = filtered.filter((b) => b.status === "cancelled").length;
    const noShows = filtered.filter((b) => b.status === "no_show").length;
    const grossCents = filtered
      .filter((b) => b.status !== "cancelled")
      .reduce((a, b) => a + (b.total_price_cents || 0), 0);
    const collectedCents = filtered.reduce(
      (a, b) => a + (b.amount_paid_cents || 0),
      0
    );
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const cancellationRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;

    const returningCustomers = customers.filter((c) => c.total_bookings >= 2).length;
    const avgSpend =
      customers.length > 0 ? Math.round(grossCents / customers.length) : 0;

    // Revenue by service
    const byServiceMap: Record<string, { name: string; bookings: number; revenue: number }> = {};
    const byStaffMap: Record<string, { name: string; bookings: number; revenue: number }> = {};

    for (const b of filtered) {
      if (b.status === "cancelled") continue;
      const sName = b.service?.name || "Unassigned Service";
      if (!byServiceMap[sName]) {
        byServiceMap[sName] = { name: sName, bookings: 0, revenue: 0 };
      }
      byServiceMap[sName].bookings += 1;
      byServiceMap[sName].revenue += Math.round((b.total_price_cents || 0) / 100);

      const stName = b.staff?.full_name || "Unassigned";
      if (!byStaffMap[stName]) {
        byStaffMap[stName] = { name: stName, bookings: 0, revenue: 0 };
      }
      byStaffMap[stName].bookings += 1;
      byStaffMap[stName].revenue += Math.round((b.total_price_cents || 0) / 100);
    }

    return {
      total,
      completed,
      cancelled,
      noShows,
      grossCents,
      collectedCents,
      completionRate,
      cancellationRate,
      totalCustomers: customers.length,
      returningCustomers,
      avgSpend,
      byService: Object.values(byServiceMap).sort((a, b) => b.revenue - a.revenue),
      byStaff: Object.values(byStaffMap).sort((a, b) => b.bookings - a.bookings),
    };
  }, [filtered, customers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Analytics"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Real-time booking, revenue, customer, and operational performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-white p-0.5 text-xs">
            {[
              { d: 7, label: "7 Days" },
              { d: 30, label: "30 Days" },
              { d: 90, label: "90 Days" },
              { d: 0, label: "All Time" },
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => setDays(opt.d)}
                className={`rounded-[7px] px-3 py-1.5 font-semibold cursor-pointer ${
                  days === opt.d
                    ? "bg-[#245C35] text-white"
                    : "text-[#69766B] hover:text-[#17251B]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv(
                `booq-analytics-services.csv`,
                ["Service", "Bookings", `Revenue (${business.currency})`],
                summary.byService.map((s) => [s.name, s.bookings, s.revenue])
              )
            }
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* 4 Analytics Pillars */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="booq-stagger-item" style={{ animationDelay: "0ms" }}>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase text-[#69766B]">Gross Booked Revenue</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#245C35] tabular-nums">
              <RollingNumber value={summary.grossCents} format="currency" currency={business.currency} />
            </p>
            <p className="mt-1 text-xs text-[#69766B]">
              Collected: {formatCurrency(summary.collectedCents, business.currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="booq-stagger-item" style={{ animationDelay: "45ms" }}>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase text-[#69766B]">Completion Rate</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
              <RollingNumber value={summary.completionRate} format="percent" />
            </p>
            <p className="mt-1 text-xs text-[#69766B]">
              {summary.completed} completed / {summary.total} total
            </p>
          </CardContent>
        </Card>
        <Card className="booq-stagger-item" style={{ animationDelay: "90ms" }}>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase text-[#69766B]">Cancellations &amp; No Shows</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
              <RollingNumber value={summary.cancelled} /> / <RollingNumber value={summary.noShows} />
            </p>
            <p className="mt-1 text-xs text-[#69766B]">
              Cancellation rate: {summary.cancellationRate}%
            </p>
          </CardContent>
        </Card>
        <Card className="booq-stagger-item" style={{ animationDelay: "135ms" }}>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase text-[#69766B]">Customer Retention</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
              <RollingNumber value={summary.returningCustomers} /> / <RollingNumber value={summary.totalCustomers} />
            </p>
            <p className="mt-1 text-xs text-[#69766B]">
              Avg spend: {formatCurrency(summary.avgSpend, business.currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Service ({business.currency})</CardTitle>
            <CardDescription>Excludes cancelled appointments</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {summary.byService.length === 0 ? (
              <p className="py-16 text-center text-xs text-[#69766B]">
                No service revenue data in this period yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byService}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3E9E1" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#69766B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#69766B" }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue" fill="#245C35" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Staff Utilization</CardTitle>
            <CardDescription>Bookings and revenue handled per team member</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.byStaff.length === 0 ? (
              <p className="py-16 text-center text-xs text-[#69766B]">
                No staff booking records in this period yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E3E9E1]">
                {summary.byStaff.map((st) => (
                  <div
                    key={st.name}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <span className="font-semibold text-[#17251B]">{st.name}</span>
                    <div className="text-right text-xs">
                      <p className="font-bold text-[#245C35]">
                        {formatCurrency(st.revenue * 100, business.currency)}
                      </p>
                      <p className="text-[#69766B]">{st.bookings} bookings</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
