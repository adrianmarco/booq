import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { ReportsClient } from "@/components/dashboard/reports-client";

export default async function ReportsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const { data: bookings } = await supabase
    .from("bookings")
    .select(
      "id, reference, start_at, status, payment_status, total_price_cents, amount_paid_cents, currency, customer:customers(full_name), service:services(name), staff:staff_profiles(full_name)"
    )
    .eq("business_id", bid)
    .order("start_at", { ascending: false })
    .limit(500);

  return (
    <ReportsClient
      business={ctx.activeBusiness}
      bookings={(bookings || []).map((b: any) => ({
        ...b,
        customer: Array.isArray(b.customer) ? b.customer[0] : b.customer,
        service: Array.isArray(b.service) ? b.service[0] : b.service,
        staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
      }))}
    />
  );
}
