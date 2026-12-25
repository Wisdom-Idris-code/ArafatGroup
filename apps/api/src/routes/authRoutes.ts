import { Router, type RequestHandler } from 'express';
import { validate } from '../middleware/validate.js';
import { customerLoginSchema, registerSchema } from '../validation/auth.js';
import { createCustomerAuthController } from '../controllers/authController.js';
import type { CustomerAuthService } from '../services/customerAuthService.js';
import type { CartService } from '../services/cartService.js';

type CustomerAuthRouterDeps = {
  customerAuthService: CustomerAuthService;
  cartService: CartService;
  requireCustomer: RequestHandler;
};

/** Customer authentication routes. Mounted under /api/v1/auth. */
export function createCustomerAuthRouter({
  customerAuthService,
  cartService,
  requireCustomer,
}: CustomerAuthRouterDeps): Router {
  const router = Router();
  const controller = createCustomerAuthController({ customerAuthService, cartService });

  router.get('/csrf', controller.csrf);
  router.post('/register', validate({ body: registerSchema }), controller.register);
  router.post('/login', validate({ body: customerLoginSchema }), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', requireCustomer, controller.me);

  return router;
}
