"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ShieldCheck, ArrowLeft, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { RollingNumber } from "@/components/ui/rolling-number";
import { formatCurrency } from "@/lib/utils";

export function PlatformAdminClient({
  adminId,
  businesses: initialBusinesses,
  plans: initialPlans,
  totalBookings,
  tickets: initialTickets,
}: {
  adminId: string;
  businesses: any[];
  plans: any[];
  totalBookings: number;
  tickets: any[];
}) {
  const [businesses, setBusinesses] = useState(initialBusinesses);
  const [plans, setPlans] = useState(initialPlans);
  const [tickets, setTickets] = useState(initialTickets);
  const [search, setSearch] = useState("");

  async function toggleSuspend(biz: any) {
    const supabase = createClient();
    const next = !biz.is_suspended;
    const { error } = await supabase
      .from("businesses")
      .update({ is_suspended: next })
      .eq("id", biz.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("audit_logs").insert({
      business_id: biz.id,
      actor_id: adminId,
      action: next ? "platform.business_suspended" : "platform.business_reactivated",
      entity_type: "business",
      entity_id: biz.id,
      metadata: { name: biz.name },
    });
    setBusinesses((prev) =>
      prev.map((b) => (b.id === biz.id ? { ...b, is_suspended: next } : b))
    );
    toast.success(next ? `Suspended ${biz.name}` : `Reactivated ${biz.name}`);
  }

  async function updatePlanLimits(plan: any) {
    const supabase = createClient();
    const { error } = await supabase
      .from("subscription_plans")
      .update({
        price_monthly_cents: plan.price_monthly_cents,
        max_staff: plan.max_staff,
        max_services: plan.max_services,
        paddle_price_id_monthly: plan.paddle_price_id_monthly || null,
        paddle_price_id_yearly: plan.paddle_price_id_yearly || null,
      })
      .eq("id", plan.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("audit_logs").insert({
      actor_id: adminId,
      action: "platform.plan_updated",
      entity_type: "subscription_plan",
      entity_id: plan.id,
      metadata: { slug: plan.slug, max_staff: plan.max_staff, max_services: plan.max_services },
    });
    toast.success(`Updated ${plan.name} plan`);
  }

  async function resolveTicket(ticketId: string) {
    const supabase = createClient();
    await supabase
      .from("support_tickets")
      .update({ status: "resolved" })
      .eq("id", ticketId);
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status: "resolved" } : t))
    );
    toast.success("Ticket marked resolved");
  }

  const filteredBiz = businesses.filter((b) =>
    `${b.name} ${b.slug} ${b.email}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F7F9F6]">
      <header className="border-b border-[#E3E9E1] bg-[#245C35] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <BooqLogo variant="compact" tone="light" size="sm" />
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#A9D48F]">
              <ShieldCheck className="h-3.5 w-3.5" /> Platform Administration
            </span>
          </div>
          <Link href="/dashboard">
            <Button variant="outline" size="sm" className="border-white/20 bg-white/10 text-white hover:bg-white/20">
              <ArrowLeft className="h-4 w-4" /> Back to Workspace
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="booq-stagger-item" style={{ animationDelay: "0ms" }}>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase text-[#69766B]">Registered Businesses</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={businesses.length} />
              </p>
            </CardContent>
          </Card>
          <Card className="booq-stagger-item" style={{ animationDelay: "50ms" }}>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase text-[#69766B]">Platform Booking Volume</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#245C35] tabular-nums">
                <RollingNumber value={totalBookings} />
              </p>
            </CardContent>
          </Card>
          <Card className="booq-stagger-item" style={{ animationDelay: "100ms" }}>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase text-[#69766B]">Open Support Tickets</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={tickets.filter((t) => t.status === "open").length} />
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Businesses Table */}
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <CardTitle>Registered Businesses</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#69766B]" />
              <Input
                className="pl-9"
                placeholder="Search businesses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3E9E1] text-xs font-semibold uppercase text-[#69766B]">
                  <th className="py-2.5 pr-4">Business</th>
                  <th className="py-2.5 pr-4">Slug</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Created</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9E1]">
                {filteredBiz.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#17251B]">{b.name}</p>
                      <p className="text-xs text-[#69766B]">{b.email}</p>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#245C35]">
                      /book/{b.slug}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        className={
                          b.is_suspended
                            ? "bg-rose-50 border-rose-200 text-rose-800"
                            : "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                        }
                      >
                        {b.is_suspended ? "Suspended" : b.is_published ? "Live" : "Draft"}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#69766B]">
                      {new Date(b.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant={b.is_suspended ? "secondary" : "outline"}
                        onClick={() => toggleSuspend(b)}
                      >
                        {b.is_suspended ? "Reactivate" : "Suspend"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Subscription Plans Management */}
        <Card>
          <CardHeader>
            <CardTitle>Subscription Plans &amp; Limits</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {plans.map((p, idx) => (
              <div
                key={p.id}
                className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-3"
              >
                <p className="font-heading font-bold text-[#17251B]">
                  {p.name} ({formatCurrency(p.price_monthly_cents, p.currency)}/mo)
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[#69766B]">Max Staff</span>
                    <Input
                      type="number"
                      className="mt-1 h-8"
                      value={p.max_staff}
                      onChange={(e) => {
                        const next = [...plans];
                        next[idx] = { ...p, max_staff: Number(e.target.value) };
                        setPlans(next);
                      }}
                    />
                  </div>
                  <div>
                    <span className="text-[#69766B]">Max Services</span>
                    <Input
                      type="number"
                      className="mt-1 h-8"
                      value={p.max_services}
                      onChange={(e) => {
                        const next = [...plans];
                        next[idx] = { ...p, max_services: Number(e.target.value) };
                        setPlans(next);
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#69766B]">Paddle Monthly Price ID (pri_...)</span>
                    <Input
                      className="mt-1 h-8 font-mono text-xs"
                      placeholder="pri_01..."
                      value={p.paddle_price_id_monthly || ""}
                      onChange={(e) => {
                        const next = [...plans];
                        next[idx] = { ...p, paddle_price_id_monthly: e.target.value };
                        setPlans(next);
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#69766B]">Paddle Yearly Price ID (pri_...)</span>
                    <Input
                      className="mt-1 h-8 font-mono text-xs"
                      placeholder="pri_01..."
                      value={p.paddle_price_id_yearly || ""}
                      onChange={(e) => {
                        const next = [...plans];
                        next[idx] = { ...p, paddle_price_id_yearly: e.target.value };
                        setPlans(next);
                      }}
                    />
                  </div>
                </div>
                <Button size="sm" variant="forest" onClick={() => updatePlanLimits(plans[idx])}>
                  Save Plan Limits
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Support Tickets */}
        <Card>
          <CardHeader>
            <CardTitle>Platform Support Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tickets.length === 0 ? (
              <p className="text-xs text-[#69766B]">No support requests.</p>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-4 rounded-[10px] border border-[#E3E9E1] bg-white p-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#17251B]">
                      {t.subject}{" "}
                      <span className="font-normal text-[#69766B]">
                        ({t.business?.name || "Platform"})
                      </span>
                    </p>
                    <p className="text-[#69766B]">{t.message}</p>
                  </div>
                  {t.status !== "resolved" ? (
                    <Button size="sm" variant="secondary" onClick={() => resolveTicket(t.id)}>
                      Resolve
                    </Button>
                  ) : (
                    <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]">
                      Resolved
                    </Badge>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
