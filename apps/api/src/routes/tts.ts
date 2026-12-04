import { Router } from "express";
import fetch from "node-fetch";
import { config } from "../config.js";

type LangPack = {
  cloud: string;
  voice?: string;
  /** Ordered translate TTS language attempts */
  translate: string[];
};

/** App lang → providers. om/ti have limited vendor support. */
const LANG_MAP: Record<string, LangPack> = {
  en: { cloud: "en-US", voice: "en-US-Standard-C", translate: ["en"] },
  am: { cloud: "am-ET", voice: "am-ET-Standard-A", translate: ["am"] },
  // Oromo: no native Cloud/Translate voice; Latin script → en, Ge'ez → am
  om: { cloud: "am-ET", voice: "am-ET-Standard-A", translate: ["om", "en", "am"] },
  // Tigrinya: usually Ge'ez → Amharic voice is the usable fallback
  ti: { cloud: "am-ET", voice: "am-ET-Standard-A", translate: ["ti", "am", "en"] },
};

const ETHIOPIC = /[\u1200-\u137F]/;

/**
 * POST /api/tts — { text, lang } → audio/mpeg
 * Prefers Google Cloud TTS when GOOGLE_TTS_API_KEY is set; otherwise demo translate TTS.
 */
export function ttsRouter(): Router {
  const router = Router();

  router.post("/tts", async (req, res) => {
    try {
      const text = String(req.body?.text || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 800);
      const lang = String(req.body?.lang || "en").toLowerCase();
      if (!text) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "text required",
            details: null,
          },
        });
        return;
      }

      const mapped = LANG_MAP[lang] || LANG_MAP.en!;
      let used = lang;

      if (config.googleTtsApiKey) {
        const audio = await synthesizeCloud(text, mapped.cloud, mapped.voice);
        if (audio) {
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("X-TTS-Lang", mapped.cloud);
          res.setHeader("X-TTS-Provider", "google-cloud");
          res.send(audio);
          return;
        }
      }

      const attempts = [...mapped.translate];
      // Prefer Amharic over English when the text is Ge'ez (common for ti, sometimes am mixed)
      if (ETHIOPIC.test(text)) {
        for (const code of ["am", "ti"]) {
          if (!attempts.includes(code)) attempts.unshift(code);
        }
      }

      let lastErr: Error | null = null;
      for (const tl of attempts) {
        try {
          const audio = await synthesizeTranslate(text, tl);
          used = tl;
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("X-TTS-Lang", tl);
          res.setHeader("X-TTS-Provider", "demo-translate");
          if (tl !== lang) {
            res.setHeader(
              "X-TTS-Fallback",
              `Requested ${lang}; played with ${tl} voice`,
            );
          }
          res.send(audio);
          return;
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
        }
      }

      throw lastErr || new Error(`No TTS voice for lang=${used}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "tts failed";
      res.status(500).json({
        error: { code: "INTERNAL", message, details: null },
      });
    }
  });

  return router;
}

async function synthesizeCloud(
  text: string,
  languageCode: string,
  voiceName?: string,
): Promise<Buffer | null> {
  const url = `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(config.googleTtsApiKey)}`;
  const body = {
    input: { text },
    voice: {
      languageCode,
      ...(voiceName ? { name: voiceName } : { ssmlGender: "FEMALE" }),
    },
    audioConfig: { audioEncoding: "MP3", speakingRate: 1.0 },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    console.warn(
      "Cloud TTS failed, will try demo fallback:",
      res.status,
      errText.slice(0, 200),
    );
    return null;
  }
  const json = (await res.json()) as { audioContent?: string };
  if (!json.audioContent) return null;
  return Buffer.from(json.audioContent, "base64");
}

/** Demo fallback — server-side Google Translate TTS. */
async function synthesizeTranslate(text: string, tl: string): Promise<Buffer> {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length) {
    if (rest.length <= 180) {
      chunks.push(rest);
      break;
    }
    let cut = rest.lastIndexOf(" ", 180);
    if (cut < 40) cut = 180;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).trim();
  }

  const parts: Buffer[] = [];
  for (const chunk of chunks) {
    const url =
      "https://translate.google.com/translate_tts?" +
      new URLSearchParams({
        ie: "UTF-8",
        client: "tw-ob",
        q: chunk,
        tl,
      }).toString();
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Accept: "audio/mpeg,audio/*;q=0.9,*/*;q=0.8",
        Referer: "https://translate.google.com/",
      },
    });
    if (!res.ok) {
      throw new Error(`Translate TTS failed (${res.status}) for lang=${tl}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    // HTML error pages sometimes return 200
    if (buf.length < 200 || buf.slice(0, 15).toString("utf8").includes("<!")) {
      throw new Error(`Translate TTS empty/invalid for lang=${tl}`);
    }
    parts.push(buf);
  }
  return Buffer.concat(parts);
}
