import type { NextFunction, Request, Response } from 'express';
import { COOKIE_NAMES, getCookie } from '../lib/cookies.js';
import { safeEqualString } from '../lib/tokens.js';
import { ForbiddenError } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit CSRF protection for cookie-authenticated requests.
 * The client reads the token from GET /api/v1/auth/csrf and sends it in the
 * X-CSRF-Token header. The API compares the header with the CSRF cookie.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookieToken = getCookie(req, COOKIE_NAMES.csrf);
  const headerValue = req.headers['x-csrf-token'];
  const headerToken = typeof headerValue === 'string' ? headerValue : null;

  if (!cookieToken || !headerToken || !safeEqualString(cookieToken, headerToken)) {
    next(new ForbiddenError('Invalid CSRF token.'));
    return;
  }
  next();
}
