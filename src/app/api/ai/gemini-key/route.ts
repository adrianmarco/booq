import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret, maskApiKey } from "@/lib/crypto";
import { testGeminiApiKey } from "@/lib/gemini";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get("businessId");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let targetBizId = businessId;
  if (!targetBizId) {
    const { data: mem } = await supabase
      .from("business_members")
      .select("business_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    targetBizId = mem?.business_id || null;
  }

  if (!targetBizId) {
    return NextResponse.json({ connected: false, keyHint: null });
  }

  const { data: secret } = await supabase
    .from("workspace_secrets")
    .select("key_hint, is_valid, last_verified_at")
    .eq("business_id", targetBizId)
    .eq("provider", "gemini")
    .maybeSingle();

  return NextResponse.json({
    connected: Boolean(secret?.is_valid),
    keyHint: secret?.key_hint || null,
    lastVerifiedAt: secret?.last_verified_at || null,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const testOnly = Boolean(body.testOnly);
  let businessId = typeof body.businessId === "string" ? body.businessId : null;

  if (!apiKey || apiKey.length < 16) {
    return NextResponse.json(
      { error: "Please enter a valid Gemini API key." },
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

  // 1. Always validate the key server-side against Gemini
  const check = await testGeminiApiKey(apiKey);
  if (!check.ok) {
    return NextResponse.json(
      { error: check.error || "Gemini API key validation failed." },
      { status: 400 }
    );
  }

  if (testOnly) {
    return NextResponse.json({
      ok: true,
      tested: true,
      model: check.model,
      keyHint: maskApiKey(apiKey),
    });
  }

  // 2. Resolve or bootstrap a draft business workspace if none exists yet
  if (!businessId) {
    const { data: mem } = await supabase
      .from("business_members")
      .select("business_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    businessId = mem?.business_id || null;
  }

  if (!businessId) {
    const defaultName =
      (user.user_metadata?.full_name as string)
        ? `${user.user_metadata.full_name}'s Business`
        : "My Business";
    const { data: newBizId, error: bootErr } = await supabase.rpc(
      "bootstrap_business",
      {
        p_name: defaultName,
        p_slug: `biz-${user.id.slice(0, 8)}`,
        p_email: user.email || "",
      }
    );
    if (bootErr || !newBizId) {
      return NextResponse.json(
        { error: bootErr?.message || "Failed to initialize workspace" },
        { status: 500 }
      );
    }
    businessId = newBizId;
  }

  // 3. Encrypt and store server-side
  const encrypted = encryptSecret(apiKey);
  const keyHint = maskApiKey(apiKey);

  const { error: upsertErr } = await supabase.from("workspace_secrets").upsert(
    {
      business_id: businessId,
      provider: "gemini",
      encrypted_payload: encrypted,
      key_hint: keyHint,
      is_valid: true,
      last_verified_at: new Date().toISOString(),
      created_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "business_id,provider" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    connected: true,
    businessId,
    keyHint,
    model: check.model,
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get("businessId");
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

  await supabase
    .from("workspace_secrets")
    .delete()
    .eq("business_id", businessId)
    .eq("provider", "gemini");

  return NextResponse.json({ ok: true, connected: false });
}
