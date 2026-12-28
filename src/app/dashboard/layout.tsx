import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/dashboard/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();

  const { data: recentNotifs } = await supabase
    .from("notifications")
    .select("id, subject, body, status, created_at, event_type")
    .eq("business_id", ctx.activeBusiness.id)
    .eq("channel", "in_app")
    .order("created_at", { ascending: false })
    .limit(8);

  return (
    <AppShell ctx={ctx} notifications={recentNotifs || []}>
      {children}
    </AppShell>
  );
}
