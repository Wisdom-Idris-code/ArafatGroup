import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import { csrfProtection } from './csrf.js';
import { errorHandler } from './error.js';

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(csrfProtection);
  app.get('/ok', (_req, res) => res.json({ ok: true }));
  app.post('/submit', (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('CSRF middleware allows safe GET requests without a token', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ok`);
    assert.equal(response.status, 200);
  });
});

test('CSRF middleware rejects POST without matching cookie and header', async () => {
  await withServer(async (baseUrl) => {
    const missing = await fetch(`${baseUrl}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(missing.status, 403);
    const mismatch = await fetch(`${baseUrl}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'arafat_csrf=one', 'X-CSRF-Token': 'two' },
      body: '{}',
    });
    assert.equal(mismatch.status, 403);
  });
});

test('CSRF middleware accepts POST with matching cookie and header', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'arafat_csrf=token-123', 'X-CSRF-Token': 'token-123' },
      body: '{}',
    });
    assert.equal(response.status, 200);
  });
});
