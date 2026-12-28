import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "@/components/dashboard/customers-client";

export default async function CustomersPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [customersRes, bookingsRes] = await Promise.all([
    supabase
      .from("customers")
      .select("*")
      .eq("business_id", bid)
      .order("created_at", { ascending: false }),
    supabase
      .from("bookings")
      .select("id, customer_id, reference, start_at, status, total_price_cents, currency, service:services(name)")
      .eq("business_id", bid)
      .order("start_at", { ascending: false }),
  ]);

  return (
    <CustomersClient
      business={ctx.activeBusiness}
      canManage={ctx.permissions.includes("customers.manage")}
      initialCustomers={customersRes.data || []}
      bookings={(bookingsRes.data || []).map((b: any) => ({
        ...b,
        service: Array.isArray(b.service) ? b.service[0] : b.service,
      }))}
    />
  );
}
