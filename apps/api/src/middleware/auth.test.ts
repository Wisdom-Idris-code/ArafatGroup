import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler } from './error.js';
import {
  createOptionalCustomer,
  createRequireAdmin,
  createRequireCustomer,
  type AdminPrincipal,
  type CustomerPrincipal,
} from './auth.js';

const adminVerifier = {
  verifySession: async (token: string): Promise<AdminPrincipal | null> =>
    token === 'admin-session-token'
      ? { email: 'admin@example.com', sessionId: 'admin-session-1' }
      : null,
};

const customerVerifier = {
  verifySession: async (token: string): Promise<CustomerPrincipal | null> =>
    token === 'customer-session-token'
      ? { id: 'cust-1', email: 'customer@example.com', firstName: null, lastName: null }
      : null,
};

async function withProtectedRoute(
  middleware: express.RequestHandler,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(cookieParser());
  app.get('/protected', middleware, (_req, res) => {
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

test('admin middleware allows a valid admin session cookie', async () => {
  await withProtectedRoute(createRequireAdmin(adminVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_admin_session=admin-session-token' },
    });
    assert.equal(response.status, 200);
  });
});

test('admin middleware rejects a missing session cookie', async () => {
  await withProtectedRoute(createRequireAdmin(adminVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 401);
  });
});

test('admin middleware rejects an unknown or expired admin session', async () => {
  await withProtectedRoute(createRequireAdmin(adminVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_admin_session=expired-token' },
    });
    assert.equal(response.status, 401);
  });
});

test('admin middleware rejects a customer session cookie', async () => {
  await withProtectedRoute(createRequireAdmin(adminVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_customer_session=customer-session-token' },
    });
    assert.equal(response.status, 401);
  });
});

test('customer middleware allows a valid customer session cookie', async () => {
  await withProtectedRoute(createRequireCustomer(customerVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_customer_session=customer-session-token' },
    });
    assert.equal(response.status, 200);
  });
});

test('customer middleware rejects an admin session cookie', async () => {
  await withProtectedRoute(createRequireCustomer(customerVerifier), async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_admin_session=admin-session-token' },
    });
    assert.equal(response.status, 401);
  });
});

test('optional customer middleware treats missing or invalid cookies as guest', async () => {
  await withProtectedRoute(createOptionalCustomer(customerVerifier), async (baseUrl) => {
    const missing = await fetch(baseUrl);
    assert.equal(missing.status, 200);
    const invalid = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_customer_session=bad' },
    });
    assert.equal(invalid.status, 200);
  });
});
