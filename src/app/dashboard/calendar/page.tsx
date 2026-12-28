import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { CalendarClient } from "@/components/dashboard/calendar-client";

export default async function CalendarPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bookingsRes, staffRes, blockedRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, reference, start_at, end_at, status, staff_id, customer:customers(full_name), service:services(name), staff:staff_profiles(full_name)"
      )
      .eq("business_id", bid)
      .order("start_at", { ascending: true })
      .limit(500),
    supabase
      .from("staff_profiles")
      .select("id, full_name, job_title")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("blocked_times")
      .select("id, title, start_at, end_at, staff_id")
      .eq("business_id", bid),
  ]);

  const bookings = (bookingsRes.data || []).map((b: any) => ({
    ...b,
    customer: Array.isArray(b.customer) ? b.customer[0] : b.customer,
    service: Array.isArray(b.service) ? b.service[0] : b.service,
    staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
  }));

  return (
    <CalendarClient
      bookings={bookings}
      staff={staffRes.data || []}
      blockedTimes={blockedRes.data || []}
    />
  );
}
