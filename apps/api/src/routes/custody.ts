import { Router } from "express";
import type { Response } from "express";
import {
  CustodyListResponseSchema,
  CustodyVerificationSchema,
} from "@biruh-enat/shared";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
  EvidenceStoreError,
  listCustody,
  markExported,
  verifyCustody,
} from "../services/evidence/store.js";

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

function authenticatedUserId(req: AuthedRequest): string | undefined {
  return req.user?.id;
}

function handleRouteError(res: Response, error: unknown) {
  if (error instanceof EvidenceStoreError) {
    return sendError(res, error.status, error.code, error.message, error.details);
  }

  return sendError(
    res,
    500,
    "INTERNAL",
    "The custody request could not be completed.",
  );
}

/**
 * BE-V2 custody endpoints. This is mounted once under /api in index.ts.
 * The store performs user-scoped queries and delegates chain appends and
 * verification to the transactional Supabase functions.
 */
export function custodyRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/custody", async (req, res) => {
    const userId = authenticatedUserId(req as AuthedRequest);
    if (!userId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    try {
      const evidenceId = req.query.evidenceId
        ? String(req.query.evidenceId)
        : undefined;
      const response = CustodyListResponseSchema.parse({
        entries: await listCustody(userId, evidenceId),
      });
      res.json(response);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get("/custody/verify", async (req, res) => {
    const userId = authenticatedUserId(req as AuthedRequest);
    if (!userId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    try {
      const response = CustodyVerificationSchema.parse(await verifyCustody(userId));
      res.json(response);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // FE-12's export action remains an audit-only event. It never receives or
  // returns plaintext evidence.
  router.post("/evidence/exported", async (req, res) => {
    const userId = authenticatedUserId(req as AuthedRequest);
    if (!userId) {
      sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
      return;
    }

    const itemIds = Array.isArray(req.body?.itemIds)
      ? req.body.itemIds.map(String)
      : [];
    if (!itemIds.length) {
      sendError(res, 400, "VALIDATION", "At least one evidence item is required.");
      return;
    }

    try {
      res.json({ entries: await markExported(itemIds, userId) });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  return router;
}
