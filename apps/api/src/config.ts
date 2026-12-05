import "dotenv/config";

function req(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

export const config = {
  port: Number(process.env.PORT || 8787),
  demoMode: (process.env.DEMO_MODE || "true").toLowerCase() === "true",
  gemini: {
    apiKey: req("GEMINI_API_KEY"),
    /** Free-tier Flash-Lite — higher RPD for demos (~500/day). */
    model: req("GEMINI_MODEL", "gemini-3.5-flash-lite"),
    embedModel: req("GEMINI_EMBED_MODEL", "gemini-embedding-001"),
  },
  openai: {
    apiKey: req("OPENAI_API_KEY"),
    /** Free moderation endpoint (images + text). */
    moderationModel: req("OPENAI_MODERATION_MODEL", "omni-moderation-latest"),
  },
  moderation: {
    threshold: Number(process.env.MODERATION_THRESHOLD || 0.5),
  },
  supabase: {
    url: req("SUPABASE_URL"),
    anonKey: req("SUPABASE_ANON_KEY"),
    serviceRoleKey: req("SUPABASE_SERVICE_ROLE_KEY"),
  },
  /** Google Cloud Text-to-Speech API key (optional). Demo falls back to translate TTS. */
  googleTtsApiKey: req("GOOGLE_TTS_API_KEY"),
  webOrigin: req("WEB_ORIGIN", "http://localhost:5173"),
  publicBaseUrl: req("PUBLIC_BASE_URL", "http://localhost:8787"),
  /** AES key material for OAuth refresh tokens at rest (hex or passphrase). */
  tokenKmsKey: req("TOKEN_KMS_KEY"),
  googleOAuth: {
    clientId: req("GOOGLE_CLIENT_ID"),
    clientSecret: req("GOOGLE_CLIENT_SECRET"),
    redirectUri: req(
      "GOOGLE_REDIRECT_URI",
      "http://localhost:8787/api/oauth/google/callback",
    ),
  },
} as const;

export function googleOAuthConfigured(): boolean {
  return Boolean(
    config.googleOAuth.clientId && config.googleOAuth.clientSecret,
  );
}

export function geminiReady(): boolean {
  return Boolean(config.gemini.apiKey) || config.demoMode;
}
export function supabaseReady(): boolean {
  return Boolean(
    config.supabase.url &&
      (config.supabase.serviceRoleKey || config.supabase.anonKey),
  );
}

export function moderationReady(): boolean {
  return (
    Boolean(config.openai.apiKey) ||
    Boolean(config.gemini.apiKey) ||
    config.demoMode
  );
}
