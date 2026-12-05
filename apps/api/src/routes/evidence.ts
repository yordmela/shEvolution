import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import {
  EvidenceBlobResponseSchema,
  EvidenceSummaryRequestSchema,
  EvidenceSummaryResponseSchema,
  EvidenceUploadMetaSchema,
} from "@biruh-enat/shared";
import type { LLMProvider } from "../services/ai/provider.js";
import { P4_EVIDENCE_SUMMARY } from "../services/ai/prompts.js";
import { evidenceSummarySchema } from "../services/ai/schemas.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
  addEvidenceItem,
  createEvidenceBlobUrl,
  EvidenceStoreError,
  getEvidenceMetadataByIds,
  listEvidence,
} from "../services/evidence/store.js";
import { formatLawContext, retrieveLaw } from "../services/rag/retrieve.js";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_OTHER_BYTES = 100 * 1024 * 1024;
const AES_GCM_TAG_BYTES = 16;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_OTHER_BYTES + AES_GCM_TAG_BYTES },
});

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details: unknown = null,
) {
  return res.status(status).json({
    error: { code, message, details },
  });
}

function validationDetails(error: { issues: Array<{ path: PropertyKey[]; code: string; message: string }> }) {
  return error.issues.map((issue) => ({
    path: issue.path.map(String),
    code: issue.code,
    message: issue.message,
  }));
}

function formValue(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (Array.isArray(value)) return String(value[0] ?? "");
  return String(value ?? "");
}

function userId(req: Request): string | undefined {
  return (req as AuthedRequest).user?.id;
}

function handleUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("ciphertext")(req, res, (error: unknown) => {
    if (!error) return next();

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return sendError(
        res,
        413,
        "PAYLOAD_TOO_LARGE",
        "The encrypted evidence file is too large.",
      );
    }

    return sendError(
      res,
      400,
      "VALIDATION",
      "The evidence upload could not be read.",
    );
  });
}

function isAllowedMime(mime: string) {
  return /^(?:image\/(?:jpeg|png|webp|gif|bmp|heic|heif)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|application\/(?:pdf|octet-stream)|text\/plain)$/i.test(
    mime,
  );
}

function maxBytesForMime(mime: string) {
  return mime.toLowerCase().startsWith("image/")
    ? MAX_IMAGE_BYTES
    : MAX_OTHER_BYTES;
}

function handleRouteError(res: Response, error: unknown) {
  if (error instanceof EvidenceStoreError) {
    return sendError(res, error.status, error.code, error.message, error.details);
  }
  return sendError(
    res,
    500,
    "INTERNAL",
    "The evidence request could not be completed.",
  );
}

/**
 * F2 Court-presentable evidence:
 * - Client encrypts (AES-GCM) + hashes (SHA-256)
 * - Server stores ciphertext in private Storage and metadata in Postgres
 * - Pack PDF is built in the browser after local decrypt
 */
