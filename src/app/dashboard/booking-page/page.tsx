import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { BookingPageBuilderClient } from "@/components/dashboard/booking-page-builder-client";

export default async function BookingPageBuilder() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [bizRes, settingsRes, questionsRes, websiteRes, reviewsRes] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", bid).single(),
    supabase
      .from("business_settings")
      .select("*")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("booking_questions")
      .select("*")
      .eq("business_id", bid)
      .order("sort_order"),
    supabase
      .from("website_configs")
      .select("*")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("business_reviews")
      .select("id, reviewer_name, reviewer_email, rating, comment, created_at")
      .eq("business_id", bid)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <BookingPageBuilderClient
      business={bizRes.data}
      settings={settingsRes.data}
      initialQuestions={questionsRes.data || []}
      initialWebsite={websiteRes.data}
      initialReviews={reviewsRes.data || []}
    />
  );
}
