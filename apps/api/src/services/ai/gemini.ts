import {
  GoogleGenerativeAI,
  SchemaType,
  type Content,
  type Part,
  type ResponseSchema,
} from "@google/generative-ai";
import { config } from "../../config.js";
import type {
  ChatMessage,
  LLMProvider,
  StreamHandlers,
  VisionPart,
} from "./provider.js";

function toGeminiRole(role: ChatMessage["role"]): "user" | "model" {
  return role === "assistant" ? "model" : "user";
}

function messagesToContents(messages: ChatMessage[]): Content[] {
  const out: Content[] = [];
  for (const m of messages) {
    if (m.role === "system") continue;
    out.push({
      role: toGeminiRole(m.role),
      parts: [{ text: m.content }],
    });
  }
  return out;
}

function extractSystem(messages: ChatMessage[], explicit?: string): string {
  const fromMsgs = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n");
  return [explicit, fromMsgs].filter(Boolean).join("\n");
}

function visionToParts(parts: VisionPart[]): Part[] {
  return parts.map((p) => {
    if (p.type === "text") return { text: p.text };
    return {
      inlineData: {
        mimeType: p.mimeType,
        data: p.data.toString("base64"),
      },
    };
  });
}

/** Best-effort JSON Schema → Gemini ResponseSchema (object/array/string/number/enum). */
function toResponseSchema(schema: Record<string, unknown>): ResponseSchema {
  const t = schema.type as string | undefined;
  if (t === "array") {
    return {
      type: SchemaType.ARRAY,
      items: toResponseSchema(
        (schema.items as Record<string, unknown>) || { type: "string" },
      ),
    };
  }
  if (t === "string") {
    if (Array.isArray(schema.enum)) {
      return {
        type: SchemaType.STRING,
        format: "enum",
        enum: schema.enum as string[],
      } as ResponseSchema;
    }
    return { type: SchemaType.STRING };
  }
  if (t === "number" || t === "integer") {
    return { type: SchemaType.NUMBER };
  }
  if (t === "boolean") {
    return { type: SchemaType.BOOLEAN };
  }
  const props = (schema.properties || {}) as Record<string, Record<string, unknown>>;
  const properties: Record<string, ResponseSchema> = {};
  for (const [k, v] of Object.entries(props)) {
    properties[k] = toResponseSchema(v);
  }
  return {
    type: SchemaType.OBJECT,
    properties,
    required: (schema.required as string[]) || Object.keys(properties),
  };
}

function demoChat(messages: ChatMessage[]): { text: string } {
  const last = [...messages].reverse().find((m) => m.role === "user");
  const q = (last?.content || "").slice(0, 80);
  return {
    text:
      `I'm here with you. About "${q || "what you shared"}": I can help you stay safe, save evidence, scan a file, or open the StopNCII protect flow. ` +
      `If this is online threats, Ethiopian computer-crime rules may apply — see [Computer Crime Proc. 958/2016 Art. 13]. ` +
      `Tell me what you need first: calm steps, a scan, or reporting help. ` +
      `This is legal information, not legal advice. For advice contact EWLA (ewla-et.org) or a legal-aid centre.`,
  };
}

