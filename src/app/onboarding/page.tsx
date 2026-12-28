import { redirect } from "next/navigation";
import { getAuthUserAndProfile } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export default async function OnboardingPage() {
  const auth = await getAuthUserAndProfile();
  if (!auth) redirect("/auth/sign-in");

  const supabase = await createClient();

  // Check if user already has a business in progress (auto-resume!)
  const { data: existingBiz } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let existingHours: any[] = [];
  let existingSettings: any = null;
  let existingServices: any[] = [];

  if (existingBiz) {
    const [hoursRes, settingsRes, servicesRes] = await Promise.all([
      supabase
        .from("business_hours")
        .select("*")
        .eq("business_id", existingBiz.id)
        .order("day_of_week"),
      supabase
        .from("business_settings")
        .select("*")
        .eq("business_id", existingBiz.id)
        .maybeSingle(),
      supabase
        .from("services")
        .select("*")
        .eq("business_id", existingBiz.id)
        .order("created_at"),
    ]);
    existingHours = hoursRes.data || [];
    existingSettings = settingsRes.data;
    existingServices = servicesRes.data || [];
  }

  return (
    <OnboardingWizard
      userEmail={auth.user.email}
      initialBusiness={existingBiz}
      initialHours={existingHours}
      initialSettings={existingSettings}
      initialServices={existingServices}
    />
  );
}
