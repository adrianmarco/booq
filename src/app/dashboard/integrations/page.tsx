import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { IntegrationsClient } from "@/components/dashboard/integrations-client";

export default async function IntegrationsPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();

  const [{ data: integrations }, { data: authData }] = await Promise.all([
    supabase
      .from("integrations")
      .select("*")
      .eq("business_id", ctx.activeBusiness.id),
    supabase.auth.getUser(),
  ]);

  const providers = (authData.user?.app_metadata?.providers || []) as string[];
  const googleAccountConnected = providers.includes("google");
  const googleAccountEmail = googleAccountConnected
    ? authData.user?.email || null
    : null;

  const envReadiness = {
    google_calendar: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    gmail: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    google_meet: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    email_smtp: Boolean(process.env.RESEND_API_KEY),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
  };

  return (
    <IntegrationsClient
      businessId={ctx.activeBusiness.id}
      integrations={integrations || []}
      envReadiness={envReadiness}
      googleAccountConnected={googleAccountConnected}
      googleAccountEmail={googleAccountEmail}
    />
  );
}
