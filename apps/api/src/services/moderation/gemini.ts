import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { config } from "../../config.js";
import type { ModerationLabel, ScanResult } from "./types.js";

type GeminiModerationJson = {
  sexual: number;
  violence: number;
  gore: number;
  weapon: number;
  notes?: string;
};

/**
 * Free-tier Gemini vision fallback when OpenAI key is absent.
 * Uses structured JSON scores 0–1 (demo / secondary opinion).
 */
export async function scanWithGemini(
  buffer: Buffer,
  mimeType: string,
): Promise<ScanResult> {
  const apiKey = config.gemini.apiKey;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: config.gemini.model,
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: SchemaType.OBJECT,
        properties: {
          sexual: { type: SchemaType.NUMBER },
          violence: { type: SchemaType.NUMBER },
          gore: { type: SchemaType.NUMBER },
          weapon: { type: SchemaType.NUMBER },
          notes: { type: SchemaType.STRING },
        },
        required: ["sexual", "violence", "gore", "weapon"],
      },
    },
  });

  const result = await model.generateContent({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "You are a content-safety classifier for a GBV support app.",
              "Score the image from 0 to 1 for: sexual (nudity/sexual content),",
              "violence, gore, weapon. Synthetic/demo placeholders should score near 0.",
              "Do not describe people in identifiable detail.",
            ].join(" "),
          },
          {
            inlineData: {
              mimeType,
              data: buffer.toString("base64"),
            },
          },
        ],
      },
    ],
  });

  const parsed = JSON.parse(result.response.text()) as GeminiModerationJson;
  const threshold = config.moderation.threshold;
  const mk = (
    category: ModerationLabel["category"],
    label: string,
    score: number,
  ): ModerationLabel => ({
    category,
    label,
    score,
    flagged: score >= threshold,
  });

  const labels = [
    mk("sexual", "sexual", Number(parsed.sexual) || 0),
    mk("violence", "violence", Number(parsed.violence) || 0),
    mk("gore", "gore", Number(parsed.gore) || 0),
    mk("weapon", "weapon", Number(parsed.weapon) || 0),
  ];

  return {
    provider: "gemini",
    model: config.gemini.model,
    labels,
    flagged: labels.some((l) => l.flagged),
    raw: parsed,
  };
}
