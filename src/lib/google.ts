import { decryptSecret, encryptSecret } from "@/lib/crypto";

export interface GoogleTokenBundle {
  access_token: string;
  refresh_token?: string;
  expires_at: number; // unix ms
  scope?: string;
  email?: string;
}

export const GOOGLE_SCOPES = {
  google_calendar: [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar.freebusy",
    "https://www.googleapis.com/auth/userinfo.email",
  ],
  gmail: [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/userinfo.email",
  ],
} as const;

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function buildGoogleOAuthUrl(params: {
  redirectUri: string;
  scopes: string[];
  state: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID || "");
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("scope", params.scopes.join(" "));
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeGoogleCode(params: {
  code: string;
  redirectUri: string;
}): Promise<GoogleTokenBundle> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Google OAuth token exchange failed");
  }

  let email: string | undefined;
  try {
    const infoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (infoRes.ok) {
      const info = await infoRes.json();
      email = info.email;
    }
  } catch {
    // non-fatal
  }

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    scope: data.scope,
    email,
  };
}

export async function getValidGoogleAccessToken(
  encryptedPayload: string
): Promise<{ accessToken: string; updatedEncryptedPayload?: string }> {
  const bundle = JSON.parse(decryptSecret(encryptedPayload)) as GoogleTokenBundle;
  if (bundle.expires_at > Date.now() + 60_000) {
    return { accessToken: bundle.access_token };
  }
  if (!bundle.refresh_token) {
    throw new Error("Google OAuth token expired and no refresh token is available");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      refresh_token: bundle.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || "Failed to refresh Google token");
  }

  const nextBundle: GoogleTokenBundle = {
    ...bundle,
    access_token: data.access_token,
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };

  return {
    accessToken: nextBundle.access_token,
    updatedEncryptedPayload: encryptSecret(JSON.stringify(nextBundle)),
  };
}

export async function fetchGoogleCalendarFreeBusy(params: {
  accessToken: string;
  timeMin: string;
  timeMax: string;
  calendarId?: string;
}): Promise<Array<{ start: string; end: string }>> {
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: params.timeMin,
      timeMax: params.timeMax,
      items: [{ id: params.calendarId || "primary" }],
    }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const cal = data?.calendars?.[params.calendarId || "primary"];
  return Array.isArray(cal?.busy) ? cal.busy : [];
}

export async function createGoogleCalendarEvent(params: {
  accessToken: string;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  attendeeEmail?: string;
  timezone: string;
}): Promise<{ id: string } | null> {
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: params.summary,
        description: params.description,
        start: { dateTime: params.startIso, timeZone: params.timezone },
        end: { dateTime: params.endIso, timeZone: params.timezone },
        ...(params.attendeeEmail
          ? { attendees: [{ email: params.attendeeEmail }] }
          : {}),
      }),
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.id ? { id: data.id } : null;
}

export async function sendGmailMessage(params: {
  accessToken: string;
  to: string;
  subject: string;
  htmlBody: string;
}): Promise<{ id: string } | null> {
  const rawLines = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    params.htmlBody,
  ].join("\r\n");

  const encoded = Buffer.from(rawLines)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: encoded }),
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.id ? { id: data.id } : null;
}
