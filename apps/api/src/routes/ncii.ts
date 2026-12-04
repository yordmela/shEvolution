import { Router } from "express";
import {
  addOccurrence,
  buildEvidencePack,
  consentNciiCase,
  createNciiCase,
  getNciiCase,
  markHandedOff,
  markUserSubmitted,
  publicCase,
} from "../services/ncii/store.js";

/**
 * Practical StopNCII flow (SRS F3):
 * 1) Browser hashes media (WebCrypto) — file never required on server
 * 2) Consent
 * 3) Handoff to https://stopncii.org/ (she submits)
 * 4) Track occurrences + evidence packs when new URLs appear
 */
export function nciiRouter(): Router {
  const router = Router();

  /** POST /api/ncii/cases — register fingerprint only */
  router.post("/ncii/cases", (req, res) => {
    try {
      const body = req.body || {};
      const record = createNciiCase({
        sha256: String(body.sha256 || ""),
        mime: String(body.mime || "application/octet-stream"),
        sizeBytes: Number(body.sizeBytes || 0),
        fileName: String(body.fileName || "media"),
        knownPublicUrl: body.knownPublicUrl
          ? String(body.knownPublicUrl)
          : undefined,
        notes: body.notes ? String(body.notes) : undefined,
      });
      res.status(201).json(publicCase(record));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "create failed",
      });
    }
  });

  router.get("/ncii/cases/:id", (req, res) => {
    const c = getNciiCase(req.params.id);
    if (!c) {
      res.status(404).json({ error: "Case not found" });
      return;
    }
    res.json(publicCase(c));
  });

  /** POST /api/ncii/cases/:id/consent */
  router.post("/ncii/cases/:id/consent", (req, res) => {
    try {
      if (req.body?.consent !== true && req.body?.consent !== "true") {
        res.status(400).json({ error: "consent must be true" });
        return;
      }
      const c = consentNciiCase(req.params.id);
      res.json(publicCase(c));
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : "consent failed",
      });
    }
  });

  /**
   * POST /api/ncii/cases/:id/handoff
   * Marks ready + returns StopNCII URL (app opens it; she submits).
   */
  router.post("/ncii/cases/:id/handoff", (req, res) => {
    try {
      const c = markHandedOff(req.params.id);
      res.json({
        case: publicCase(c),
        openUrl: c.stopNciiUrl,
        instructions: [
          "StopNCII will ask you to create/submit a hash in their tool.",
          "You can use the same file; our SHA-256 is for your evidence chain.",
          "Partners (Meta, TikTok, Reddit, Snap, X, Bluesky, Microsoft, …) match copies on their side.",
          "Return here and tap “I submitted on StopNCII” when done.",
        ],
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "handoff failed",
      });
    }
  });

  router.post("/ncii/cases/:id/submitted", (req, res) => {
    try {
      const c = markUserSubmitted(req.params.id);
      res.json(publicCase(c));
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : "update failed",
      });
    }
  });

  /** New public copy found → new occurrence + evidence pack */
  router.post("/ncii/cases/:id/occurrences", (req, res) => {
    try {
      const url = String(req.body?.platformUrl || "").trim();
      if (!url) {
        res.status(400).json({ error: "platformUrl required" });
        return;
      }
      const c = addOccurrence(req.params.id, url);
      const last = c.occurrences[c.occurrences.length - 1]!;
      res.status(201).json({
        case: publicCase(c),
        occurrence: last,
        evidencePack: buildEvidencePack(c.id, last.id),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "occurrence failed",
      });
    }
  });

  router.get("/ncii/cases/:id/evidence-pack", (req, res) => {
    try {
      const occId = req.query.occurrenceId
        ? String(req.query.occurrenceId)
        : undefined;
      res.json(buildEvidencePack(req.params.id, occId));
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : "pack failed",
      });
    }
  });

  return router;
}
