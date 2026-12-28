import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { AnalyticsClient } from "@/components/dashboard/analytics-client";

export default async function AnalyticsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bookingsRes, customersRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, start_at, status, total_price_cents, amount_paid_cents, currency, customer_id, service:services(name), staff:staff_profiles(full_name)"
      )
      .eq("business_id", bid)
      .order("start_at", { ascending: true }),
    supabase
      .from("customers")
      .select("id, created_at, total_bookings")
      .eq("business_id", bid),
  ]);

  const bookings = (bookingsRes.data || []).map((b: any) => ({
    ...b,
    service: Array.isArray(b.service) ? b.service[0] : b.service,
    staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
  }));

  return (
    <AnalyticsClient
      business={ctx.activeBusiness}
      bookings={bookings}
      customers={customersRes.data || []}
    />
  );
}
