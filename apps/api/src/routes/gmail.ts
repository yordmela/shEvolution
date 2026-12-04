import { Router } from "express";
import type { LLMProvider } from "../services/ai/provider.js";
import { P2_GMAIL_SUMMARY } from "../services/ai/prompts.js";
import { gmailAlertsSchema } from "../services/ai/schemas.js";
import {
  demoSecuritySnippets,
  fetchGmailSecuritySnippets,
  getValidAccessToken,
  type GmailSnippet,
} from "../services/oauth/google.js";
import { getGoogleToken, isGoogleConnected } from "../services/oauth/token-store.js";

/** Fallback alerts when LLM is unavailable — still headers/snippet derived. */
function heuristicAlerts(messages: GmailSnippet[]) {
  return messages.map((m) => {
    const text = `${m.subject || ""} ${m.snippet}`.toLowerCase();
    let type:
      | "new_signin"
      | "password_change"
      | "recovery_change"
      | "breach_notice"
      | "2fa_change"
      | "other" = "other";
    if (/sign-?in|login|new device|windows|android|iphone/.test(text)) {
      type = "new_signin";
    } else if (/password/.test(text)) {
      type = "password_change";
    } else if (/recovery|phone|email.*change/.test(text)) {
      type = "recovery_change";
    } else if (/2-?step|2fa|verification/.test(text)) {
      type = "2fa_change";
    } else if (/breach|compromised|suspicious/.test(text)) {
      type = "breach_notice";
    }
    return {
      type,
      date: m.date || new Date().toISOString(),
      sender: m.from || "unknown",
      evidence_snippet: m.snippet.slice(0, 200),
      action:
        type === "new_signin"
          ? "Review recent devices in your Google Account security page."
          : "Open the original alert and confirm it was you.",
    };
  });
}

export function gmailRouter(llm: LLMProvider): Router {
  const router = Router();

  /**
   * POST /api/gmail/summary
   * - If connected (oauth): fetch Gmail headers+snippets (≤50), summarize
   * - If connected (demo): synthetic snippets, summarize
   * - Else: optional body.messages for manual paste; else 401
   * Never stores raw bodies.
   */
  router.post("/gmail/summary", async (req, res) => {
    try {
      if (!isGoogleConnected()) {
        const pasted = req.body?.messages ?? req.body?.snippets;
        if (!Array.isArray(pasted) || !pasted.length) {
          res.status(401).json({
            error: {
              code: "GMAIL_NOT_CONNECTED",
              message: "Connect Gmail (or demo) before requesting a summary.",
              details: null,
            },
          });
          return;
        }
      }

      let messages: GmailSnippet[] = [];
      const token = getGoogleToken();

      if (token?.mode === "oauth") {
        const access = await getValidAccessToken();
        if (!access) {
          res.status(401).json({
            error: {
              code: "GMAIL_TOKEN_EXPIRED",
              message: "Reconnect Gmail — access token refresh failed.",
              details: null,
            },
          });
          return;
        }
        messages = await fetchGmailSecuritySnippets(access, 50);
      } else if (token?.mode === "demo") {
        messages = demoSecuritySnippets();
      } else {
        const pasted = (req.body?.messages ?? req.body?.snippets) as unknown[];
        messages = pasted.slice(0, 50).map((m, i) => {
          if (typeof m === "string") {
            return { id: `paste-${i}`, snippet: m.slice(0, 280) };
          }
          const row = m as Record<string, unknown>;
          return {
            id: String(row.id || `paste-${i}`),
            snippet: String(row.snippet || row.body || "").slice(0, 280),
            from: row.from ? String(row.from) : undefined,
            subject: row.subject ? String(row.subject) : undefined,
            date: row.date ? String(row.date) : undefined,
          };
        });
      }

      // Strip to headers+snippet shaped JSON for the model — no bodies
      const safePayload = messages.map((m) => ({
        date: m.date,
        from: m.from,
        subject: m.subject,
        snippet: m.snippet,
      }));

      let alerts: ReturnType<typeof heuristicAlerts>;
      try {
        const result = (await llm.structured(
          [
            {
              role: "user",
              content: JSON.stringify({ messages: safePayload }),
            },
          ],
          gmailAlertsSchema as unknown as Record<string, unknown>,
          { system: P2_GMAIL_SUMMARY },
        )) as { alerts?: ReturnType<typeof heuristicAlerts> };
        alerts =
          Array.isArray(result.alerts) && result.alerts.length
            ? result.alerts
            : heuristicAlerts(messages);
      } catch {
        alerts = heuristicAlerts(messages);
      }

      res.json({
        alerts,
        source: token?.mode || "paste",
        messageCount: messages.length,
        // Never echo raw bodies
      });
    } catch (err) {
      res.status(500).json({
        error: {
          code: "INTERNAL",
          message: err instanceof Error ? err.message : "gmail summary failed",
          details: null,
        },
      });
    }
  });

  return router;
}
