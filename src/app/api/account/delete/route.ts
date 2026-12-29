import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cancelPaddleSubscription, isPaddleConfigured } from "@/lib/paddle";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (body?.confirmation !== "DELETE") {
    return NextResponse.json(
      { error: 'Please type "DELETE" to confirm permanent account deletion.' },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Cancel any active Paddle subscriptions on businesses owned by this user
  if (isPaddleConfigured()) {
    const { data: ownedBusinesses } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", user.id);

    const ownedIds = (ownedBusinesses || []).map((b: any) => b.id);
    if (ownedIds.length > 0) {
      const { data: subs } = await supabase
        .from("subscriptions")
        .select("paddle_subscription_id, status")
        .in("business_id", ownedIds)
        .not("paddle_subscription_id", "is", null);

      for (const sub of subs || []) {
        if (
          sub.paddle_subscription_id &&
          sub.status !== "canceled" &&
          sub.status !== "cancelled"
        ) {
          await cancelPaddleSubscription(sub.paddle_subscription_id);
        }
      }
    }
  }

  // Permanently delete owned businesses, profile, and auth.users record
  const { data: rpcResult, error: rpcError } = await supabase.rpc(
    "delete_my_account"
  );

  if (rpcError) {
    return NextResponse.json(
      { error: rpcError.message || "Unable to delete account." },
      { status: 500 }
    );
  }

  await supabase.auth.signOut().catch(() => {});

  const response = NextResponse.json({
    ok: true,
    result: rpcResult,
  });

  response.cookies.set("booq_active_business", "", {
    path: "/",
    maxAge: 0,
  });

  return response;
}
