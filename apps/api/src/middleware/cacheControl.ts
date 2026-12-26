import type { NextFunction, Request, Response } from 'express';

/**
 * Default caching policy for the API.
 *
 * The API serves authenticated, session-dependent and administrative data, so
 * every response is non-cacheable unless a route explicitly opts in. This
 * middleware sets `Cache-Control: no-store` and `Pragma: no-cache` on every
 * response before it is sent, protecting sensitive responses from browser and
 * intermediary caches.
 */
export const NO_STORE_VALUE = 'no-store';

export function noStoreMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', NO_STORE_VALUE);
  res.setHeader('Pragma', 'no-cache');
  next();
}

/**
 * Conservative public caching policy for non-personalized catalogue GETs.
 *
 * Applied only to the public product, category and collection routes. The
 * cache header is upgraded to a short public TTL only for successful (2xx)
 * GET responses. Every other method and every error response keeps
 * `no-store`, so errors and personalized/administrative responses are never
 * publicly cached.
 */
export const PUBLIC_CATALOGUE_CACHE_VALUE = 'public, max-age=60, stale-while-revalidate=30';

export function publicCatalogueCacheMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', NO_STORE_VALUE);
  res.setHeader('Pragma', 'no-cache');

  const originalSend = res.send.bind(res);
  const originalEnd = res.end.bind(res);

  const applyPolicy = (): void => {
    if (req.method === 'GET' && res.statusCode >= 200 && res.statusCode < 300) {
      res.setHeader('Cache-Control', PUBLIC_CATALOGUE_CACHE_VALUE);
      res.removeHeader('Pragma');
    } else {
      res.setHeader('Cache-Control', NO_STORE_VALUE);
      res.setHeader('Pragma', 'no-cache');
    }
  };

  res.send = function (body: unknown) {
    if (!res.headersSent) applyPolicy();
    return originalSend(body);
  } as typeof res.send;

  // Cover responses that bypass res.send (for example res.end or res.status().end()).
  // Headers must be set before they are flushed, so apply the policy here too.
  // Accept variadic arguments so direct res.end(chunk, cb) and res.end(cb) calls
  // keep working instead of being misinterpreted as (chunk, encoding, cb).
  res.end = function (...args: unknown[]) {
    if (!res.headersSent) applyPolicy();
    return originalEnd(...(args as Parameters<typeof originalEnd>));
  } as typeof res.end;

  next();
}