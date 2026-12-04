import { Router } from "express";

/** GET /api/takedown/:evidenceId — pre-filled report channels (SRS §4b). */
export function takedownRouter(): Router {
  const router = Router();

  router.get("/takedown/:evidenceId", (req, res) => {
    const id = req.params.evidenceId;
    res.json([
      {
        platform: "Meta (Instagram/Facebook)",
        formUrl: "https://www.facebook.com/help/contact/209046679279749",
        prefilledText: `Report of non-consensual / abusive content. Evidence ID: ${id}. Please review attached hashes and timestamps.`,
        channel: "form",
      },
      {
        platform: "TikTok",
        formUrl: "https://www.tiktok.com/legal/report/feedback",
        prefilledText: `Abuse / intimate image report. Evidence ID: ${id}.`,
        channel: "form",
      },
      {
        platform: "X",
        formUrl: "https://help.x.com/forms/abusiveuser",
        prefilledText: `Abusive content report. Evidence ID: ${id}.`,
        channel: "form",
      },
      {
        platform: "StopNCII",
        formUrl: "https://stopncii.org/",
        appPath: "/ncii/",
        prefilledText:
          "Open /ncii/ in Daily Notes: hash on-device → consent → Open StopNCII (you submit). Partners match copies.",
        channel: "stopncii",
      },
      {
        platform: "Google Search NCII removal",
        formUrl: "https://support.google.com/websearch/answer/16305143",
        prefilledText: "Request removal of personal sexual content from Google Search.",
        channel: "form",
      },
      {
        platform: "Telegram",
        formUrl: "mailto:abuse@telegram.org",
        prefilledText: `Illegal public content report. Evidence ID: ${id}.`,
        channel: "email",
      },
    ]);
  });

  return router;
}
