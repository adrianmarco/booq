import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/crypto";
import { generateGeminiJson } from "@/lib/gemini";

const GeneratedWebsiteSchema = z.object({
  style_preset: z.string().default("modern_clean"),
  hero: z.object({
    badge: z.string().default(""),
    headline: z.string().min(2),
    subheadline: z.string().default(""),
    cta_label: z.string().default("Book an Appointment"),
  }),
  about: z.object({
    title: z.string().default("About Us"),
    body: z.string().default(""),
    highlights: z.array(z.string()).default([]),
  }),
  services_section: z.object({
    title: z.string().default("Our Services"),
    subtitle: z.string().default("Explore our offerings and book your preferred time online."),
  }),
  faqs: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .default([]),
  extra_sections: z
    .array(z.object({ title: z.string(), body: z.string() }))
    .default([]),
  footer: z.object({
    tagline: z.string().default(""),
  }),
  receptionist_welcome: z.string().default(""),
  receptionist_suggested_questions: z.array(z.string()).default([]),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const businessId = body.businessId as string | undefined;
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

  // Verify membership & fetch business + Gemini key
  const [{ data: secret }, { data: business }, { data: services }, { data: hours }, { data: settings }] =
    await Promise.all([
      supabase
        .from("workspace_secrets")
        .select("encrypted_payload, is_valid")
        .eq("business_id", businessId)
        .eq("provider", "gemini")
        .maybeSingle(),
      supabase.from("businesses").select("*").eq("id", businessId).single(),
      supabase
        .from("services")
        .select("name, description, duration_minutes, price_cents, currency, service_type")
        .eq("business_id", businessId)
        .eq("is_active", true),
      supabase
        .from("business_hours")
        .select("day_of_week, is_open, open_time, close_time")
        .eq("business_id", businessId)
        .order("day_of_week"),
      supabase
        .from("business_settings")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle(),
    ]);

  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  if (!secret?.encrypted_payload || !secret.is_valid) {
    return NextResponse.json(
      { error: "Please connect a valid Gemini API key first." },
      { status: 400 }
    );
  }

  // Rate limit: max 20 generations per business per hour
  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count: recentCount } = await supabase
    .from("website_generation_jobs")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .gte("created_at", oneHourAgo);

  if ((recentCount || 0) >= 20) {
    return NextResponse.json(
      { error: "Rate limit reached. Please try again later." },
      { status: 429 }
    );
  }

  const apiKey = decryptSecret(secret.encrypted_payload);
  const preferences = body.preferences || {};

  const systemPrompt = `You are a senior SaaS website copywriter and brand strategist for booq (an All-in-One Booking System).
Generate polished, authentic website content as STRICT JSON matching this exact structure:
{
  "style_preset": "modern_clean" | "minimal" | "editorial" | "warm_boutique",
  "hero": { "badge": "string", "headline": "string", "subheadline": "string", "cta_label": "string" },
  "about": { "title": "string", "body": "string", "highlights": ["string", "string", "string"] },
  "services_section": { "title": "string", "subtitle": "string" },
  "faqs": [{ "question": "string", "answer": "string" }],
  "extra_sections": [{ "title": "string", "body": "string" }],
  "footer": { "tagline": "string" },
  "receptionist_welcome": "string",
  "receptionist_suggested_questions": ["string", "string", "string"]
}
Rules:
- Never fabricate fake testimonials, fake certifications, or nonexistent services/prices.
- Base all copy strictly on the provided business information and services.
- Keep copy crisp, warm, trustworthy, and ready for production.`;

  const userPrompt = JSON.stringify({
    business: {
      name: business.name,
      category: business.category,
      description: business.description,
      address: business.address,
      email: business.email,
      phone: business.phone,
      timezone: business.timezone,
      currency: business.currency,
    },
    services: services || [],
    hours: hours || [],
    cancellation_policy: settings?.cancellation_policy || "",
    preferences,
  });

  const aiRes = await generateGeminiJson({
    apiKey,
    systemPrompt,
    userPrompt,
    temperature: 0.45,
  });

  if (!aiRes.ok) {
    await supabase.from("website_generation_jobs").insert({
      business_id: businessId,
      user_id: user.id,
      job_type: "full_generate",
      prompt: JSON.stringify(preferences).slice(0, 500),
      status: "failed",
      error_message: aiRes.error,
    });
    return NextResponse.json({ error: aiRes.error }, { status: 502 });
  }

  const parsed = GeneratedWebsiteSchema.safeParse(aiRes.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Generated website structure failed validation. Please try again." },
      { status: 422 }
    );
  }

  const cfg = parsed.data;

  // Save website configuration
  const { data: savedWebsite, error: saveErr } = await supabase
    .from("website_configs")
    .upsert(
      {
        business_id: businessId,
        style_preset: preferences.style || cfg.style_preset,
        layout_preset: preferences.layout || "editorial",
        hero: cfg.hero,
        about: cfg.about,
        services_section: cfg.services_section,
        faqs: cfg.faqs,
        extra_sections: cfg.extra_sections,
        footer: cfg.footer,
        is_ai_generated: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id" }
    )
    .select("*")
    .single();

  if (saveErr) {
    return NextResponse.json({ error: saveErr.message }, { status: 500 });
  }

  // Also sync FAQs to business_settings
  if (cfg.faqs.length > 0) {
    await supabase
      .from("business_settings")
      .update({ faqs: cfg.faqs })
      .eq("business_id", businessId);
  }

  // Automatically configure the business's AI Receptionist
  const knowledgeSummary = [
    `Business: ${business.name} (${business.category})`,
    business.description ? `About: ${business.description}` : "",
    business.address ? `Location: ${business.address}` : "",
    business.phone ? `Phone: ${business.phone}` : "",
    business.email ? `Email: ${business.email}` : "",
    settings?.cancellation_policy
      ? `Cancellation Policy: ${settings.cancellation_policy}`
      : "",
    cfg.about.body ? `Story: ${cfg.about.body}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  await supabase.from("ai_receptionist_configs").upsert(
    {
      business_id: businessId,
      is_enabled: true,
      receptionist_name: `${business.name} Receptionist`,
      welcome_message:
        cfg.receptionist_welcome ||
        `Hi! Welcome to ${business.name}. I'm your virtual receptionist. How can I help you today?`,
      knowledge_base: knowledgeSummary,
      suggested_questions:
        cfg.receptionist_suggested_questions.length > 0
          ? cfg.receptionist_suggested_questions.slice(0, 4)
          : [
              "What services do you offer?",
              "What are your operating hours?",
              "I'd like to book an appointment",
            ],
      escalation_email: business.email || "",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "business_id" }
  );

  await supabase.from("website_generation_jobs").insert({
    business_id: businessId,
    user_id: user.id,
    job_type: "full_generate",
    prompt: JSON.stringify(preferences).slice(0, 500),
    status: "completed",
    model_used: aiRes.model,
  });

  return NextResponse.json({ ok: true, website: savedWebsite });
}
