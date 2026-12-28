import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { SupportClient } from "@/components/dashboard/support-client";

export default async function DashboardSupportPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();

  const { data: tickets } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("business_id", ctx.activeBusiness.id)
    .order("created_at", { ascending: false });

  return (
    <SupportClient
      businessId={ctx.activeBusiness.id}
      userId={ctx.user.id}
      initialTickets={tickets || []}
    />
  );
}
