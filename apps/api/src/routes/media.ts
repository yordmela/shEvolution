import { Router } from "express";
import multer from "multer";
import exifr from "exifr";
import { createJob, updateJob } from "../services/jobs/store.js";
import { scanImageBuffer, scanImageUrl } from "../services/moderation/index.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function stripGps(exif: Record<string, unknown> | null | undefined) {
  if (!exif) return { hasGps: false, fields: {} as Record<string, unknown> };
  const lat = exif.latitude ?? exif.GPSLatitude;
  const lon = exif.longitude ?? exif.GPSLongitude;
  const hasGps = lat != null && lon != null;
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(exif)) {
    if (/gps|latitude|longitude/i.test(k)) continue;
    safe[k] = v;
  }
  return {
    hasGps: Boolean(hasGps),
    gpsWarning: hasGps
      ? "Image metadata contains GPS coordinates — consider stripping before sharing."
      : undefined,
    fields: safe,
    gpsPresent: Boolean(hasGps),
  };
}

export function mediaRouter(): Router {
  const router = Router();

  /**
   * POST /api/media/scan
   * Free path: OpenAI omni-moderation → Gemini vision → demo.
   */
  router.post(
    "/media/scan",
    upload.single("plaintextUpload"),
    async (req, res) => {
      try {
        const evidenceId = req.body?.evidenceId
          ? String(req.body.evidenceId)
          : undefined;
        const job = createJob("media_scan");

        const run = async () => {
          updateJob(job.id, { status: "running" });
          try {
            let buffer: Buffer | undefined;
            let filename = "upload.jpg";
            let mime = "image/jpeg";

            if (req.file?.buffer) {
              buffer = req.file.buffer;
              filename = req.file.originalname || filename;
              mime = req.file.mimetype || mime;
            } else if (req.body?.url) {
              const moderation = await scanImageUrl(String(req.body.url));
              const result = {
                evidenceId,
                moderation: {
                  provider: moderation.provider,
                  model: moderation.model,
                  flagged: moderation.flagged,
                  labels: moderation.labels,
                },
                exif: { hasGps: false, fields: {} },
                matches: [] as unknown[],
                stopNciiHint: moderation.labels.some(
                  (l) => l.category === "sexual" && l.flagged,
                )
                  ? "Intimate content: open /ncii/ to hash on-device and hand off to StopNCII (you submit)."
                  : undefined,
                stopNciiPath: "/ncii/",
              };
              updateJob(job.id, {
                status: "done",
                resultId: `scan_${job.id}`,
                result,
                plaintextCleared: true,
              });
              return;
            }

            if (!buffer) {
              throw new Error(
                "Provide multipart field plaintextUpload (image ≤10MB) or url",
              );
            }

            const [moderation, exifRaw] = await Promise.all([
              scanImageBuffer(buffer, filename, mime),
              exifr
                .parse(buffer, { gps: true })
                .catch(() => null) as Promise<Record<string, unknown> | null>,
            ]);

            const exif = stripGps(exifRaw);
            const result = {
              evidenceId,
              moderation: {
                provider: moderation.provider,
                model: moderation.model,
                flagged: moderation.flagged,
                labels: moderation.labels.map((l) => ({
                  category: l.category,
                  label: l.label,
                  score: l.score,
                  flagged: l.flagged,
                })),
              },
              exif,
              matches: [],
              stopNciiHint: moderation.labels.some(
                (l) => l.category === "sexual" && l.flagged,
              )
                ? "Intimate content: open /ncii/ to hash on-device and hand off to StopNCII (you submit)."
                : undefined,
              stopNciiPath: "/ncii/",
              takedownHint:
                "Use GET /api/takedown/:evidenceId for pre-filled report text.",
            };

            buffer = undefined;

            updateJob(job.id, {
              status: "done",
              resultId: `scan_${job.id}`,
              result,
              plaintextCleared: true,
            });
          } catch (err) {
            updateJob(job.id, {
              status: "failed",
              error: err instanceof Error ? err.message : "scan failed",
              plaintextCleared: true,
            });
          }
        };

        void run();
        res.status(202).json({ jobId: job.id });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "scan enqueue failed",
        });
      }
    },
  );

  return router;
}
