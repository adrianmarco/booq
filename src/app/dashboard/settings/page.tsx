import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/dashboard/settings-client";

export default async function SettingsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bizRes, settingsRes, plansRes, svcCountRes, staffCountRes] =
    await Promise.all([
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
    ]);

  return (
    <SettingsClient
      profile={ctx.profile}
      business={bizRes.data}
      settings={settingsRes.data}
      currentPlan={ctx.plan}
      plans={plansRes.data || []}
      usage={{
        services: svcCountRes.count || 0,
        staff: staffCountRes.count || 0,
      }}
      canManageBusiness={ctx.permissions.includes("settings.manage")}
    />
  );
}
