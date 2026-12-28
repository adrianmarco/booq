import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { IntegrationsClient } from "@/components/dashboard/integrations-client";

export default async function IntegrationsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();

  const { data: integrations } = await supabase
    .from("integrations")
    .select("*")
    .eq("business_id", ctx.activeBusiness.id);

  // Check server-side env readiness (never expose secrets, only boolean presence!)
  const envReadiness = {
    google_calendar: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    google_meet: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    email_smtp: Boolean(process.env.RESEND_API_KEY),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
  };

  return (
    <IntegrationsClient
      businessId={ctx.activeBusiness.id}
      integrations={integrations || []}
      envReadiness={envReadiness}
    />
  );
}
