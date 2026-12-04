/**
 * In-memory OAuth token store (demo-user).
 * Refresh tokens are AES-GCM encrypted when TOKEN_KMS_KEY is set.
 * Replace with Supabase oauth_tokens when DB is ready.
 */
import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { config } from "../../config.js";

export type OAuthMode = "demo" | "oauth";

export type StoredGoogleToken = {
  userId: string;
  mode: OAuthMode;
  /** Encrypted refresh token (oauth mode). Empty for demo. */
  refreshTokenEnc?: string;
  accessToken?: string;
  accessExpiresAt?: number;
  email?: string;
  connectedAt: string;
};

const DEMO_USER = "demo-user";
const store = new Map<string, StoredGoogleToken>();

/** Pending PKCE sessions keyed by OAuth `state`. */
type PkcePending = {
  codeVerifier: string;
  createdAt: number;
};
const pkcePending = new Map<string, PkcePending>();
const PKCE_TTL_MS = 10 * 60 * 1000;

function kmsKey(): Buffer | null {
  const raw = config.tokenKmsKey;
  if (!raw) return null;
  // Prefer 32-byte hex; otherwise derive from passphrase
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return createHash("sha256").update(raw).digest();
}

/** Encrypt plaintext. If no KMS key, store with `plain:` prefix (dev only). */
export function encryptSecret(plaintext: string): string {
  const key = kmsKey();
  if (!key) {
    // Dev fallback — never use in production without TOKEN_KMS_KEY
    return `plain:${plaintext}`;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(blob: string): string {
  if (blob.startsWith("plain:")) return blob.slice("plain:".length);
  const key = kmsKey();
  if (!key) throw new Error("TOKEN_KMS_KEY required to decrypt oauth token");
  const [, ivB64, tagB64, dataB64] = blob.split(":");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Invalid token blob");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function savePkce(state: string, codeVerifier: string) {
  pkcePending.set(state, { codeVerifier, createdAt: Date.now() });
}

export function takePkce(state: string): string | null {
  const row = pkcePending.get(state);
  pkcePending.delete(state);
  if (!row) return null;
  if (Date.now() - row.createdAt > PKCE_TTL_MS) return null;
  return row.codeVerifier;
}

export function getGoogleToken(userId = DEMO_USER): StoredGoogleToken | null {
  return store.get(userId) ?? null;
}

export function setGoogleToken(token: StoredGoogleToken) {
  store.set(token.userId || DEMO_USER, token);
}

export function clearGoogleToken(userId = DEMO_USER) {
  store.delete(userId);
}

export function isGoogleConnected(userId = DEMO_USER): boolean {
  return store.has(userId);
}

export { DEMO_USER };
