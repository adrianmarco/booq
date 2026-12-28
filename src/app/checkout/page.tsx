import { redirect } from "next/navigation";
import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { getPaddleEnvironment } from "@/lib/paddle";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata = {
  title: "Upgrade Plan — booq Checkout",
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; cycle?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const { data: member } = await supabase
    .from("business_members")
    .select("role_id")
    .eq("business_id", bid)
    .eq("user_id", ctx.user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!member || member.role_id !== "owner") {
    redirect("/dashboard/settings?tab=subscription");
  }

  const { data: plans } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  const paidPlans = (plans || []).filter((p: any) => p.price_monthly_cents > 0);
  const requestedSlug = params.plan || "professional";
  const selectedPlan =
    paidPlans.find((p: any) => p.slug === requestedSlug) || paidPlans[0];

  if (!selectedPlan) {
    redirect("/dashboard/settings?tab=subscription");
  }

  const initialCycle: "monthly" | "yearly" =
    params.cycle === "yearly" ? "yearly" : "monthly";

  return (
    <CheckoutClient
      business={ctx.activeBusiness}
      currentPlan={ctx.plan}
      plans={paidPlans}
      initialPlanSlug={selectedPlan.slug}
      initialCycle={initialCycle}
      customerEmail={ctx.user.email || ""}
      paddleEnvironment={getPaddleEnvironment()}
      paddleClientToken={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || ""}
    />
  );
}
