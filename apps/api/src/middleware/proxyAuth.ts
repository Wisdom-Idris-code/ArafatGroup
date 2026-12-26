import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isIP } from 'node:net';
import { env } from '../config/env.js';
import { safeEqualString } from '../lib/tokens.js';
import { UnauthorizedError } from '../lib/errors.js';

/**
 * Request header injected by Vercel on every rewrite to the origin. The name
 * must match the `routes` transform in `vercel.json`. Vercel's `set`
 * operation replaces any client-supplied value, so visitors cannot override it.
 */
export const PROXY_SECRET_HEADER = 'x-vercel-proxy-secret';

/**
 * Extract the original visitor IP from Vercel's documented forwarding headers.
 *
 * Only call this after the proxy secret has been verified. Vercel controls
 * these headers for proxied traffic, so they are trusted at that point.
 * `x-real-ip` is preferred (single value, visitor IP). `x-forwarded-for`
 * is a fallback using its leftmost (client) entry.
 */
export function extractClientIp(req: Request): string | null {
  const realIpHeader = req.headers['x-real-ip'];
  const realIp = (Array.isArray(realIpHeader) ? realIpHeader[0] : realIpHeader)?.trim();
  if (realIp && isIP(realIp)) {
    return realIp;
  }

  const forwardedHeader = req.headers['x-forwarded-for'];
  const forwardedRaw = Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader;
  if (forwardedRaw) {
    const first = forwardedRaw.split(',')[0]?.trim();
    if (first && isIP(first)) {
      return first;
    }
  }

  return null;
}

/**
 * Middleware factory that verifies the shared secret injected by Vercel.
 *
 * - Rejects requests without a valid secret (401).
 * - Uses a timing-safe comparison.
 * - Does not reveal the expected secret in errors or logs.
 * - Applies to all API routes, including health and public catalogue.
 * - Does not touch cookie authentication or CSRF protection.
 * - Fails closed when the secret is not configured. Env validation requires
 *   the secret outside test mode, so this is a defence against a bad
 *   configuration.
 *
 * On successful verification, the original client IP is extracted from Vercel's
 * forwarding headers and stored on `req.ip` so rate limiters key on it.
 */
export function createProxyAuth(): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const expected = env.PROXY_SHARED_SECRET;

    // Missing secret always fails closed. Env validation requires it outside
    // test mode, so this branch is only a defence against a bad configuration.
    if (!expected) {
      // eslint-disable-next-line no-console
      console.error('[proxy-auth] PROXY_SHARED_SECRET is not configured');
      next(new UnauthorizedError('Unauthorized.'));
      return;
    }

    const providedHeader = req.headers[PROXY_SECRET_HEADER];
    const provided = Array.isArray(providedHeader) ? providedHeader[0] : providedHeader;

    if (typeof provided !== 'string' || !safeEqualString(provided, expected)) {
      // Do not log the provided or expected value.
      // eslint-disable-next-line no-console
      console.warn('[proxy-auth] rejected request without valid proxy secret');
      next(new UnauthorizedError('Unauthorized.'));
      return;
    }

    const clientIp = extractClientIp(req);
    if (clientIp) {
      try {
        Object.defineProperty(req, 'ip', {
          value: clientIp,
          writable: true,
          configurable: true,
        });
      } catch {
        // Fall back silently; req.ip keeps its default.
      }
    }

    next();
  };
}