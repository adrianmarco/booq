import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PublicBookingFlow } from "@/components/booking/public-booking-flow";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("name, description, favicon_url, logo_url")
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("is_suspended", false)
    .maybeSingle();

  if (!business) {
    return { title: "Booking Page" };
  }

  const iconUrl = business.favicon_url || business.logo_url || undefined;
  return {
    title: `${business.name} — Book Online`,
    description:
      business.description || `Schedule an appointment with ${business.name}.`,
    ...(iconUrl ? { icons: { icon: iconUrl } } : {}),
  };
}

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("is_suspended", false)
    .maybeSingle();

  if (!business) {
    notFound();
  }

  const [
    settingsRes,
    servicesRes,
    categoriesRes,
    staffRes,
    hoursRes,
    questionsRes,
    websiteRes,
    receptionistRes,
    reviewsRes,
    ownerAvatarRes,
  ] = await Promise.all([
    supabase
      .from("business_settings")
      .select("*")
      .eq("business_id", business.id)
      .maybeSingle(),
    supabase
      .from("services")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    supabase
      .from("service_categories")
      .select("*")
      .eq("business_id", business.id)
      .order("sort_order"),
    supabase
      .from("staff_profiles")
      .select("id, full_name, job_title, bio, avatar_url")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .eq("accepts_bookings", true)
      .order("created_at"),
    supabase
      .from("business_hours")
      .select("*")
      .eq("business_id", business.id)
      .order("day_of_week"),
    supabase
      .from("booking_questions")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("website_configs")
      .select("*")
      .eq("business_id", business.id)
      .maybeSingle(),
    supabase
      .from("ai_receptionist_configs")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_enabled", true)
      .maybeSingle(),
    supabase
      .from("business_reviews")
      .select("id, reviewer_name, rating, comment, created_at")
      .eq("business_id", business.id)
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.rpc("get_public_owner_avatar", { p_business_id: business.id }),
  ]);

  return (
    <PublicBookingFlow
      business={business}
      settings={settingsRes.data}
      services={servicesRes.data || []}
      categories={categoriesRes.data || []}
      staff={staffRes.data || []}
      hours={hoursRes.data || []}
      questions={questionsRes.data || []}
      websiteConfig={websiteRes.data}
      receptionistConfig={receptionistRes.data}
      initialReviews={reviewsRes.data || []}
      ownerAvatarUrl={(ownerAvatarRes.data as string | null) || null}
    />
  );
}
