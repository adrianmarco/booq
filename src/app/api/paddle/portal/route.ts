import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createPaddlePortalSession } from "@/lib/paddle";

export async function POST(request: Request) {
  const { businessId } = await request.json().catch(() => ({}));
  if (!businessId) {
    return NextResponse.json({ error: "businessId is required" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("paddle_customer_id")
    .eq("business_id", businessId)
    .maybeSingle();

  if (!sub?.paddle_customer_id) {
    return NextResponse.json(
      { error: "No active Paddle billing profile found for this workspace yet." },
      { status: 400 }
    );
  }

  const portal = await createPaddlePortalSession(sub.paddle_customer_id);
  if (portal.error || !portal.url) {
    return NextResponse.json(
      { error: portal.error || "Unable to open Paddle billing portal." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, url: portal.url });
}
