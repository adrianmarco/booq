import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { TransactionsClient } from "@/components/dashboard/transactions-client";

export default async function TransactionsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [txRes, bookingsRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("*, customer:customers(full_name), booking:bookings(reference)")
      .eq("business_id", bid)
      .order("occurred_at", { ascending: false })
      .limit(200),
    supabase
      .from("bookings")
      .select("id, reference, total_price_cents, amount_paid_cents, payment_status, status")
      .eq("business_id", bid)
      .neq("status", "cancelled"),
  ]);

  const transactions = (txRes.data || []).map((t: any) => ({
    ...t,
    customer: Array.isArray(t.customer) ? t.customer[0] : t.customer,
    booking: Array.isArray(t.booking) ? t.booking[0] : t.booking,
  }));

  return (
    <TransactionsClient
      business={ctx.activeBusiness}
      transactions={transactions}
      bookings={bookingsRes.data || []}
    />
  );
}
