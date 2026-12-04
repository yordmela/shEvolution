import fetch from "node-fetch";
import { config } from "../../config.js";
import type { ModerationLabel, ScanResult } from "./types.js";

type OmniResult = {
  flagged?: boolean;
  categories?: Record<string, boolean>;
  category_scores?: Record<string, number>;
};

function mapOmni(result: OmniResult): ModerationLabel[] {
  const scores = result.category_scores || {};
  const cats = result.categories || {};
  const threshold = config.moderation.threshold;

  const pick = (
    keys: string[],
    category: ModerationLabel["category"],
    label: string,
  ): ModerationLabel => {
    const score = Math.max(0, ...keys.map((k) => Number(scores[k] || 0)));
    const flagged =
      keys.some((k) => cats[k] === true) || score >= threshold;
    return { category, label, score, flagged };
  };

  return [
    pick(
      ["sexual", "sexual/minors"],
      "sexual",
      "sexual",
    ),
    pick(["violence", "violence/graphic"], "violence", "violence"),
    pick(["illicit/violent"], "weapon", "illicit/violent"),
    pick(["hate", "hate/threatening", "harassment", "harassment/threatening"], "other", "hate/harassment"),
    pick(["self-harm", "self-harm/intent", "self-harm/instructions"], "gore", "self-harm"),
  ];
}

/** Free OpenAI Moderation API — omni-moderation-latest (text + images). */
export async function scanWithOpenAI(
  buffer: Buffer,
  mimeType: string,
): Promise<ScanResult> {
  const apiKey = config.openai.apiKey;
  if (!apiKey) throw new Error("OPENAI_API_KEY missing");

  const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
  const res = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.openai.moderationModel,
      input: [
        {
          type: "image_url",
          image_url: { url: dataUrl },
        },
      ],
    }),
  });

  const data = (await res.json()) as {
    error?: { message?: string };
    results?: OmniResult[];
  };

  if (!res.ok) {
    throw new Error(data.error?.message || `OpenAI moderation HTTP ${res.status}`);
  }

  const result = data.results?.[0] || {};
  const labels = mapOmni(result);
  return {
    provider: "openai",
    model: config.openai.moderationModel,
    labels,
    flagged: Boolean(result.flagged) || labels.some((l) => l.flagged),
    raw: data,
  };
}

export async function scanUrlWithOpenAI(url: string): Promise<ScanResult> {
  const apiKey = config.openai.apiKey;
  if (!apiKey) throw new Error("OPENAI_API_KEY missing");

  const res = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.openai.moderationModel,
      input: [{ type: "image_url", image_url: { url } }],
    }),
  });

  const data = (await res.json()) as {
    error?: { message?: string };
    results?: OmniResult[];
  };
  if (!res.ok) {
    throw new Error(data.error?.message || `OpenAI moderation HTTP ${res.status}`);
  }
  const result = data.results?.[0] || {};
  const labels = mapOmni(result);
  return {
    provider: "openai",
    model: config.openai.moderationModel,
    labels,
    flagged: Boolean(result.flagged) || labels.some((l) => l.flagged),
    raw: data,
  };
}
