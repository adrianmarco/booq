const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const CANDIDATE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
];

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; model?: string; error?: string }> {
  let lastError = "Unable to reach Gemini API";

  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "Reply with the single word: OK" }] }],
            generationConfig: { maxOutputTokens: 8, temperature: 0 },
          }),
        }
      );

      if (res.ok) {
        return { ok: true, model };
      }

      const errData = await res.json().catch(() => ({}));
      const msg =
        errData?.error?.message || `Gemini API returned HTTP ${res.status}`;
      lastError = msg;

      // If key itself is invalid (400/401/403 API key invalid), stop immediately
      if (
        res.status === 401 ||
        res.status === 403 ||
        /api key not valid|invalid api key/i.test(msg)
      ) {
        return { ok: false, error: msg };
      }
    } catch (err: any) {
      lastError = err?.message || "Unable to reach Gemini API";
    }
  }

  return { ok: false, error: lastError };
}

export async function generateGeminiJson<T = any>(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<{ ok: true; data: T; model: string } | { ok: false; error: string }> {
  let lastError = "Failed to generate content with Gemini";

  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: params.systemPrompt }],
            },
            contents: [{ parts: [{ text: params.userPrompt }] }],
            generationConfig: {
              temperature: params.temperature ?? 0.4,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg =
          errData?.error?.message || `Gemini request failed (${res.status})`;
        lastError = msg;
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
        lastError = "Gemini returned an empty response.";
        continue;
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const parsed = JSON.parse(cleaned) as T;
      return { ok: true, data: parsed, model };
    } catch (err: any) {
      lastError = err?.message || "Failed to parse Gemini response";
    }
  }

  return { ok: false, error: lastError };
}
