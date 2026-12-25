import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { COOKIE_NAMES, getCookie } from '../lib/cookies.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

export type AdminPrincipal = {
  email: string;
  sessionId: string;
};

export type CustomerPrincipal = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

export type AdminSessionVerifier = {
  verifySession(token: string): Promise<AdminPrincipal | null>;
};

export type CustomerSessionVerifier = {
  verifySession(token: string): Promise<CustomerPrincipal | null>;
};

/**
 * Admin authentication middleware. Reads the httpOnly admin session cookie,
 * verifies the hashed session record, and rejects missing, expired or revoked
 * sessions. Customer sessions are never accepted here.
 */
export function createRequireAdmin(service: AdminSessionVerifier): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = getCookie(req, COOKIE_NAMES.adminSession);
      if (!token) {
        throw new UnauthorizedError('Admin session required.');
      }
      const principal = await service.verifySession(token);
      if (!principal) {
        throw new UnauthorizedError('Invalid or expired admin session.');
      }
      res.locals.admin = principal;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Customer authentication middleware. Admin sessions are never accepted here. */
export function createRequireCustomer(service: CustomerSessionVerifier): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = getCookie(req, COOKIE_NAMES.customerSession);
      if (!token) {
        throw new UnauthorizedError('Customer session required.');
      }
      const principal = await service.verifySession(token);
      if (!principal) {
        throw new UnauthorizedError('Invalid or expired customer session.');
      }
      res.locals.customer = principal;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Optional customer authentication for cart and checkout. A missing or invalid
 * customer cookie is treated as a guest request, never as an error.
 */
export function createOptionalCustomer(service: CustomerSessionVerifier): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = getCookie(req, COOKIE_NAMES.customerSession);
      if (token) {
        const principal = await service.verifySession(token);
        if (principal) {
          res.locals.customer = principal;
        }
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Reads the principal set by the middleware above. */
export function getAdminPrincipal(res: Response): AdminPrincipal {
  const principal = res.locals.admin as AdminPrincipal | undefined;
  if (!principal) throw new ForbiddenError('Admin session required.');
  return principal;
}

export function getCustomerPrincipal(res: Response): CustomerPrincipal | undefined {
  return res.locals.customer as CustomerPrincipal | undefined;
}
