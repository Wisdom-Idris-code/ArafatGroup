import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { adminLoginSchema } from '../../validation/auth.js';
import { login } from '../../controllers/admin/authController.js';

export function createAuthRouter(): Router {
  const router = Router();
  router.post('/login', validate({ body: adminLoginSchema }), login);
  return router;
}