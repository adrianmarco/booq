import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";

export default async function PricingPage() {
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  return (
    <MarketingLayout>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-10">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">
            Pricing
          </h1>
          <p className="mt-3 text-base text-[#69766B]">
            Start organizing your bookings on Starter for free, and upgrade as your staff and operational needs expand.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {(plans || []).map((p: any) => (
            <Card
              key={p.id}
              className={p.slug === "professional" ? "border-[#78B957] ring-1 ring-[#78B957]" : ""}
            >
              <CardContent className="p-6 space-y-4">
                <h2 className="font-heading text-xl font-extrabold text-[#17251B]">{p.name}</h2>
                <p className="font-heading text-3xl font-extrabold text-[#245C35]">
                  {p.price_monthly_cents === 0
                    ? "Free"
                    : formatCurrency(p.price_monthly_cents, p.currency)}
                  {p.price_monthly_cents > 0 && (
                    <span className="text-sm font-normal text-[#69766B]">/mo</span>
                  )}
                </p>
                <p className="text-sm text-[#69766B]">{p.description}</p>
                <ul className="space-y-2 text-xs text-[#17251B]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Up to {p.max_staff} staff members
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Up to {p.max_services} services
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Up to {p.max_locations} location(s)
                  </li>
                </ul>
                <Link href="/auth/sign-up" className="block pt-2">
                  <Button variant={p.slug === "professional" ? "primary" : "outline"} className="w-full">
                    Get Started
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </MarketingLayout>
  );
}
