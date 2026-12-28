import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { BookingPageBuilderClient } from "@/components/dashboard/booking-page-builder-client";

export default async function BookingPageBuilder() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bizRes, settingsRes, questionsRes] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", bid).single(),
    supabase.from("business_settings").select("*").eq("business_id", bid).maybeSingle(),
    supabase
      .from("booking_questions")
      .select("*")
      .eq("business_id", bid)
      .order("sort_order"),
  ]);

  return (
    <BookingPageBuilderClient
      business={bizRes.data}
      settings={settingsRes.data}
      initialQuestions={questionsRes.data || []}
    />
  );
}
