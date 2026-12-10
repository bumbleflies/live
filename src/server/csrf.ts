import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { parseBearerToken } from './services/AuthService.js';

/** Double-submit cookie: readable by the SPA, echoed back in the header. */
export const CSRF_HEADER = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Constant-time comparison; unequal lengths fail without leaking a prefix. */
export function csrfTokensEqual(expected: string, submitted: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(submitted);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Issues a CSRF cookie on first use and requires the matching header on every
 * unsafe request that relies on ambient cookie credentials. Bearer-token
 * requests are exempt: a cross-site page cannot attach that header, and the
 * Docker healthcheck authenticates that way.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const cookieToken: unknown = req.cookies?.csrf;
  if (typeof cookieToken !== 'string' || cookieToken.length === 0) {
    res.cookie('csrf', randomBytes(32).toString('base64url'), {
      httpOnly: false, // the SPA must read it to echo it back
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
  }
  if (SAFE_METHODS.has(req.method) || parseBearerToken(req.headers.authorization)) {
    next();
    return;
  }
  const submitted = req.get(CSRF_HEADER);
  if (typeof cookieToken !== 'string' || !submitted || !csrfTokensEqual(cookieToken, submitted)) {
    res.status(403).json({ error: 'invalid csrf token' });
    return;
  }
  next();
}
