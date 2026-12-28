import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { businessId, service } = await request.json();
  if (!businessId || !["google_calendar", "gmail"].includes(service)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await supabase
    .from("workspace_secrets")
    .delete()
    .eq("business_id", businessId)
    .eq("provider", service);

  await supabase
    .from("integrations")
    .update({ status: "disconnected", account_email: null, updated_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("provider", service);

  return NextResponse.json({ ok: true });
}
