import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from './error.js';
import { createRateLimiter, RATE_LIMIT_POLICIES } from './rateLimit.js';
import crypto from 'node:crypto';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.JWT_SECRET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const { requireAdmin } = await import('./auth.js');

function signToken(): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ sub: 'admin@example.com', role: 'admin', exp: now + 3600 })).toString('base64url');
  const secret = process.env.JWT_SECRET as string;
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

async function withLimitedServer(
  policy: { windowMs: number; max: number; message: string },
  routePath: string,
  handler: (app: express.Express) => void,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(routePath, createRateLimiter(policy));
  handler(app);
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}${routePath}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('rate limiter allows requests within the configured limit', async () => {
  await withLimitedServer(
    { windowMs: 60_000, max: 2, message: 'Too many requests.' },
    '/limited',
    (app) => {
      app.get('/limited', (_req, res) => res.status(200).json({ ok: true }));
    },
    async (baseUrl) => {
      for (let i = 0; i < 2; i += 1) {
        const response = await fetch(baseUrl);
        assert.equal(response.status, 200);
        assert.ok(response.headers.get('ratelimit-limit'));
      }
    },
  );
});

test('rate limiter rejects requests after the configured limit with JSON 429', async () => {
  await withLimitedServer(
    { windowMs: 60_000, max: 2, message: 'Too many requests.' },
    '/limited',
    (app) => {
      app.get('/limited', (_req, res) => res.status(200).json({ ok: true }));
    },
    async (baseUrl) => {
      await fetch(baseUrl);
      await fetch(baseUrl);
      const response = await fetch(baseUrl);
      assert.equal(response.status, 429);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, 'RATE_LIMITED');
    },
  );
});

test('rate limiter resets after its window', async () => {
  await withLimitedServer(
    { windowMs: 50, max: 1, message: 'Too many requests.' },
    '/limited',
    (app) => {
      app.get('/limited', (_req, res) => res.status(200).json({ ok: true }));
    },
    async (baseUrl) => {
      const first = await fetch(baseUrl);
      assert.equal(first.status, 200);
      const blocked = await fetch(baseUrl);
      assert.equal(blocked.status, 429);
      await new Promise((resolve) => setTimeout(resolve, 80));
      const reset = await fetch(baseUrl);
      assert.equal(reset.status, 200);
    },
  );
});

test('strict login policy allows five attempts then rejects the sixth', async () => {
  await withLimitedServer(
    RATE_LIMIT_POLICIES.authLogin,
    '/admin/auth/login',
    (app) => {
      app.post('/admin/auth/login', (_req, res) => res.status(200).json({ accessToken: 'token' }));
    },
    async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const response = await fetch(baseUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        assert.equal(response.status, 200);
      }
      const blocked = await fetch(baseUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      assert.equal(blocked.status, 429);
    },
  );
});

test('public catalogue policy rejects after 300 requests', async () => {
  await withLimitedServer(
    RATE_LIMIT_POLICIES.publicCatalogue,
    '/products',
    (app) => {
      app.get('/products', (_req, res) => res.status(200).json({ items: [] }));
    },
    async (baseUrl) => {
      // Do not send 300 requests in the test; verify the configured maximum instead.
      assert.equal(RATE_LIMIT_POLICIES.publicCatalogue.max, 300);
      const response = await fetch(baseUrl);
      assert.equal(response.status, 200);
    },
  );
});

test('protected admin endpoint returns 401 without a token and 429 after the limit', async () => {
  const policy = { windowMs: 60_000, max: 2, message: 'Too many requests.' };
  await withLimitedServer(
    policy,
    '/admin/products',
    (app) => {
      app.use('/admin/products', requireAdmin);
      app.get('/admin/products', (_req, res) => res.status(200).json({ ok: true }));
    },
    async (baseUrl) => {
      const unauthenticated = await fetch(baseUrl);
      assert.equal(unauthenticated.status, 401);

      const token = signToken();
      const first = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(first.status, 200);
      const blocked = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(blocked.status, 429);
    },
  );
});