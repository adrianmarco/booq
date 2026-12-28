import { redirect } from "next/navigation";
import { getAuthUserAndProfile } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { OnboardingHub } from "@/components/onboarding/onboarding-hub";

export default async function OnboardingPage() {
  const auth = await getAuthUserAndProfile();
  if (!auth) redirect("/auth/sign-in");

  const supabase = await createClient();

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
  let existingWebsite: any = null;
  let geminiConnected = false;
  let geminiHint: string | null = null;

  if (existingBiz) {
    const [hoursRes, settingsRes, servicesRes, webRes, secretRes] =
      await Promise.all([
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
        supabase
          .from("website_configs")
          .select("*")
          .eq("business_id", existingBiz.id)
          .maybeSingle(),
        supabase
          .from("workspace_secrets")
          .select("key_hint, is_valid")
          .eq("business_id", existingBiz.id)
          .eq("provider", "gemini")
          .maybeSingle(),
      ]);
    existingHours = hoursRes.data || [];
    existingSettings = settingsRes.data;
    existingServices = servicesRes.data || [];
    existingWebsite = webRes.data;
    geminiConnected = Boolean(secretRes.data?.is_valid);
    geminiHint = secretRes.data?.key_hint || null;
  }

  return (
    <OnboardingHub
      userEmail={auth.user.email}
      initialGeminiConnected={geminiConnected}
      initialGeminiHint={geminiHint}
      initialBusiness={existingBiz}
      initialHours={existingHours}
      initialSettings={existingSettings}
      initialServices={existingServices}
      initialWebsite={existingWebsite}
    />
  );
}
