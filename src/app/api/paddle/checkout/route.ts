import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPaddleEnvironment } from "@/lib/paddle";

export async function POST(request: Request) {
  const { businessId, planSlug, billingCycle = "monthly" } = await request
    .json()
    .catch(() => ({}));

  if (!businessId || !planSlug) {
    return NextResponse.json(
      { error: "businessId and planSlug are required" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify caller is owner of this business
  const { data: member } = await supabase
    .from("business_members")
    .select("role_id")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!member || member.role_id !== "owner") {
    return NextResponse.json(
      { error: "Only the business owner can manage subscription upgrades." },
      { status: 403 }
    );
  }

  const clientToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
  if (!clientToken) {
    return NextResponse.json(
      {
        error:
          "Paddle checkout is not active yet. Add NEXT_PUBLIC_PADDLE_CLIENT_TOKEN and PADDLE_API_KEY to activate live billing.",
      },
      { status: 400 }
    );
  }

  const { data: plan } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("slug", planSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const priceId =
    billingCycle === "yearly"
      ? plan.paddle_price_id_yearly
      : plan.paddle_price_id_monthly;

  if (!priceId) {
    return NextResponse.json(
      {
        error: `No Paddle Price ID configured for ${plan.name} (${billingCycle}). Add the pri_... ID in Platform Admin → Subscription Plans.`,
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    environment: getPaddleEnvironment(),
    clientToken,
    priceId,
    customerEmail: user.email || "",
    customData: {
      business_id: businessId,
      plan_slug: plan.slug,
      billing_cycle: billingCycle,
    },
  });
}
