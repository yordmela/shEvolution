import { randomBytes, createHash } from "node:crypto";
import fetch from "node-fetch";
import { config, googleOAuthConfigured } from "../../config.js";
import {
  DEMO_USER,
  decryptSecret,
  encryptSecret,
  getGoogleToken,
  setGoogleToken,
  type StoredGoogleToken,
} from "./token-store.js";

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"].join(" ");

export type GmailSnippet = {
  id: string;
  date?: string;
  from?: string;
  subject?: string;
  snippet: string;
};

function b64url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export function googleAuthUrl(state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    client_id: config.googleOAuth.clientId,
    redirect_uri: config.googleOAuth.redirectUri,
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  token_type: string;
  scope?: string;
};

export async function exchangeCode(
  code: string,
  codeVerifier: string,
): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.googleOAuth.clientId,
      client_secret: config.googleOAuth.clientSecret,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: config.googleOAuth.redirectUri,
    }),
  });
  const json = (await res.json()) as TokenResponse & { error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error || "OAuth token exchange failed");
  }
  return json;
}

async function refreshAccess(refreshToken: string): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.googleOAuth.clientId,
      client_secret: config.googleOAuth.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const json = (await res.json()) as TokenResponse & { error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error || "OAuth refresh failed");
  }
  return json;
}

export async function getValidAccessToken(
  userId = DEMO_USER,
): Promise<string | null> {
  const row = getGoogleToken(userId);
  if (!row || row.mode !== "oauth" || !row.refreshTokenEnc) return null;
  if (
    row.accessToken &&
    row.accessExpiresAt &&
    Date.now() < row.accessExpiresAt - 60_000
  ) {
    return row.accessToken;
  }
  const refresh = decryptSecret(row.refreshTokenEnc);
  const tokens = await refreshAccess(refresh);
  const next: StoredGoogleToken = {
    ...row,
    accessToken: tokens.access_token,
    accessExpiresAt: Date.now() + tokens.expires_in * 1000,
  };
  setGoogleToken(next);
  return tokens.access_token;
}

export function saveOAuthTokens(tokens: TokenResponse, email?: string) {
  const existing = getGoogleToken();
  if (!tokens.refresh_token && !existing?.refreshTokenEnc) {
    // First connect must return refresh_token (prompt=consent). Subsequent may omit.
    throw new Error("No refresh_token from Google — reconnect with consent");
  }
  const refreshEnc = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : existing?.refreshTokenEnc;
  setGoogleToken({
    userId: DEMO_USER,
    mode: "oauth",
    refreshTokenEnc: refreshEnc,
    accessToken: tokens.access_token,
    accessExpiresAt: Date.now() + tokens.expires_in * 1000,
    email: email || existing?.email,
    connectedAt: new Date().toISOString(),
  });
}

export function connectDemo() {
  setGoogleToken({
    userId: DEMO_USER,
    mode: "demo",
    connectedAt: new Date().toISOString(),
  });
}

export async function revokeGoogleToken(userId = DEMO_USER) {
  const row = getGoogleToken(userId);
  if (!row) return;
  try {
    if (row.mode === "oauth" && row.refreshTokenEnc) {
      const token = decryptSecret(row.refreshTokenEnc);
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
        { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      );
    }
  } catch {
    /* best-effort */
  }
}

function headerValue(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string,
): string | undefined {
  const hit = headers?.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return hit?.value;
}

/** Fetch up to 50 security-ish messages — headers + snippet only. */
export async function fetchGmailSecuritySnippets(
  accessToken: string,
  max = 50,
): Promise<GmailSnippet[]> {
  const q = [
    "from:(google.com OR accounts.google.com OR no-reply@accounts.google.com)",
    "OR subject:(security OR sign-in OR password OR 2-Step OR verification)",
  ].join(" ");
  const listUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
  listUrl.searchParams.set("q", q);
  listUrl.searchParams.set("maxResults", String(Math.min(max, 50)));

  const listRes = await fetch(listUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listRes.ok) {
    const err = await listRes.text();
    throw new Error(`Gmail list failed: ${err.slice(0, 200)}`);
  }
  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };
  const ids = (listJson.messages || []).slice(0, max);
  const out: GmailSnippet[] = [];

  for (const m of ids) {
    const metaUrl = new URL(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}`,
    );
    metaUrl.searchParams.set("format", "metadata");
    metaUrl.searchParams.append("metadataHeaders", "From");
    metaUrl.searchParams.append("metadataHeaders", "Subject");
    metaUrl.searchParams.append("metadataHeaders", "Date");
    const metaRes = await fetch(metaUrl.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!metaRes.ok) continue;
    const meta = (await metaRes.json()) as {
      id: string;
      snippet?: string;
      payload?: { headers?: Array<{ name: string; value: string }> };
    };
    // Never request or store body / full payload beyond headers+snippet
    out.push({
      id: meta.id,
      snippet: String(meta.snippet || "").slice(0, 280),
      from: headerValue(meta.payload?.headers, "From"),
      subject: headerValue(meta.payload?.headers, "Subject"),
      date: headerValue(meta.payload?.headers, "Date"),
    });
  }
  return out;
}

export function demoSecuritySnippets(): GmailSnippet[] {
  const now = new Date();
  const d = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * 86400000).toUTCString();
  return [
    {
      id: "demo-1",
      date: d(1),
      from: "no-reply@accounts.google.com",
      subject: "Security alert: New sign-in on Windows",
      snippet:
        "We noticed a new sign-in to your Google Account on a Windows device in Addis Ababa. If this was you, you don’t need to do anything.",
    },
    {
      id: "demo-2",
      date: d(3),
      from: "noreply@google.com",
      subject: "2-Step Verification turned on",
      snippet:
        "2-Step Verification was turned on for your account. You can manage this in your Google Account security settings.",
    },
    {
      id: "demo-3",
      date: d(8),
      from: "no-reply@accounts.google.com",
      subject: "Recovery phone changed",
      snippet:
        "The recovery phone number on your Google Account was changed. Review this change if you did not make it.",
    },
  ];
}

export { googleOAuthConfigured };
