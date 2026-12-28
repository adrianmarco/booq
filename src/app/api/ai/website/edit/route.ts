import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/crypto";
import { generateGeminiJson } from "@/lib/gemini";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const businessId = body.businessId as string | undefined;
  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
  const section = typeof body.section === "string" ? body.section : null;

  if (!businessId || !instruction) {
    return NextResponse.json(
      { error: "businessId and instruction are required" },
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

  const [{ data: secret }, { data: currentConfig }, { data: business }] =
    await Promise.all([
      supabase
        .from("workspace_secrets")
        .select("encrypted_payload, is_valid")
        .eq("business_id", businessId)
        .eq("provider", "gemini")
        .maybeSingle(),
      supabase
        .from("website_configs")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle(),
      supabase.from("businesses").select("name, category, description").eq("id", businessId).single(),
    ]);

  if (!secret?.encrypted_payload || !secret.is_valid) {
    return NextResponse.json(
      { error: "Connect a valid Gemini API key first." },
      { status: 400 }
    );
  }

  const apiKey = decryptSecret(secret.encrypted_payload);

  const systemPrompt = `You update ONLY the requested parts of a booq business website JSON configuration while preserving all unaffected fields intact.
Return the complete updated JSON object with keys: style_preset, hero, about, services_section, faqs, extra_sections, footer.
Never invent fake services, prices, or testimonials.`;

  const userPrompt = JSON.stringify({
    business,
    target_section: section || "auto",
    instruction,
    current_config: currentConfig
      ? {
          style_preset: currentConfig.style_preset,
          hero: currentConfig.hero,
          about: currentConfig.about,
          services_section: currentConfig.services_section,
          faqs: currentConfig.faqs,
          extra_sections: currentConfig.extra_sections,
          footer: currentConfig.footer,
        }
      : {},
  });

  const aiRes = await generateGeminiJson<any>({
    apiKey,
    systemPrompt,
    userPrompt,
    temperature: 0.35,
  });

  if (!aiRes.ok) {
    return NextResponse.json({ error: aiRes.error }, { status: 502 });
  }

  const next = aiRes.data;
  const { data: updated, error } = await supabase
    .from("website_configs")
    .upsert(
      {
        business_id: businessId,
        style_preset: next.style_preset || currentConfig?.style_preset || "modern_clean",
        hero: next.hero || currentConfig?.hero || {},
        about: next.about || currentConfig?.about || {},
        services_section: next.services_section || currentConfig?.services_section || {},
        faqs: Array.isArray(next.faqs) ? next.faqs : currentConfig?.faqs || [],
        extra_sections: Array.isArray(next.extra_sections)
          ? next.extra_sections
          : currentConfig?.extra_sections || [],
        footer: next.footer || currentConfig?.footer || {},
        is_ai_generated: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("website_generation_jobs").insert({
    business_id: businessId,
    user_id: user.id,
    job_type: section ? "regenerate_section" : "ai_edit",
    prompt: instruction.slice(0, 500),
    status: "completed",
    model_used: aiRes.model,
  });

  return NextResponse.json({ ok: true, website: updated });
}
