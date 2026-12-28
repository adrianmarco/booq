"use client";

import { useMemo, useState } from "react";
import { Download, DollarSign, Clock, RotateCcw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingNumber } from "@/components/ui/rolling-number";
import { RollingText } from "@/components/motion/motion-primitives";
import { downloadCsv, formatCurrency } from "@/lib/utils";

export function TransactionsClient({
  business,
  transactions,
  bookings,
}: {
  business: { id: string; currency: string };
  transactions: any[];
  bookings: any[];
}) {
  const [typeFilter, setTypeFilter] = useState("all");

  const stats = useMemo(() => {
    const collected = transactions
      .filter((t) => t.type === "payment" && t.status === "completed")
      .reduce((a, t) => a + t.amount_cents, 0);
    const refunded = transactions
      .filter((t) => t.type === "refund")
      .reduce((a, t) => a + Math.abs(t.amount_cents), 0);
    const outstanding = bookings.reduce(
      (a, b) => a + Math.max(0, (b.total_price_cents || 0) - (b.amount_paid_cents || 0)),
      0
    );
    return { collected, refunded, outstanding };
  }, [transactions, bookings]);

  const filtered =
    typeFilter === "all"
      ? transactions
      : transactions.filter((t) => t.type === typeFilter);

  function exportCsv() {
    downloadCsv(
      `booq-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Reference", "Type", "Customer", "Booking", "Method", "Status", "Amount", "Date"],
      filtered.map((t) => [
        t.reference,
        t.type,
        t.customer?.full_name || "",
        t.booking?.reference || "",
        t.method,
        t.status,
        (t.amount_cents / 100).toFixed(2),
        t.occurred_at,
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
            text="Transactions & Payments"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Track recorded payments, outstanding booking balances, and refunds.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="booq-stagger-item" style={{ animationDelay: "0ms" }}>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase text-[#69766B]">
                Collected Payments
              </p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#245C35] tabular-nums">
                <RollingNumber value={stats.collected} format="currency" currency={business.currency} />
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF2E6] text-[#245C35]">
              <DollarSign className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="booq-stagger-item" style={{ animationDelay: "50ms" }}>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase text-[#69766B]">
                Outstanding Balance
              </p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-amber-700 tabular-nums">
                <RollingNumber value={stats.outstanding} format="currency" currency={business.currency} />
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="booq-stagger-item" style={{ animationDelay: "100ms" }}>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase text-[#69766B]">
                Refunds Issued
              </p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={stats.refunded} format="currency" currency={business.currency} />
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
              <RotateCcw className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <Select
          className="w-48"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Transaction Types</option>
          <option value="payment">Payments</option>
          <option value="refund">Refunds</option>
          <option value="adjustment">Adjustments</option>
        </Select>
        <p className="text-xs text-[#69766B]">
          Record payments directly from any booking in the Bookings module.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No transactions recorded yet"
                description="When you record a payment on a booking, it will appear here automatically."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3E9E1] bg-[#F7F9F6] text-xs font-semibold uppercase text-[#69766B]">
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E9E1]">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F7F9F6]/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#245C35]">
                        {t.reference || t.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#17251B]">
                        {t.customer?.full_name || "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#69766B]">
                        {t.booking?.reference || "—"}
                      </td>
                      <td className="px-4 py-3 capitalize text-xs text-[#69766B]">
                        {String(t.method).replace("_", " ")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35] capitalize">
                          {t.type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#17251B]">
                        {formatCurrency(t.amount_cents, t.currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#69766B]">
                        {new Date(t.occurred_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
