import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler, notFoundHandler } from '../middleware/error.js';
import { createOptionalCustomer, createRequireCustomer } from '../middleware/auth.js';
import { createCustomerAuthRouter } from './authRoutes.js';
import type { CustomerAuthService } from '../services/customerAuthService.js';
import type { CartService } from '../services/cartService.js';

type Calls = string[];

function createStubs(calls: Calls) {
  const customer = { id: 'cust-1', email: 'buyer@example.com', firstName: 'Ada', lastName: null };
  const customerAuthService = {
    register: async (input: { email: string }) => {
      calls.push(`register:${input.email}`);
      return { customer, token: 'session-token', expiresAt: new Date(Date.now() + 3600_000), maxAgeMs: 3600_000 };
    },
    login: async (email: string) => {
      calls.push(`login:${email}`);
      if (email === 'bad@example.com') {
        const { UnauthorizedError } = await import('../lib/errors.js');
        throw new UnauthorizedError('Invalid email or password.');
      }
      return { customer, token: 'session-token', expiresAt: new Date(Date.now() + 3600_000), maxAgeMs: 3600_000 };
    },
    logout: async (token: string) => {
      calls.push(`logout:${token}`);
    },
    verifySession: async (token: string) => (token === 'session-token' ? customer : null),
    getMe: async (id: string) => {
      calls.push(`me:${id}`);
      return customer;
    },
  } as unknown as CustomerAuthService;

  const cartService = {
    mergeGuestCart: async (guestToken: string, customerId: string) => {
      calls.push(`merge:${guestToken}:${customerId}`);
      return { id: null, items: [], itemCount: 0, subtotalCents: 0, currency: 'USD' };
    },
  } as unknown as CartService;

  return { customerAuthService, cartService };
}

async function withServer(calls: Calls, run: (baseUrl: string) => Promise<void>): Promise<void> {
  const { customerAuthService, cartService } = createStubs(calls);
  const verifier = { verifySession: (token: string) => customerAuthService.verifySession(token) };
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(
    '/api/v1/auth',
    createCustomerAuthRouter({
      customerAuthService,
      cartService,
      requireCustomer: createRequireCustomer(verifier),
    }),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/auth`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('GET /auth/csrf issues a CSRF cookie and token', async () => {
  await withServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/csrf`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as { csrfToken: string };
    assert.ok(body.csrfToken.length > 10);
    assert.match(response.headers.get('set-cookie') ?? '', /arafat_csrf=/);
  });
});

test('POST /auth/register creates an account, sets an httpOnly cookie and merges the guest cart', async () => {
  const calls: Calls = [];
  await withServer(calls, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'arafat_guest=guest-token' },
      body: JSON.stringify({ email: 'buyer@example.com', password: 'correct-horse-battery' }),
    });
    assert.equal(response.status, 201);
    const body = (await response.json()) as { customer: { email: string }; csrfToken: string };
    assert.equal(body.customer.email, 'buyer@example.com');
    const cookies = response.headers.getSetCookie().join(';');
    assert.match(cookies, /arafat_customer_session=session-token/);
    assert.match(cookies, /HttpOnly/i);
  });
  assert.ok(calls.includes('register:buyer@example.com'));
  assert.ok(calls.includes('merge:guest-token:cust-1'));
});

test('POST /auth/register validates input with Zod', async () => {
  await withServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: 'short' }),
    });
    assert.equal(response.status, 400);
  });
});

test('POST /auth/login returns 401 with a generic message for invalid credentials', async () => {
  await withServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad@example.com', password: 'whatever' }),
    });
    assert.equal(response.status, 401);
    const body = (await response.json()) as { error: { message: string } };
    assert.equal(body.error.message, 'Invalid email or password.');
  });
});

test('POST /auth/logout revokes the session and clears the cookie', async () => {
  const calls: Calls = [];
  await withServer(calls, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/logout`, {
      method: 'POST',
      headers: { Cookie: 'arafat_customer_session=session-token' },
    });
    assert.equal(response.status, 204);
    assert.match(response.headers.getSetCookie().join(';'), /arafat_customer_session=;/);
  });
  assert.ok(calls.includes('logout:session-token'));
});

test('GET /auth/me requires a customer session and returns the profile', async () => {
  await withServer([], async (baseUrl) => {
    const unauthorized = await fetch(`${baseUrl}/me`);
    assert.equal(unauthorized.status, 401);
    const authorized = await fetch(`${baseUrl}/me`, {
      headers: { Cookie: 'arafat_customer_session=session-token' },
    });
    assert.equal(authorized.status, 200);
    assert.deepEqual(await authorized.json(), {
      customer: { id: 'cust-1', email: 'buyer@example.com', firstName: 'Ada', lastName: null },
    });
  });
});

test('customer routes ignore an admin session cookie', async () => {
  await withServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/me`, {
      headers: { Cookie: 'arafat_admin_session=session-token' },
    });
    assert.equal(response.status, 401);
  });
});

test('optional customer middleware exports work without breaking imports', () => {
  assert.equal(typeof createOptionalCustomer, 'function');
});
