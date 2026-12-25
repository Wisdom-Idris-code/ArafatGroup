import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env.js';
import { generateToken } from './tokens.js';

export const COOKIE_NAMES = {
  adminSession: 'arafat_admin_session',
  customerSession: 'arafat_customer_session',
  guestCart: 'arafat_guest',
  csrf: 'arafat_csrf',
} as const;

function isProduction(): boolean {
  return env.NODE_ENV === 'production';
}

/**
 * Cookie settings.
 * Production: the storefront reaches the API through the same origin (Vercel
 * proxy) or a same-site API subdomain. Cookies are host-only, Secure and
 * SameSite=Lax, so they are first-party and never rely on third-party cookies.
 * Development: the Vite proxy makes the app same-origin over HTTP, so Lax
 * without Secure works.
 */
export function sessionCookieOptions(maxAgeMs: number, httpOnly = true): CookieOptions {
  const production = isProduction();
  return {
    httpOnly,
    secure: production,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function csrfCookieOptions(): CookieOptions {
  // Readable by the API response flow, not by scripts on the web origin.
  return sessionCookieOptions(30 * 24 * 60 * 60 * 1000, false);
}

export function setSessionCookie(
  res: Response,
  name: string,
  token: string,
  maxAgeMs: number,
): void {
  res.cookie(name, token, sessionCookieOptions(maxAgeMs));
}

export function clearSessionCookie(res: Response, name: string): void {
  const production = isProduction();
  res.clearCookie(name, {
    httpOnly: true,
    secure: production,
    sameSite: 'lax',
    path: '/',
  });
}

export function getCookie(req: Request, name: string): string | null {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Reads the CSRF cookie or creates a new token and sets the cookie. */
export function ensureCsrfToken(req: Request, res: Response): string {
  const existing = getCookie(req, COOKIE_NAMES.csrf);
  if (existing) return existing;
  const token = generateToken();
  res.cookie(COOKIE_NAMES.csrf, token, csrfCookieOptions());
  return token;
}

/** Reads or creates the guest cart token cookie. */
export function ensureGuestToken(req: Request, res: Response): string {
  const existing = getCookie(req, COOKIE_NAMES.guestCart);
  if (existing) return existing;
  const token = generateToken();
  setSessionCookie(res, COOKIE_NAMES.guestCart, token, 180 * 24 * 60 * 60 * 1000);
  return token;
}
