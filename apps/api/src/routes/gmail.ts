import { Router } from "express";
import type { LLMProvider } from "../services/ai/provider.js";
import { P2_GMAIL_SUMMARY } from "../services/ai/prompts.js";
import { gmailAlertsSchema } from "../services/ai/schemas.js";

export function gmailRouter(llm: LLMProvider): Router {
  const router = Router();

  /** POST /api/gmail/summary — headers/snippets → structured alerts (no raw storage). */
  router.post("/gmail/summary", async (req, res) => {
    try {
      const messages = req.body?.messages ?? req.body?.snippets ?? [];
      const result = await llm.structured(
        [
          {
            role: "user",
            content: JSON.stringify({ messages }),
          },
        ],
        gmailAlertsSchema as unknown as Record<string, unknown>,
        { system: P2_GMAIL_SUMMARY },
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "gmail summary failed",
      });
    }
  });

  return router;
}
