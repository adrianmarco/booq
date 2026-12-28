import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { AvailabilityClient } from "@/components/dashboard/availability-client";

export default async function AvailabilityPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [hoursRes, staffRes, staffAvailRes, blockedRes] = await Promise.all([
    supabase
      .from("business_hours")
      .select("*")
      .eq("business_id", bid)
      .order("day_of_week"),
    supabase
      .from("staff_profiles")
      .select("id, full_name, job_title, user_id")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_availability")
      .select("*")
      .eq("business_id", bid)
      .order("day_of_week"),
    supabase
      .from("blocked_times")
      .select("*, staff:staff_profiles(full_name)")
      .eq("business_id", bid)
      .order("start_at", { ascending: true }),
  ]);

  return (
    <AvailabilityClient
      businessId={bid}
      canManageAll={ctx.permissions.includes("availability.manage_all")}
      initialHours={hoursRes.data || []}
      staff={staffRes.data || []}
      initialStaffAvail={staffAvailRes.data || []}
      initialBlocked={(blockedRes.data || []).map((b: any) => ({
        ...b,
        staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
      }))}
    />
  );
}
