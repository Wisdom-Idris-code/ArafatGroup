import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { issueAdminToken } from '../../middleware/auth.js';
import { UnauthorizedError } from '../../lib/errors.js';
import { timingSafeEqual } from 'node:crypto';

export function login(req: Request, res: Response): void {
  const { email, password } = req.body as { email: string; password: string };

  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.JWT_SECRET) {
    res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Admin authentication is not configured.' } });
    return;
  }

  const emailMatch = email === env.ADMIN_EMAIL;
  let passwordMatch = false;
  try {
    passwordMatch = timingSafeEqual(Buffer.from(password), Buffer.from(env.ADMIN_PASSWORD));
  } catch {
    passwordMatch = false;
  }

  if (!emailMatch || !passwordMatch) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  const accessToken = issueAdminToken(email);
  res.json({ accessToken, tokenType: 'Bearer', expiresIn: 8 * 60 * 60 });
}