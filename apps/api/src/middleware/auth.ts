import type { NextFunction, Request, Response } from 'express';

export type AuthedRequest = Request & {
  user?: { id: string; email?: string };
};

/**
 * Verify Supabase JWT via supabase.auth.getUser(token).
 * Wire the Supabase client in db/client.ts during sprint setup.
 */
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing bearer token',
        details: null,
      },
    });
  }

  // TODO(Melekte): replace with supabase.auth.getUser(token)
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid bearer token',
        details: null,
      },
    });
  }

  req.user = { id: 'todo-replace-with-supabase-uid' };
  return next();
}
