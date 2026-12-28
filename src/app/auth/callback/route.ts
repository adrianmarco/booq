import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const user = data.user;
      const meta = user.user_metadata || {};
      const fullName =
        (meta.full_name as string) ||
        (meta.name as string) ||
        user.email?.split("@")[0] ||
        "User";
      const avatarUrl =
        (meta.avatar_url as string) || (meta.picture as string) || null;

      await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email || "",
          full_name: fullName,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

      // Route first-time Google users straight to onboarding if they have no business yet
      const { data: memberships } = await supabase
        .from("business_members")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1);

      if (!memberships || memberships.length === 0) {
        return NextResponse.redirect(`${origin}/onboarding`);
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(
    `${origin}/auth/sign-in?error=auth_callback_failed`
  );
}
