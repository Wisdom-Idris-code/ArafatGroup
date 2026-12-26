import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { csrfProtection } from './middleware/csrf.js';
import { createProxyAuth } from './middleware/proxyAuth.js';
import {
  noStoreMiddleware,
  publicCatalogueCacheMiddleware,
} from './middleware/cacheControl.js';
import { createApiRouter } from './routes/index.js';
import {
  adminProtectedRateLimiter,
  authLoginRateLimiter,
  publicCatalogueRateLimiter,
} from './middleware/rateLimit.js';

export function createApp() {
  const app = express();

  // Do not trust any proxy hop by default. Client IP is established only after
  // successful Vercel proxy-secret verification (see createProxyAuth), which
  // extracts the IP from Vercel's documented forwarding headers. Direct
  // requests without the secret cannot influence req.ip or rate-limit identity.
  app.set('trust proxy', false);

  app.use(helmet());
  app.use(
    cors({
      // Validate the request origin against the configured production origin.
      // A function (rather than a fixed string) ensures unauthorized origins do
      // not receive an Access-Control-Allow-Origin header.
      origin: (requestOrigin, callback) => {
        if (requestOrigin && requestOrigin === env.WEB_ORIGIN) {
          callback(null, requestOrigin);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  // Verify the Vercel-injected shared secret on every API request before any
  // rate limiting or route handling. Applies to health and public catalogue too.
  app.use(createProxyAuth());
  // Default: no response is cacheable. Sensitive and personalized data must
  // never be stored by browsers or intermediary caches.
  app.use(noStoreMiddleware);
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

  // Public, non-personalized catalogue reads may use a short public cache.
  // Applied only to these paths; everything else keeps no-store.
  app.use('/api/v1/products', publicCatalogueCacheMiddleware);
  app.use('/api/v1/categories', publicCatalogueCacheMiddleware);
  app.use('/api/v1/collections', publicCatalogueCacheMiddleware);

  app.use('/api/v1', createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
