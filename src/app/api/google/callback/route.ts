import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { exchangeGoogleCode, GOOGLE_SCOPES } from "@/lib/google";
import { encryptSecret } from "@/lib/crypto";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const stateRaw = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError || !code || !stateRaw) {
    return NextResponse.redirect(
      `${origin}/dashboard/integrations?google_error=${encodeURIComponent(oauthError || "missing_code")}`
    );
  }

  try {
    const state = JSON.parse(
      Buffer.from(stateRaw, "base64url").toString("utf8")
    ) as { businessId: string; service: "google_calendar" | "gmail"; userId: string };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== state.userId) {
      return NextResponse.redirect(`${origin}/auth/sign-in`);
    }

    const redirectUri = `${origin}/api/google/callback`;
    const bundle = await exchangeGoogleCode({ code, redirectUri });
    const encrypted = encryptSecret(JSON.stringify(bundle));

    await supabase.from("workspace_secrets").upsert(
      {
        business_id: state.businessId,
        provider: state.service,
        encrypted_payload: encrypted,
        key_hint: bundle.email || "Google OAuth",
        scopes: [...GOOGLE_SCOPES[state.service]],
        account_email: bundle.email || null,
        expires_at: new Date(bundle.expires_at).toISOString(),
        is_valid: true,
        last_verified_at: new Date().toISOString(),
        created_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id,provider" }
    );

    await supabase.from("integrations").upsert(
      {
        business_id: state.businessId,
        provider: state.service,
        status: "connected",
        account_email: bundle.email || null,
        last_synced_at: new Date().toISOString(),
        last_error: null,
        connected_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id,provider" }
    );

    return NextResponse.redirect(
      `${origin}/dashboard/integrations?connected=${state.service}`
    );
  } catch (err: any) {
    return NextResponse.redirect(
      `${origin}/dashboard/integrations?google_error=${encodeURIComponent(err?.message || "oauth_failed")}`
    );
  }
}
