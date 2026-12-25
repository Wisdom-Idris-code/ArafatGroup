import type { Request, Response } from 'express';
import {
  clearSessionCookie,
  COOKIE_NAMES,
  ensureCsrfToken,
  getCookie,
  setSessionCookie,
} from '../lib/cookies.js';
import { UnauthorizedError } from '../lib/errors.js';
import type { CustomerAuthService } from '../services/customerAuthService.js';
import type { CartService } from '../services/cartService.js';

type CustomerAuthControllerDeps = {
  customerAuthService: CustomerAuthService;
  cartService: CartService;
};

export function createCustomerAuthController({
  customerAuthService,
  cartService,
}: CustomerAuthControllerDeps) {
  async function mergeGuestIfPresent(req: Request, res: Response, customerId: string) {
    const guestToken = getCookie(req, COOKIE_NAMES.guestCart);
    if (!guestToken) return;
    await cartService.mergeGuestCart(guestToken, customerId);
    // The guest cart is merged and deleted; remove the guest cookie.
    clearSessionCookie(res, COOKIE_NAMES.guestCart);
  }

  return {
    csrf: (req: Request, res: Response) => {
      const csrfToken = ensureCsrfToken(req, res);
      res.json({ csrfToken });
    },
    register: async (req: Request, res: Response) => {
      const result = await customerAuthService.register(req.body);
      setSessionCookie(res, COOKIE_NAMES.customerSession, result.token, result.maxAgeMs);
      await mergeGuestIfPresent(req, res, result.customer.id);
      const csrfToken = ensureCsrfToken(req, res);
      res.status(201).json({ customer: result.customer, csrfToken });
    },
    login: async (req: Request, res: Response) => {
      const { email, password } = req.body as { email: string; password: string };
      const result = await customerAuthService.login(email, password);
      setSessionCookie(res, COOKIE_NAMES.customerSession, result.token, result.maxAgeMs);
      await mergeGuestIfPresent(req, res, result.customer.id);
      const csrfToken = ensureCsrfToken(req, res);
      res.json({ customer: result.customer, csrfToken });
    },
    logout: async (req: Request, res: Response) => {
      const token = getCookie(req, COOKIE_NAMES.customerSession);
      if (token) {
        await customerAuthService.logout(token);
      }
      clearSessionCookie(res, COOKIE_NAMES.customerSession);
      res.status(204).end();
    },
    me: async (_req: Request, res: Response) => {
      const customer = res.locals.customer as { id: string } | undefined;
      if (!customer) throw new UnauthorizedError('Customer session required.');
      const profile = await customerAuthService.getMe(customer.id);
      res.json({ customer: profile });
    },
  };
}
