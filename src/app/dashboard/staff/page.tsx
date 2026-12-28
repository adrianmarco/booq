import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { StaffClient } from "@/components/dashboard/staff-client";

export default async function StaffPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [staffRes, membersRes, servicesRes, staffSvcRes] = await Promise.all([
    supabase
      .from("staff_profiles")
      .select("*")
      .eq("business_id", bid)
      .order("created_at", { ascending: true }),
    supabase
      .from("business_members")
      .select("id, user_id, role_id, status, invited_email, invite_token")
      .eq("business_id", bid),
    supabase
      .from("services")
      .select("id, name")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_services")
      .select("staff_id, service_id")
      .eq("business_id", bid),
  ]);

  return (
    <StaffClient
      businessId={bid}
      canManage={ctx.permissions.includes("staff.manage")}
      maxStaff={ctx.plan?.max_staff ?? 10}
      initialStaff={staffRes.data || []}
      initialMembers={membersRes.data || []}
      services={servicesRes.data || []}
      staffServices={staffSvcRes.data || []}
    />
  );
}
