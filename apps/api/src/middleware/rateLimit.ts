import { rateLimit, type Options } from 'express-rate-limit';
import type { RequestHandler } from 'express';

export type RateLimitPolicy = {
  windowMs: number;
  max: number;
  message: string;
};

export const RATE_LIMIT_POLICIES = {
  authLogin: {
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many login attempts. Please try again later.',
  },
  publicCatalogue: {
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: 'Too many requests. Please try again later.',
  },
  adminProtected: {
    windowMs: 15 * 60 * 1000,
    max: 120,
    message: 'Too many requests. Please try again later.',
  },
} as const satisfies Record<string, RateLimitPolicy>;

function createLimiter(policy: RateLimitPolicy, options: Partial<Options> = {}): RequestHandler {
  return rateLimit({
    windowMs: policy.windowMs,
    max: policy.max,
    standardHeaders: true,
    legacyHeaders: false,
    // Express `trust proxy` stays false and the verified client IP is set on
    // req.ip by proxyAuth after the shared-secret check. The limiter still
    // keys on req.ip; only the check that assumes trust proxy is set is off.
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: policy.message,
        },
      });
    },
    ...options,
  }) as unknown as RequestHandler;
}

export function createRateLimiter(policy: RateLimitPolicy, options: Partial<Options> = {}): RequestHandler {
  return createLimiter(policy, options);
}

export const authLoginRateLimiter = createRateLimiter(RATE_LIMIT_POLICIES.authLogin);
export const publicCatalogueRateLimiter = createRateLimiter(RATE_LIMIT_POLICIES.publicCatalogue);
export const adminProtectedRateLimiter = createRateLimiter(RATE_LIMIT_POLICIES.adminProtected);
