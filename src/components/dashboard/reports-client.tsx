"use client";

import { Download, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RollingNumber } from "@/components/ui/rolling-number";
import { RollingText } from "@/components/motion/motion-primitives";
import { downloadCsv, formatCurrency } from "@/lib/utils";

export function ReportsClient({
  business,
  bookings,
}: {
  business: { name: string; currency: string; timezone: string };
  bookings: any[];
}) {
  const totalRevenue = bookings
    .filter((b) => b.status !== "cancelled")
    .reduce((a, b) => a + (b.total_price_cents || 0), 0);
  const totalCollected = bookings.reduce(
    (a, b) => a + (b.amount_paid_cents || 0),
    0
  );
  const completedCount = bookings.filter((b) => b.status === "completed").length;

  function handleExport() {
    downloadCsv(
      `booq-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Reference", "Date", "Customer", "Service", "Staff", "Status", "Payment", "Price", "Paid"],
      bookings.map((b) => [
        b.reference,
        b.start_at,
        b.customer?.full_name || "",
        b.service?.name || "",
        b.staff?.full_name || "",
        b.status,
        b.payment_status,
        (b.total_price_cents / 100).toFixed(2),
        ((b.amount_paid_cents || 0) / 100).toFixed(2),
      ])
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Reports"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Printable executive summary and downloadable CSV datasets.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Report
          </Button>
          <Button size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export Full CSV
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-[#E3E9E1]">
          <CardTitle className="text-xl">{business.name} — Operations Report</CardTitle>
          <p className="text-xs text-[#69766B]">
            Generated {new Date().toLocaleString()} · Timezone: {business.timezone}
          </p>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="booq-stagger-item rounded-lg bg-[#F7F9F6] p-4" style={{ animationDelay: "0ms" }}>
              <p className="text-xs text-[#69766B]">Total Bookings</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={bookings.length} />
              </p>
            </div>
            <div className="booq-stagger-item rounded-lg bg-[#F7F9F6] p-4" style={{ animationDelay: "45ms" }}>
              <p className="text-xs text-[#69766B]">Completed</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={completedCount} />
              </p>
            </div>
            <div className="booq-stagger-item rounded-lg bg-[#EAF2E6] p-4" style={{ animationDelay: "90ms" }}>
              <p className="text-xs text-[#245C35]">Gross Booked</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-[#245C35] tabular-nums">
                <RollingNumber value={totalRevenue} format="currency" currency={business.currency} />
              </p>
            </div>
            <div className="booq-stagger-item rounded-lg bg-[#EAF2E6] p-4" style={{ animationDelay: "135ms" }}>
              <p className="text-xs text-[#245C35]">Payments Collected</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-[#245C35] tabular-nums">
                <RollingNumber value={totalCollected} format="currency" currency={business.currency} />
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E3E9E1] text-[#69766B]">
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Service</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9E1]">
                {bookings.slice(0, 50).map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 pr-3 font-mono">{b.reference}</td>
                    <td className="py-2 pr-3">{new Date(b.start_at).toLocaleDateString()}</td>
                    <td className="py-2 pr-3">{b.customer?.full_name || "—"}</td>
                    <td className="py-2 pr-3">{b.service?.name || "—"}</td>
                    <td className="py-2 pr-3 capitalize">{b.status}</td>
                    <td className="py-2 text-right font-semibold">
                      {formatCurrency(b.total_price_cents, b.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
