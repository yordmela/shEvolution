import type { NextFunction, Request, Response } from "express";
import { supabase } from "../db/client.js";

export type AuthedRequest = Request & {
  user?: {
    id: string;
    email?: string;
  };
};

/**
 * Verify the user's Supabase access token.
 * Only authenticated users are allowed to continue.
 */
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;

  // Check whether the request includes a Bearer token.
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Missing bearer token",
        details: null,
      },
    });
  }

  const token = header.slice("Bearer ".length).trim();

  // Check whether the token is empty.
  if (!token) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid bearer token",
        details: null,
      },
    });
  }

  // Check whether Supabase is configured.
  if (!supabase) {
    return res.status(503).json({
      error: {
        code: "AUTH_NOT_CONFIGURED",
        message: "Authentication service is not configured.",
        details: null,
      },
    });
  }

  try {
    // Ask Supabase to verify the access token.
    const { data, error } = await supabase.auth.getUser(token);

    // Reject invalid or expired tokens.
    if (error || !data.user) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid or expired access token.",
          details: null,
        },
      });
    }

    // Attach the authenticated user's information to the request.
    req.user = {
      id: data.user.id,
      email: data.user.email,
    };

    // Continue to the next middleware or route handler.
    return next();
  } catch (error) {
    return next(error);
  }
}