export function createGeminiProvider(): LLMProvider {
  const apiKey = config.gemini.apiKey;
  const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

  return {
    async chat(messages, opts) {
      if (!genAI) {
        if (!config.demoMode) {
          throw new Error("GEMINI_API_KEY required when DEMO_MODE=false");
        }
        const demo = demoChat(messages);
        opts?.onToken?.(demo.text);
        return demo;
      }

      const model = genAI!.getGenerativeModel({
        model: config.gemini.model,
        systemInstruction: extractSystem(messages, opts?.system) || undefined,
        generationConfig: { temperature: opts?.temperature ?? 0.4 },
      });

      const contents = messagesToContents(messages);
      if (opts?.onToken) {
        const stream = await model.generateContentStream({ contents });
        let text = "";
        for await (const chunk of stream.stream) {
          const t = chunk.text();
          if (t) {
            text += t;
            opts.onToken(t);
          }
        }
        return { text };
      }

      const result = await model.generateContent({ contents });
      return { text: result.response.text() };
    },

    async vision(parts, opts) {
      if (!genAI) {
        if (!config.demoMode) {
          throw new Error("GEMINI_API_KEY required when DEMO_MODE=false");
        }
        return {
          text: JSON.stringify({
            demo: true,
            note: "Set GEMINI_API_KEY for live vision.",
          }),
        };
      }
      const model = genAI!.getGenerativeModel({
        model: config.gemini.model,
        systemInstruction: opts?.system,
        generationConfig: { temperature: opts?.temperature ?? 0.2 },
      });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: visionToParts(parts) }],
      });
      return { text: result.response.text() };
    },

    async embed(texts) {
      if (!genAI) {
        if (!config.demoMode) {
          throw new Error("GEMINI_API_KEY required when DEMO_MODE=false");
        }
        return texts.map((_, i) => {
          const v = new Array(768).fill(0);
          v[i % 768] = 1;
          return v;
        });
      }
      const model = genAI!.getGenerativeModel({
        model: config.gemini.embedModel,
      });
      const out: number[][] = [];
      for (const text of texts) {
        const res = await model.embedContent(text);
        out.push(res.embedding.values);
      }
      return out;
    },

    async structured<T>(
      messages: ChatMessage[],
      schema: Record<string, unknown>,
      opts?: {
        system?: string;
        temperature?: number;
        images?: Array<{ mimeType: string; data: Buffer }>;
      },
    ) {
      if (!genAI) {
        if (!config.demoMode) {
          throw new Error("GEMINI_API_KEY required when DEMO_MODE=false");
        }
        return demoStructured(schema) as T;
      }

      const parts: Part[] = [];
      for (const img of opts?.images || []) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data.toString("base64"),
          },
        });
      }
      for (const m of messages) {
        if (m.role === "system") continue;
        parts.push({ text: `${m.role}: ${m.content}` });
      }

      const model = genAI!.getGenerativeModel({
        model: config.gemini.model,
        systemInstruction: extractSystem(messages, opts?.system) || undefined,
        generationConfig: {
          temperature: opts?.temperature ?? 0.2,
          responseMimeType: "application/json",
          responseSchema: toResponseSchema(schema),
        },
      });

      const result = await model.generateContent({
        contents: [{ role: "user", parts }],
      });
      const raw = result.response.text();
      return JSON.parse(raw) as T;
    },
  };
}

function demoStructured(schema: Record<string, unknown>): unknown {
  if (schema === undefined) return {};
  // Exposure-shaped demo for scan/analyze flows
  if (
    Array.isArray((schema as { required?: string[] }).required) &&
    (schema as { required: string[] }).required.includes("fragments")
  ) {
    return {
      fragments: [
        {
          id: "f1",
          post_ref: "synthetic_post_1",
          clue_type: "school",
          value: "University badge text (OCR demo)",
          method: "ocr",
          confidence: 0.82,
          posted_at: "2026-11-01T06:30:00Z",
        },
        {
          id: "f2",
          post_ref: "synthetic_post_2",
          clue_type: "venue",
          value: "Café landmark near campus",
          method: "landmark",
          confidence: 0.71,
          posted_at: "2026-11-02T07:05:00Z",
        },
        {
          id: "f3",
          post_ref: "synthetic_post_3",
          clue_type: "schedule",
          value: "Gym posts Mon–Fri ~06:30",
          method: "timestamp",
          confidence: 0.9,
          posted_at: "2026-11-03T06:30:00Z",
        },
      ],
      inferences: [
        {
          id: "i1",
          from: ["f1", "f2", "f3"],
          conclusion: "Daily route and time window around campus (demo)",
          harm_type: "whereabouts",
          risk: "high",
          fix: {
            type: "delay_posting",
            target: "f3",
            instruction:
              "Delay or avoid posting real-time location/routine clues.",
          },
        },
      ],
    };
  }
  if (
    Array.isArray((schema as { required?: string[] }).required) &&
    (schema as { required: string[] }).required.includes("alerts")
  ) {
    return {
      alerts: [
        {
          type: "new_signin",
          date: "2026-12-01",
          sender: "no-reply@accounts.google.com",
          evidence_snippet: "New sign-in on Windows device (synthetic)",
          action: "Review recent devices and enable 2FA if off",
        },
      ],
    };
  }
  return {
    incident_summary: "Synthetic evidence pack summary for demo.",
    timeline: [
      {
        date: "2026-11-15",
        event: "Threatening message received (synthetic)",
        item_ids: ["ev-demo-1"],
      },
    ],
    categories: ["intimidation", "tech-facilitated GBV"],
    applicable_provisions: [
      { instrument: "Computer Crime Proc. 958/2016", article: "13" },
    ],
    index: [{ item_id: "ev-demo-1", description: "Screenshot of message" }],
  };
}

export type { StreamHandlers };
