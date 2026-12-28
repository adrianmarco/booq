import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildGoogleOAuthUrl,
  GOOGLE_SCOPES,
  isGoogleOAuthConfigured,
} from "@/lib/google";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const service = searchParams.get("service") as "google_calendar" | "gmail" | null;
  const businessId = searchParams.get("businessId");

  if (!service || !["google_calendar", "gmail"].includes(service) || !businessId) {
    return NextResponse.json(
      { error: "service (google_calendar|gmail) and businessId are required" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${origin}/auth/sign-in`);
  }

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/dashboard/integrations?google_error=oauth_not_configured`
    );
  }

  const state = Buffer.from(
    JSON.stringify({ businessId, service, userId: user.id, ts: Date.now() })
  ).toString("base64url");

  const redirectUri = `${origin}/api/google/callback`;
  const authUrl = buildGoogleOAuthUrl({
    redirectUri,
    scopes: [...GOOGLE_SCOPES[service]],
    state,
  });

  return NextResponse.redirect(authUrl);
}
