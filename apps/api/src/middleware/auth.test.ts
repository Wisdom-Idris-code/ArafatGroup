import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import crypto from 'node:crypto';
import express from 'express';
import { errorHandler } from './error.js';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.JWT_SECRET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const { requireAdmin } = await import('./auth.js');

function base64Url(value: string): string {
  return Buffer.from(value).toString('base64url');
}

function sign(payload: Record<string, unknown>, alg = 'HS256'): string {
  const header = base64Url(JSON.stringify({ alg, typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const secret = process.env.JWT_SECRET as string;
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

async function withProtectedRoute(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app = express();
  app.get('/protected', requireAdmin, (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/protected`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('requireAdmin allows a valid admin token', async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = sign({ sub: 'admin@example.com', role: 'admin', exp: now + 60 });
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  });
});

test('requireAdmin rejects a missing token', async () => {
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects an invalid signature', async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = sign({ sub: 'admin@example.com', role: 'admin', exp: now + 60 }) + 'x';
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects an unsupported algorithm', async () => {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const body = base64Url(JSON.stringify({ sub: 'admin@example.com', role: 'admin', exp: now + 60 }));
  const token = `${header}.${body}.`;
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects a token without expiry', async () => {
  const token = sign({ sub: 'admin@example.com', role: 'admin' });
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects an expired token', async () => {
  const token = sign({ sub: 'admin@example.com', role: 'admin', exp: Math.floor(Date.now() / 1000) - 60 });
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects a malformed token', async () => {
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: 'Bearer not-a-token' } });
    assert.equal(response.status, 401);
  });
});

test('requireAdmin rejects a non-admin role with 403', async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = sign({ sub: 'user@example.com', role: 'user', exp: now + 60 });
  await withProtectedRoute(async (baseUrl) => {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 403);
  });
});
