import { Router } from "express";
import { randomBytes } from "node:crypto";
import { config, googleOAuthConfigured } from "../config.js";
import {
  connectDemo,
  createPkcePair,
  exchangeCode,
  googleAuthUrl,
  revokeGoogleToken,
  saveOAuthTokens,
} from "../services/oauth/google.js";
import {
  clearGoogleToken,
  getGoogleToken,
  isGoogleConnected,
  savePkce,
  takePkce,
} from "../services/oauth/token-store.js";

function b64url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function oauthRouter(): Router {
  const router = Router();

  /** GET /api/oauth/google/status */
  router.get("/oauth/google/status", (_req, res) => {
    const token = getGoogleToken();
    res.json({
      configured: googleOAuthConfigured(),
      connected: isGoogleConnected(),
      demo: !googleOAuthConfigured() || token?.mode === "demo" || config.demoMode,
      mode: token?.mode ?? null,
      email: token?.email ?? null,
      connectedAt: token?.connectedAt ?? null,
    });
  });

  /**
   * GET /api/oauth/google/start
   * Real Google OAuth when credentials exist; otherwise 400 with demo hint.
   */
  router.get("/oauth/google/start", (_req, res) => {
    if (!googleOAuthConfigured()) {
      res.status(400).json({
        error: {
          code: "OAUTH_NOT_CONFIGURED",
          message:
            "Google OAuth is not configured. Use demo connect instead.",
          details: { demo: true },
        },
      });
      return;
    }
    const state = b64url(randomBytes(24));
    const { verifier, challenge } = createPkcePair();
    savePkce(state, verifier);
    res.redirect(googleAuthUrl(state, challenge));
  });

  /** POST /api/oauth/google/demo — consent-based demo connect (no Google). */
  router.post("/oauth/google/demo", (_req, res) => {
    connectDemo();
    res.json({
      connected: true,
      mode: "demo",
      connectedAt: getGoogleToken()?.connectedAt,
    });
  });

  /** GET /api/oauth/google/callback */
  router.get("/oauth/google/callback", async (req, res) => {
    const web = config.webOrigin.replace(/\/$/, "");
    const fail = (msg: string) => {
      res.redirect(
        `${web}/assistant?gmail=error&reason=${encodeURIComponent(msg)}`,
      );
    };
    try {
      const err = req.query.error ? String(req.query.error) : "";
      if (err) {
        fail(err);
        return;
      }
      const code = req.query.code ? String(req.query.code) : "";
      const state = req.query.state ? String(req.query.state) : "";
      if (!code || !state) {
        fail("missing_code");
        return;
      }
      const verifier = takePkce(state);
      if (!verifier) {
        fail("invalid_state");
        return;
      }
      const tokens = await exchangeCode(code, verifier);
      saveOAuthTokens(tokens);
      res.redirect(`${web}/assistant?gmail=1`);
    } catch (e) {
      fail(e instanceof Error ? e.message : "oauth_failed");
    }
  });

  /** DELETE /api/oauth/google */
  router.delete("/oauth/google", async (_req, res) => {
    await revokeGoogleToken();
    clearGoogleToken();
    res.status(204).end();
  });

  return router;
}
