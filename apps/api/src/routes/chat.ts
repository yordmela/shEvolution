import { Router } from "express";
import type { LLMProvider } from "../services/ai/provider.js";
import { p1GbvAssistant } from "../services/ai/prompts.js";
import {
  citationsFrom,
  formatLawContext,
  retrieveLaw,
} from "../services/rag/retrieve.js";

export function chatRouter(llm: LLMProvider): Router {
  const router = Router();

  /** POST /api/chat — RAG + Gemini (SSE when Accept: text/event-stream). */
  router.post("/chat", async (req, res) => {
    try {
      const lang = String(req.body?.lang || "en");
      const messages = Array.isArray(req.body?.messages)
        ? req.body.messages
        : [];
      const lastUser =
        [...messages].reverse().find((m: { role?: string }) => m.role === "user")
          ?.content || "";

      const chunks = await retrieveLaw(llm, String(lastUser));
      const priorAssistant = messages.filter(
        (m: { role?: string }) => m.role === "assistant",
      ).length;
      const system = p1GbvAssistant(lang, formatLawContext(chunks), {
        isFirstReply: priorAssistant === 0,
      });
      const citations = citationsFrom(chunks);

      const wantsSse =
        String(req.headers.accept || "").includes("text/event-stream") ||
        req.body?.stream === true;

      if (wantsSse) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();

        const { text } = await llm.chat(messages, {
          system,
          temperature: 0.55,
          onToken: (token) => {
            res.write(`data: ${JSON.stringify({ token })}\n\n`);
          },
        });
        res.write(
          `data: ${JSON.stringify({
            done: true,
            reply: text,
            citations,
            assistant: "personal_safety_aide",
          })}\n\n`,
        );
        res.end();
        return;
      }

      const { text } = await llm.chat(messages, {
        system,
        temperature: 0.55,
      });
      res.json({
        reply: text,
        citations,
        assistant: "personal_safety_aide",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "chat failed";
      res.status(500).json({
        error: { code: "INTERNAL", message, details: null },
      });
    }
  });

  return router;
}
