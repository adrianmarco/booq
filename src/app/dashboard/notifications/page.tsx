import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { NotificationsClient } from "@/components/dashboard/notifications-client";

export default async function NotificationsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [notifsRes, templatesRes, settingsRes] = await Promise.all([
    supabase
      .from("notifications")
      .select("*")
      .eq("business_id", bid)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("notification_templates")
      .select("*")
      .eq("business_id", bid)
      .order("event_type"),
    supabase
      .from("business_settings")
      .select("reminder_hours, auto_confirm_email, notify_business_on_booking")
      .eq("business_id", bid)
      .maybeSingle(),
  ]);

  return (
    <NotificationsClient
      businessId={bid}
      canManage={ctx.permissions.includes("settings.manage") || ctx.role === "manager"}
      initialNotifications={notifsRes.data || []}
      initialTemplates={templatesRes.data || []}
      initialSettings={settingsRes.data}
    />
  );
}
