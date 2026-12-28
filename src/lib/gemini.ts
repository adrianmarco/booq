const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

const PREFERRED_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.0-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

async function resolveAvailableModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `${GEMINI_BASE}/models?key=${encodeURIComponent(apiKey.trim())}`
    );
    if (!res.ok) return PREFERRED_MODELS;
    const data = await res.json();
    const models: string[] = (data?.models || [])
      .filter(
        (m: any) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
      )
      .map((m: any) => String(m.name || "").replace(/^models\//, ""))
      .filter((name: string) => name.startsWith("gemini-"));

    if (models.length === 0) return PREFERRED_MODELS;

    // Sort preferred models first, then any other flash/pro models (excluding deprecated 2.5-flash)
    const prioritized = [
      ...PREFERRED_MODELS.filter((p) => models.includes(p)),
      ...models.filter(
        (m) =>
          !PREFERRED_MODELS.includes(m) &&
          m !== "gemini-2.5-flash" &&
          (m.includes("flash") || m.includes("pro"))
      ),
    ];

    return prioritized.length > 0 ? prioritized.slice(0, 5) : models.slice(0, 5);
  } catch {
    return PREFERRED_MODELS;
  }
}

function extractJsonFromText(raw: string): any {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Could not parse JSON from Gemini output");
  }
}

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; model?: string; error?: string }> {
  const candidates = await resolveAvailableModels(apiKey);
  let firstError = "Unable to reach Gemini API";

  for (const model of candidates) {
    try {
      const res = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "Reply with OK" }] }],
            generationConfig: { maxOutputTokens: 16, temperature: 0 },
          }),
        }
      );

      if (res.ok) {
        return { ok: true, model };
      }

      const errData = await res.json().catch(() => ({}));
      const msg =
        errData?.error?.message || `Gemini API returned HTTP ${res.status}`;
      if (firstError === "Unable to reach Gemini API") firstError = msg;

      if (
        res.status === 401 ||
        res.status === 403 ||
        /api key not valid|invalid api key/i.test(msg)
      ) {
        return { ok: false, error: msg };
      }
    } catch (err: any) {
      if (firstError === "Unable to reach Gemini API") {
        firstError = err?.message || "Unable to reach Gemini API";
      }
    }
  }

  return { ok: false, error: firstError };
}

export async function generateGeminiJson<T = any>(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<{ ok: true; data: T; model: string } | { ok: false; error: string }> {
  const candidates = await resolveAvailableModels(params.apiKey);
  let firstError = "Failed to generate content with Gemini";

  for (const model of candidates) {
    try {
      const combinedPrompt = `${params.systemPrompt}\n\nIMPORTANT: Return ONLY valid raw JSON with no markdown fences and no commentary.\n\nINPUT:\n${params.userPrompt}`;

      const res = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: combinedPrompt }] }],
            generationConfig: {
              temperature: params.temperature ?? 0.4,
            },
          }),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg =
          errData?.error?.message || `Gemini request failed (${res.status})`;
        if (firstError === "Failed to generate content with Gemini") {
          firstError = `[${model}] ${msg}`;
        }
        if (
          res.status === 401 ||
          res.status === 403 ||
          /api key not valid|invalid api key/i.test(msg)
        ) {
          return { ok: false, error: msg };
        }
        continue;
      }

      const json = await res.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        continue;
      }

      const parsed = extractJsonFromText(rawText) as T;
      return { ok: true, data: parsed, model };
    } catch (err: any) {
      if (firstError === "Failed to generate content with Gemini") {
        firstError = err?.message || "Failed to parse Gemini response";
      }
    }
  }

  return { ok: false, error: firstError };
}
