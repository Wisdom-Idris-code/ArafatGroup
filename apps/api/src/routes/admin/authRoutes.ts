import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { adminLoginSchema } from '../../validation/auth.js';
import { createAdminAuthController } from '../../controllers/admin/authController.js';
import type { AdminAuthService } from '../../services/adminAuthService.js';

export function createAuthRouter(service: AdminAuthService): Router {
  const router = Router();
  const controller = createAdminAuthController(service);
  router.post('/login', validate({ body: adminLoginSchema }), controller.login);
  router.get('/me', controller.me);
  router.post('/logout', controller.logout);
  return router;
}
