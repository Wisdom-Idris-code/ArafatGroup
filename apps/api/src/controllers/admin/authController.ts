import type { Request, Response } from 'express';
import {
  clearSessionCookie,
  COOKIE_NAMES,
  ensureCsrfToken,
  getCookie,
  setSessionCookie,
} from '../../lib/cookies.js';
import { UnauthorizedError } from '../../lib/errors.js';
import type { AdminAuthService } from '../../services/adminAuthService.js';

export function createAdminAuthController(service: AdminAuthService) {
  return {
    login: async (req: Request, res: Response) => {
      const { email, password } = req.body as { email: string; password: string };
      const result = await service.login(email, password);
      setSessionCookie(res, COOKIE_NAMES.adminSession, result.token, result.maxAgeMs);
      const csrfToken = ensureCsrfToken(req, res);
      res.json({
        admin: { email: result.email },
        expiresAt: result.expiresAt,
        csrfToken,
      });
    },
    me: async (req: Request, res: Response) => {
      const token = getCookie(req, COOKIE_NAMES.adminSession);
      if (!token) throw new UnauthorizedError('Admin session required.');
      const principal = await service.verifySession(token);
      if (!principal) throw new UnauthorizedError('Invalid or expired admin session.');
      res.json({ admin: { email: principal.email } });
    },
    logout: async (req: Request, res: Response) => {
      const token = getCookie(req, COOKIE_NAMES.adminSession);
      if (token) {
        await service.logout(token);
      }
      clearSessionCookie(res, COOKIE_NAMES.adminSession);
      res.status(204).end();
    },
  };
}
