import { config } from "../../config.js";
import { scanUrlWithOpenAI, scanWithOpenAI } from "./openai.js";
import { scanWithGemini } from "./gemini.js";
import type { ScanResult } from "./types.js";

export type { ModerationLabel, ScanResult } from "./types.js";

function demoScan(): ScanResult {
  return {
    provider: "demo",
    model: "demo",
    flagged: false,
    labels: [
      { category: "sexual", label: "sexual", score: 0.02, flagged: false },
      { category: "violence", label: "violence", score: 0.01, flagged: false },
      { category: "gore", label: "gore", score: 0.01, flagged: false },
      { category: "weapon", label: "weapon", score: 0.01, flagged: false },
    ],
    raw: {
      demo: true,
      note: "Set OPENAI_API_KEY (free omni-moderation) or GEMINI_API_KEY",
    },
  };
}

function guessMime(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "image/jpeg";
}

/**
 * Provider order (SRS §4a, free path):
 * 1) OpenAI omni-moderation-latest (free)
 * 2) Gemini vision structured scores (free tier)
 * 3) Demo synthetic scores
 */
export async function scanImageBuffer(
  buffer: Buffer,
  filename = "upload.jpg",
  mimeType?: string,
): Promise<ScanResult> {
  const mime = mimeType || guessMime(filename);

  if (config.openai.apiKey) {
    return scanWithOpenAI(buffer, mime);
  }
  if (config.gemini.apiKey) {
    return scanWithGemini(buffer, mime);
  }
  if (config.demoMode) return demoScan();
  throw new Error(
    "No moderation provider configured. Set OPENAI_API_KEY (free) or GEMINI_API_KEY.",
  );
}

export async function scanImageUrl(url: string): Promise<ScanResult> {
  if (config.openai.apiKey) {
    return scanUrlWithOpenAI(url);
  }
  // Gemini needs bytes; fetch then classify
  if (config.gemini.apiKey) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch image URL (${res.status})`);
    const mime = res.headers.get("content-type") || "image/jpeg";
    const buf = Buffer.from(await res.arrayBuffer());
    return scanWithGemini(buf, mime.split(";")[0] || "image/jpeg");
  }
  if (config.demoMode) return demoScan();
  throw new Error(
    "No moderation provider configured. Set OPENAI_API_KEY (free) or GEMINI_API_KEY.",
  );
}

export function moderationProviderStatus() {
  return {
    active: config.openai.apiKey
      ? "openai"
      : config.gemini.apiKey
        ? "gemini"
        : config.demoMode
          ? "demo"
          : "none",
    openai: {
      ready: Boolean(config.openai.apiKey),
      model: config.openai.moderationModel,
      cost: "free (Moderation API)",
    },
    gemini: {
      ready: Boolean(config.gemini.apiKey),
      model: config.gemini.model,
      role: "fallback vision classifier",
    },
    sightengine: { enabled: false, reason: "replaced — not used" },
  };
}
