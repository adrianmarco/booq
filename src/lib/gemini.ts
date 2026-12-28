const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-2.5-flash";

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; model?: string; error?: string }> {
  try {
    const res = await fetch(
      `${GEMINI_BASE}/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with the single word: OK" }] }],
          generationConfig: { maxOutputTokens: 8, temperature: 0 },
        }),
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg =
        errData?.error?.message || `Gemini API returned HTTP ${res.status}`;
      return { ok: false, error: msg };
    }

    return { ok: true, model: DEFAULT_MODEL };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "Unable to reach Gemini API",
    };
  }
}

export async function generateGeminiJson<T = any>(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<{ ok: true; data: T; model: string } | { ok: false; error: string }> {
  try {
    const res = await fetch(
      `${GEMINI_BASE}/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`,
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
      return {
        ok: false,
        error: errData?.error?.message || `Gemini request failed (${res.status})`,
      };
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { ok: false, error: "Gemini returned an empty response." };
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as T;
    return { ok: true, data: parsed, model: DEFAULT_MODEL };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "Failed to parse Gemini response",
    };
  }
}
