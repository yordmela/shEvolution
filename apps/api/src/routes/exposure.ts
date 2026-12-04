import { Router } from "express";
import multer from "multer";
import type { LLMProvider } from "../services/ai/provider.js";
import { P3_EXPOSURE_CHAIN } from "../services/ai/prompts.js";
import {
  exposureChainSchema,
  type ExposureChain,
} from "../services/ai/schemas.js";
import { createJob, updateJob } from "../services/jobs/store.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 30 },
});

type Batch = {
  batchId: string;
  expiresAt: string;
  images: Array<{ mimeType: string; data: Buffer; name: string }>;
  notes?: string;
};

const batches = new Map<string, Batch>();

export function exposureRouter(llm: LLMProvider): Router {
  const router = Router();

  router.post(
    "/exposure/ingest",
    upload.array("screenshots", 30),
    (req, res) => {
      const consent = req.body?.consent === "true" || req.body?.consent === true;
      if (!consent) {
        res.status(400).json({ error: "Consent checkbox required before upload" });
        return;
      }
      const files = (Array.isArray(req.files) ? req.files : []) as Array<{
        mimetype: string;
        buffer: Buffer;
        originalname: string;
      }>;
      const batchId = `batch_${Date.now().toString(36)}`;
      const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      batches.set(batchId, {
        batchId,
        expiresAt,
        notes: req.body?.notes ? String(req.body.notes) : undefined,
        images: files.map((f) => ({
          mimeType: f.mimetype,
          data: f.buffer,
          name: f.originalname,
        })),
      });
      res.json({ batchId, expiresAt });
    },
  );

  router.post("/exposure/analyze", async (req, res) => {
    const batchId = String(req.body?.batchId || "");
    const batch = batches.get(batchId);
    if (!batch) {
      res.status(404).json({ error: "Unknown batchId" });
      return;
    }
    const job = createJob("exposure_analyze");

    void (async () => {
      updateJob(job.id, { status: "running" });
      try {
        const chain = await llm.structured<ExposureChain>(
          [
            {
              role: "user",
              content: [
                "Analyze these social posts / screenshots for Exposure Chain risks.",
                batch.notes ? `User notes: ${batch.notes}` : "",
                `Image count: ${batch.images.length}`,
              ]
                .filter(Boolean)
                .join("\n"),
            },
          ],
          exposureChainSchema as unknown as Record<string, unknown>,
          {
            system: P3_EXPOSURE_CHAIN,
            images: batch.images.slice(0, 8).map((img) => ({
              mimeType: img.mimeType,
              data: img.data,
            })),
          },
        );
        updateJob(job.id, {
          status: "done",
          resultId: batchId,
          result: { batchId, chain },
        });
      } catch (err) {
        updateJob(job.id, {
          status: "failed",
          error: err instanceof Error ? err.message : "analyze failed",
        });
      }
    })();

    res.status(202).json({ jobId: job.id });
  });

  router.get("/exposure/chains/:batchId", (req, res) => {
    const batchId = req.params.batchId;
    // Find latest done analyze job for batch
    // Simple: client should poll job; this returns last stored result if present
    res.json({
      batchId,
      note: "Poll GET /api/jobs/:id from analyze for full graph JSON",
    });
  });

  return router;
}
