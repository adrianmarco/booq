import crypto from "crypto";

export function getPaddleEnvironment(): "sandbox" | "production" {
  return process.env.NEXT_PUBLIC_PADDLE_ENV === "production"
    ? "production"
    : "sandbox";
}

export function getPaddleApiBase(): string {
  return getPaddleEnvironment() === "production"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";
}

export function isPaddleConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN && process.env.PADDLE_API_KEY
  );
}

/**
 * Verifies Paddle's `Paddle-Signature: ts=<timestamp>;h1=<hex>` header
 * using HMAC-SHA256 with PADDLE_WEBHOOK_SECRET.
 */
export function verifyPaddleWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(";").map((part) => {
      const [k, v] = part.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;

  const signedPayload = `${ts}:${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(h1, "hex")
    );
  } catch {
    return false;
  }
}

export async function createPaddlePortalSession(
  paddleCustomerId: string
): Promise<{ url?: string; error?: string }> {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) {
    return { error: "Paddle API key is not configured on the server." };
  }

  const res = await fetch(
    `${getPaddleApiBase()}/customers/${encodeURIComponent(paddleCustomerId)}/portal-sessions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      error: data?.error?.detail || `Paddle portal request failed (${res.status})`,
    };
  }

  return { url: data?.data?.urls?.general?.overview };
}

export async function cancelPaddleSubscription(
  paddleSubscriptionId: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "Paddle API key is not configured." };
  }

  const res = await fetch(
    `${getPaddleApiBase()}/subscriptions/${encodeURIComponent(paddleSubscriptionId)}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ effective_from: "immediately" }),
    }
  );

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    // Ignore if already canceled
    const code = data?.error?.code;
    if (res.status === 404 || code === "subscription_locked_canceled") {
      return { ok: true };
    }
    return {
      ok: false,
      error: data?.error?.detail || `Paddle cancel failed (${res.status})`,
    };
  }

  return { ok: true };
}
