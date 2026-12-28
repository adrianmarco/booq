import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { BookingsClient } from "@/components/dashboard/bookings-client";

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; id?: string }>;
}) {
  const { q, id } = await searchParams;
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bookingsRes, servicesRes, staffRes, customersRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        `
        *,
        customer:customers(id, full_name, email, phone),
        service:services(id, name, duration_minutes, price_cents),
        staff:staff_profiles(id, full_name, job_title),
        history:booking_status_history(id, from_status, to_status, note, created_at)
      `
      )
      .eq("business_id", bid)
      .order("start_at", { ascending: false })
      .limit(300),
    supabase
      .from("services")
      .select("id, name, duration_minutes, buffer_minutes, price_cents, currency")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_profiles")
      .select("id, full_name, job_title")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("customers")
      .select("id, full_name, email, phone")
      .eq("business_id", bid)
      .order("full_name"),
  ]);

  const bookings = (bookingsRes.data || []).map((b: any) => ({
    ...b,
    customer: Array.isArray(b.customer) ? b.customer[0] : b.customer,
    service: Array.isArray(b.service) ? b.service[0] : b.service,
    staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
    history: Array.isArray(b.history)
      ? [...b.history].sort(
          (a, c) =>
            new Date(c.created_at).getTime() - new Date(a.created_at).getTime()
        )
      : [],
  }));

  return (
    <BookingsClient
      business={ctx.activeBusiness}
      canManagePayments={ctx.permissions.includes("transactions.manage")}
      initialQuery={q || ""}
      initialSelectedId={id || null}
      initialBookings={bookings}
      services={servicesRes.data || []}
      staff={staffRes.data || []}
      customers={customersRes.data || []}
    />
  );
}
