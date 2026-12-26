import assert from 'node:assert/strict';
import express from 'express';
import { test } from 'node:test';
import { z } from 'zod';
import { noStoreMiddleware, publicCatalogueCacheMiddleware } from './cacheControl.js';
import { notFoundHandler, errorHandler } from './error.js';
import { validate } from './validate.js';
import { textSchema } from '../validation/common.js';

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use(noStoreMiddleware);
  app.get('/public', publicCatalogueCacheMiddleware, (_req, res) => res.json({ ok: true }));
  app.get('/public/fail', publicCatalogueCacheMiddleware, (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND' } }));
  app.post(
    '/validate',
    validate({ body: z.object({ name: textSchema }).strict() }),
    (_req, res) => res.json({ ok: true }),
  );
  app.get('/boom', (_req, _res, next) => next(new Error('boom')));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

async function listen(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as { port: number };
  return { baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

test('sensitive/health-style responses are no-store', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/missing`);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('pragma'), 'no-cache');
  } finally {
    await close();
  }
});

test('public catalogue 2xx GET is publicly cacheable', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/public`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'public, max-age=60, stale-while-revalidate=30');
    assert.equal(res.headers.get('pragma'), null);
  } finally {
    await close();
  }
});

test('public catalogue error stays no-store', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/public/fail`);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('pragma'), 'no-cache');
  } finally {
    await close();
  }
});

test('thrown error response stays no-store', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/boom`);
    assert.ok(res.status >= 500);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('pragma'), 'no-cache');
  } finally {
    await close();
  }
});

test('validation error response stays no-store', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '', extra: true }),
    });
    assert.equal(res.status, 400);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('pragma'), 'no-cache');
  } finally {
    await close();
  }
});