export function evidenceRouter(llm: LLMProvider): Router {
  const router = Router();

  // All evidence, custody, and summary operations use the verified JWT user.
  router.use(requireAuth);

  /** POST /api/evidence — multipart ciphertext + metadata, never passphrase */
  router.post("/evidence", handleUpload, async (req, res) => {
    const authenticatedUserId = userId(req);
    if (!authenticatedUserId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    const body = req.body as Record<string, unknown>;
    if ("passphrase" in body || "plaintext" in body || "plainBytes" in body) {
      sendError(res, 400, "VALIDATION", "Passphrases and plaintext are not accepted.");
      return;
    }

    if (formValue(body, "consent") !== "true") {
      sendError(
        res,
        400,
        "CONSENT_REQUIRED",
        "Explicit consent is required before upload.",
      );
      return;
    }

    if (!req.file?.buffer?.length) {
      sendError(res, 400, "VALIDATION", "Encrypted ciphertext is required.");
      return;
    }

    const parsed = EvidenceUploadMetaSchema.safeParse({
      consent: true,
      sha256: formValue(body, "sha256").toLowerCase(),
      deviceTime: formValue(body, "deviceTime"),
      mime: formValue(body, "mime"),
      source: formValue(body, "source"),
      fileName: formValue(body, "fileName"),
      sizeBytes: Number(formValue(body, "sizeBytes")),
      salt: formValue(body, "salt"),
      iv: formValue(body, "iv"),
    });

    if (!parsed.success) {
      sendError(
        res,
        400,
        "VALIDATION",
        "Evidence metadata is invalid.",
        validationDetails(parsed.error),
      );
      return;
    }

    if (!isAllowedMime(parsed.data.mime)) {
      sendError(res, 415, "VALIDATION", "This MIME type is not supported.");
      return;
    }

    const maxBytes = maxBytesForMime(parsed.data.mime);
    if (
      parsed.data.sizeBytes > maxBytes ||
      req.file.size > maxBytes + AES_GCM_TAG_BYTES
    ) {
      sendError(
        res,
        413,
        "PAYLOAD_TOO_LARGE",
        `Evidence exceeds the ${parsed.data.mime.toLowerCase().startsWith("image/") ? "10 MB" : "100 MB"} limit.`,
      );
      return;
    }

    try {
      const result = await addEvidenceItem({
        userId: authenticatedUserId,
        ...parsed.data,
        ciphertext: req.file.buffer,
      });

      res.status(201).json({
        id: result.item.id,
        sha256: result.item.sha256,
        chainHash: result.custody.entryHash,
        receivedAt: result.item.receivedAt,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  /** GET /api/evidence — metadata only */
  router.get("/evidence", async (req, res) => {
    const authenticatedUserId = userId(req);
    if (!authenticatedUserId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    try {
      res.json({ items: await listEvidence(authenticatedUserId) });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  /** GET /api/evidence/:id/blob — metadata + 60-second signed ciphertext URL */
  router.get("/evidence/:id/blob", async (req, res) => {
    const authenticatedUserId = userId(req);
    if (!authenticatedUserId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    try {
      const result = await createEvidenceBlobUrl(req.params.id, authenticatedUserId);
      if (!result) {
        sendError(res, 404, "NOT_FOUND", "Evidence item not found.");
        return;
      }
      const validated = EvidenceBlobResponseSchema.parse(result);
      res.json(validated);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  /** POST /api/evidence/summary — metadata + user-approved notes only */
  router.post("/evidence/summary", async (req, res) => {
    const authenticatedUserId = userId(req);
    if (!authenticatedUserId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    const parsedRequest = EvidenceSummaryRequestSchema.safeParse(req.body);
    if (!parsedRequest.success) {
      sendError(
        res,
        400,
        "VALIDATION",
        "Evidence summary request is invalid.",
        validationDetails(parsedRequest.error),
      );
      return;
    }

    try {
      const itemIds = [...new Set(parsedRequest.data.itemIds)];
      const metadata = await getEvidenceMetadataByIds(itemIds, authenticatedUserId);
      if (metadata.length !== itemIds.length) {
        sendError(res, 404, "NOT_FOUND", "One or more evidence items were not found.");
        return;
      }

      const userNotes = parsedRequest.data.userNotes ?? "";
      const chunks = await retrieveLaw(
        llm,
        `${userNotes} intimidation threat computer crime evidence`,
      );

      const summary = await llm.structured<unknown>(
        [
          {
            role: "user",
            content: JSON.stringify({
              itemIds,
              userNotes,
              metadata,
              law_chunks: formatLawContext(chunks),
            }),
          },
        ],
        evidenceSummarySchema as unknown as Record<string, unknown>,
        { system: P4_EVIDENCE_SUMMARY },
      );

      const validated = EvidenceSummaryResponseSchema.safeParse(summary);
      if (!validated.success) {
        sendError(res, 502, "INTERNAL", "The evidence summary was unavailable.");
        return;
      }
      res.json(validated.data);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  return router;
}
