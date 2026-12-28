import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { DashboardOverviewClient } from "@/components/dashboard/overview-client";

export default async function DashboardOverviewPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bookingsRes, historyRes, servicesRes, staffRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        `
        id, reference, start_at, end_at, status, payment_status,
        total_price_cents, amount_paid_cents, currency, created_at,
        customer:customers(id, full_name, email),
        service:services(id, name),
        staff:staff_profiles(id, full_name)
      `
      )
      .eq("business_id", bid)
      .order("start_at", { ascending: false })
      .limit(500),
    supabase
      .from("booking_status_history")
      .select(
        `
        id, from_status, to_status, note, created_at,
        booking:bookings(reference, customer:customers(full_name))
      `
      )
      .eq("business_id", bid)
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("services")
      .select("id")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_profiles")
      .select("id")
      .eq("business_id", bid)
      .eq("is_active", true),
  ]);

  const bookings = (bookingsRes.data || []).map((b: any) => ({
    ...b,
    customer: Array.isArray(b.customer) ? b.customer[0] : b.customer,
    service: Array.isArray(b.service) ? b.service[0] : b.service,
    staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
  }));

  const activity = (historyRes.data || []).map((h: any) => {
    const b = Array.isArray(h.booking) ? h.booking[0] : h.booking;
    const c = b?.customer
      ? Array.isArray(b.customer)
        ? b.customer[0]
        : b.customer
      : null;
    return {
      id: h.id,
      from_status: h.from_status,
      to_status: h.to_status,
      note: h.note,
      created_at: h.created_at,
      reference: b?.reference || "",
      customer_name: c?.full_name || "Customer",
    };
  });

  return (
    <DashboardOverviewClient
      business={ctx.activeBusiness}
      bookings={bookings}
      activity={activity}
      activeServiceCount={servicesRes.data?.length || 0}
      activeStaffCount={staffRes.data?.length || 0}
    />
  );
}
