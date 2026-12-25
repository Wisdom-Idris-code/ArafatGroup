import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { csrfProtection } from './middleware/csrf.js';
import { createApiRouter } from './routes/index.js';
import {
  adminProtectedRateLimiter,
  authLoginRateLimiter,
  publicCatalogueRateLimiter,
} from './middleware/rateLimit.js';

export function createApp() {
  const app = express();

  // Trust one proxy hop in production (for example Render/Vercel) and none
  // elsewhere. Never trust arbitrary forwarded IP headers.
  app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);

  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(csrfProtection);

  app.get('/api/v1/health', (_req, res) => {
    res.json({ status: 'ok', service: 'arafat-group-api' });
  });

  // Rate limiting is active outside tests so the test suite does not share
  // limiter state. Security tests exercise the middleware directly.
  if (env.NODE_ENV !== 'test') {
    app.use('/api/v1/admin/auth/login', authLoginRateLimiter);
    app.use('/api/v1/auth/login', authLoginRateLimiter);
    app.use('/api/v1/admin', adminProtectedRateLimiter);
    app.use('/api/v1/products', publicCatalogueRateLimiter);
    app.use('/api/v1/categories', publicCatalogueRateLimiter);
    app.use('/api/v1/collections', publicCatalogueRateLimiter);
  }

  app.use('/api/v1', createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
