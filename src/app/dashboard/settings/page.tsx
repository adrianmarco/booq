import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/dashboard/settings-client";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [
    bizRes,
    settingsRes,
    plansRes,
    svcCountRes,
    staffCountRes,
    subRes,
    billingEventsRes,
  ] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", bid).single(),
    supabase
      .from("business_settings")
      .select("*")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("subscription_plans")
      .select("*")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("business_id", bid),
    supabase
      .from("staff_profiles")
      .select("id", { count: "exact", head: true })
      .eq("business_id", bid),
    supabase
      .from("subscriptions")
      .select("status, paddle_customer_id, paddle_subscription_id, current_period_end, cancel_at_period_end")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("billing_events")
      .select("id, event_type, amount_cents, currency, created_at")
      .eq("business_id", bid)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  return (
    <SettingsClient
      profile={ctx.profile}
      business={bizRes.data}
      settings={settingsRes.data}
      currentPlan={ctx.plan}
      plans={plansRes.data || []}
      subscription={subRes.data}
      billingEvents={billingEventsRes.data || []}
      paddleReady={Boolean(
        process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN && process.env.PADDLE_API_KEY
      )}
      initialTab={
        params.tab === "booking" ||
        params.tab === "account" ||
        params.tab === "subscription"
          ? params.tab
          : "business"
      }
      usage={{
        services: svcCountRes.count || 0,
        staff: staffCountRes.count || 0,
      }}
      canManageBusiness={ctx.permissions.includes("settings.manage")}
    />
  );
}
