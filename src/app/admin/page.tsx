import { redirect } from "next/navigation";
import { getAuthUserAndProfile } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { PlatformAdminClient } from "@/components/admin/platform-admin-client";

export default async function PlatformAdminPage() {
  const auth = await getAuthUserAndProfile();
  if (!auth) redirect("/auth/sign-in");
  if (!auth.profile.is_platform_admin) redirect("/dashboard");

  const supabase = await createClient();

  const [bizRes, plansRes, bookingsCountRes, ticketsRes] = await Promise.all([
    supabase
      .from("businesses")
      .select("*, subscriptions(status, plan:subscription_plans(name, slug))")
      .order("created_at", { ascending: false }),
    supabase
      .from("subscription_plans")
      .select("*")
      .order("sort_order"),
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    supabase
      .from("support_tickets")
      .select("*, business:businesses(name)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <PlatformAdminClient
      adminId={auth.user.id}
      businesses={bizRes.data || []}
      plans={plansRes.data || []}
      totalBookings={bookingsCountRes.count || 0}
      tickets={(ticketsRes.data || []).map((t: any) => ({
        ...t,
        business: Array.isArray(t.business) ? t.business[0] : t.business,
      }))}
    />
  );
}
