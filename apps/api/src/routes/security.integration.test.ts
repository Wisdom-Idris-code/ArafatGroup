import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { hashToken } from '../lib/tokens.js';

// Set test mode before any module loads the environment. Integration tests
// must never connect to the development or production database.
process.env.NODE_ENV = 'test';

// HTTP-level security verification against the real app and a disposable
// PostgreSQL database. Runs only when TEST_DATABASE_URL is set.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) await sharedClient.$disconnect();
});

function prefix(): string {
  return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

class CookieJar {
  private readonly values = new Map<string, string>();

  capture(response: Response): void {
    for (const raw of response.headers.getSetCookie()) {
      const pair = raw.split(';')[0] ?? '';
      const index = pair.indexOf('=');
      if (index <= 0) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (value === '' || /1970|Max-Age=0/i.test(raw)) {
        this.values.delete(name);
      } else {
        this.values.set(name, value);
      }
    }
  }

  get(name: string): string | null {
    return this.values.get(name) ?? null;
  }

  header(): string {
    return [...this.values.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
  }
}

function cookiesFrom(response: Response): string[] {
  return response.headers.getSetCookie();
}

async function listen(app: Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

// Mirrors the Vercel proxy transform by attaching the shared secret header.
async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('x-vercel-proxy-secret', process.env.PROXY_SHARED_SECRET ?? '');
  return fetch(input, { ...init, headers });
}

async function fetchCsrf(baseUrl: string, jar: CookieJar): Promise<string> {
  const response = await apiFetch(`${baseUrl}/api/v1/auth/csrf`, {
    headers: jar.header() ? { Cookie: jar.header() } : {},
  });
  assert.equal(response.status, 200);
  jar.capture(response);
  const body = (await response.json()) as { csrfToken: string };
  assert.ok(body.csrfToken.length > 20);
  assert.equal(jar.get('arafat_csrf'), body.csrfToken);
  return body.csrfToken;
}

test(
  'HTTP app enforces exact-origin CORS, CSRF, httpOnly cookies, guest cart cookies and session separation',
  { skip },
  async () => {
    process.env.NODE_ENV = 'test';
    const { createApp } = await import('../app.js');
    const { env } = await import('../config/env.js');
    const { getPrismaClient } = await import('../lib/prisma.js');
    const client = getPrismaClient();
    sharedClient = client;

    const p = prefix();
    const email = `${p}@example.com`;
    const app = createApp();
    const { baseUrl, close } = await listen(app);

    let productId: string | undefined;
    let categoryId: string | undefined;
    let otherGuestToken: string | null = null;

    try {
      // Health check.
      const health = await apiFetch(`${baseUrl}/api/v1/health`);
      assert.equal(health.status, 200);

      // Exact-origin CORS with credentials.
      const allowedOrigin = env.WEB_ORIGIN;
      assert.ok(allowedOrigin.length > 0);
      const allowed = await apiFetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: allowedOrigin },
      });
      assert.equal(allowed.headers.get('access-control-allow-origin'), allowedOrigin);
      assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
      assert.match(allowed.headers.get('vary') ?? '', /Origin/i);

      const disallowed = await apiFetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: 'https://evil.example' },
      });
      // The cors package always sends the configured origin, never the caller's
      // origin or a wildcard. Browsers block a response whose allowed origin
      // does not match the page origin.
      assert.notEqual(disallowed.headers.get('access-control-allow-origin'), 'https://evil.example');
      assert.notEqual(disallowed.headers.get('access-control-allow-origin'), '*');
      assert.equal(disallowed.headers.get('access-control-allow-origin'), allowedOrigin);

      const preflight = await apiFetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'OPTIONS',
        headers: {
          Origin: allowedOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type,x-csrf-token',
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
      assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /x-csrf-token/i);

      const evilPreflight = await apiFetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type,x-csrf-token',
        },
      });
      assert.notEqual(
        evilPreflight.headers.get('access-control-allow-origin'),
        'https://evil.example',
      );
      assert.notEqual(evilPreflight.headers.get('access-control-allow-origin'), '*');
      assert.equal(evilPreflight.headers.get('access-control-allow-origin'), allowedOrigin);

      // CSRF issuance and validation.
      const customerJar = new CookieJar();
      const csrfToken = await fetchCsrf(baseUrl, customerJar);
      const csrfResponse = await apiFetch(`${baseUrl}/api/v1/auth/csrf`);
      const csrfCookieRaw = cookiesFrom(csrfResponse).find((value) => value.startsWith('arafat_csrf='));
      assert.ok(csrfCookieRaw);
      assert.match(csrfCookieRaw, /SameSite=Lax/i);
      assert.match(csrfCookieRaw, /Path=\//i);
      assert.doesNotMatch(csrfCookieRaw, /HttpOnly/i);
      assert.doesNotMatch(csrfCookieRaw, /Secure/i);
      const csrfResponseBody = (await csrfResponse.json()) as { csrfToken: string };
      assert.equal(csrfResponseBody.csrfToken, csrfCookieRaw.split(';')[0]!.slice('arafat_csrf='.length));

      const registerBody = JSON.stringify({ email, password: 'correct-horse-battery' });
      const noCsrf = await apiFetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: customerJar.header() },
        body: registerBody,
      });
      assert.equal(noCsrf.status, 403);
      const wrongCsrf = await apiFetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: customerJar.header(),
          'X-CSRF-Token': 'wrong-token',
        },
        body: registerBody,
      });
      assert.equal(wrongCsrf.status, 403);

      const registered = await apiFetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: customerJar.header(),
          'X-CSRF-Token': csrfToken,
        },
        body: registerBody,
      });
      assert.equal(registered.status, 201);
      customerJar.capture(registered);
      const registeredBody = (await registered.json()) as Record<string, unknown> & {
        customer: { email: string };
      };
      assert.equal(registeredBody.customer.email, email);
      assert.equal('accessToken' in registeredBody, false);
      assert.equal('token' in registeredBody, false);
      const sessionCookieRaw = cookiesFrom(registered).find((value) =>
        value.startsWith('arafat_customer_session='),
      );
      assert.ok(sessionCookieRaw);
      assert.match(sessionCookieRaw, /HttpOnly/i);
      assert.match(sessionCookieRaw, /SameSite=Lax/i);
      assert.match(sessionCookieRaw, /Path=\//i);
      assert.doesNotMatch(sessionCookieRaw, /Secure/i);
      assert.ok(customerJar.get('arafat_customer_session'));

      const me = await apiFetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: customerJar.header() },
      });
      assert.equal(me.status, 200);
      assert.equal(((await me.json()) as { customer: { email: string } }).customer.email, email);

      // Sessions are separated: a customer session cannot use admin routes and
      // an admin cookie cannot use customer-only routes.
      const adminOrders = await apiFetch(`${baseUrl}/api/v1/admin/orders`, {
        headers: { Cookie: customerJar.header() },
      });
      assert.equal(adminOrders.status, 401);
      const adminCookieOnly = await apiFetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: 'arafat_admin_session=not-a-customer-session' },
      });
      assert.equal(adminCookieOnly.status, 401);

      // Seed a catalogue product for cart HTTP checks.
      const category = await client.category.create({
        data: { name: `Sec ${p}`, slug: `${p}-cat` },
        select: { id: true },
      });
      categoryId = category.id;
      const sku = `${p}-SKU`;
      await client.skuRegistry.create({ data: { sku, ownerType: 'PRODUCT' } });
      const product = await client.product.create({
        data: {
          name: `Sec chair ${p}`,
          slug: `${p}-chair`,
          type: 'SIMPLE',
          sku,
          skuOwnerType: 'PRODUCT',
          priceCents: 60000,
          inventoryQuantity: 5,
          reservedQuantity: 0,
          lowStockThreshold: 0,
          status: 'PUBLISHED',
          categoryId: category.id,
        },
        select: { id: true },
      });
      productId = product.id;

      // Guest cart uses an httpOnly guest cookie and persists across requests.
      const guestJar = new CookieJar();
      const guestCsrf = await fetchCsrf(baseUrl, guestJar);
      const emptyCart = await apiFetch(`${baseUrl}/api/v1/cart`, {
        headers: { Cookie: guestJar.header() },
      });
      assert.equal(emptyCart.status, 200);
      guestJar.capture(emptyCart);
      const guestCookieRaw = cookiesFrom(emptyCart).find((value) => value.startsWith('arafat_guest='));
      assert.ok(guestCookieRaw);
      assert.match(guestCookieRaw, /HttpOnly/i);
      assert.match(guestCookieRaw, /SameSite=Lax/i);

      const added = await apiFetch(`${baseUrl}/api/v1/cart/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestJar.header(),
          'X-CSRF-Token': guestCsrf,
        },
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      assert.equal(added.status, 201);
      const addedCart = (await added.json()) as { itemCount: number; items: Array<{ id: string }> };
      assert.equal(addedCart.itemCount, 1);
      const itemId = addedCart.items[0]!.id;

      const persisted = await apiFetch(`${baseUrl}/api/v1/cart`, {
        headers: { Cookie: guestJar.header() },
      });
      assert.equal(((await persisted.json()) as { itemCount: number }).itemCount, 1);

      // Another guest cannot mutate this guest's cart line.
      const otherJar = new CookieJar();
      const otherCsrf = await fetchCsrf(baseUrl, otherJar);
      const otherCart = await apiFetch(`${baseUrl}/api/v1/cart`, {
        headers: { Cookie: otherJar.header() },
      });
      otherJar.capture(otherCart);
      assert.ok(otherJar.get('arafat_guest'));
      const foreignPatch = await apiFetch(`${baseUrl}/api/v1/cart/items/${itemId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: otherJar.header(),
          'X-CSRF-Token': otherCsrf,
        },
        body: JSON.stringify({ quantity: 2 }),
      });
      assert.equal(foreignPatch.status, 404);
      otherGuestToken = otherJar.get('arafat_guest');

      // Login with the guest cookie merges the guest cart into the customer account.
      const login = await apiFetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestJar.header(),
          'X-CSRF-Token': guestCsrf,
        },
        body: JSON.stringify({ email, password: 'correct-horse-battery' }),
      });
      assert.equal(login.status, 200);
      guestJar.capture(login);
      assert.equal(guestJar.get('arafat_guest'), null);
      const mergedCart = await apiFetch(`${baseUrl}/api/v1/cart`, {
        headers: { Cookie: guestJar.header() },
      });
      assert.equal(((await mergedCart.json()) as { itemCount: number }).itemCount, 1);

      // Logout revokes the server session and clears the cookie.
      const activeToken = guestJar.get('arafat_customer_session');
      assert.ok(activeToken);
      const logout = await apiFetch(`${baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Cookie: guestJar.header(), 'X-CSRF-Token': guestCsrf },
      });
      assert.equal(logout.status, 204);
      guestJar.capture(logout);
      assert.equal(guestJar.get('arafat_customer_session'), null);
      const meAfterLogout = await apiFetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: `arafat_customer_session=${activeToken}` },
      });
      assert.equal(meAfterLogout.status, 401);

    } finally {
      await close();
      if (otherGuestToken) {
        await client.cart.deleteMany({
          where: { guestTokenHash: hashToken(otherGuestToken) },
        });
      }
      await client.customer.deleteMany({ where: { email } });
      if (productId) await client.product.deleteMany({ where: { id: productId } });
      if (categoryId) await client.category.deleteMany({ where: { id: categoryId } });
    }
  },
);

test(
  'admin HTTP login creates an httpOnly session cookie, requires CSRF and logout revokes the session',
  { skip },
  async () => {
    const { default: express } = await import('express');
    const { default: cookieParser } = await import('cookie-parser');
    const { csrfProtection } = await import('../middleware/csrf.js');
    const { createRequireAdmin } = await import('../middleware/auth.js');
    const { errorHandler } = await import('../middleware/error.js');
    const { createAuthRouter } = await import('./admin/authRoutes.js');
    const { getPrismaClient } = await import('../lib/prisma.js');
    const { AdminAuthService } = await import('../services/adminAuthService.js');
    const client = getPrismaClient();
    sharedClient = client;
    const adminService = new AdminAuthService(client, {
      email: 'admin-http@example.com',
      password: 'strong-admin-password',
      sessionTtlHours: 1,
    });

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use(csrfProtection);
    app.use('/api/v1/admin/auth', createAuthRouter(adminService));
    app.use('/api/v1/admin', createRequireAdmin(adminService));
    app.get('/api/v1/admin/whoami', (_req, res) => {
      res.json({ admin: res.locals.admin });
    });
    app.use(errorHandler);
    const { baseUrl, close } = await listen(app);

    const csrfToken = 'admin-csrf-token';
    const csrfCookie = `arafat_csrf=${csrfToken}`;
    let sessionHash: string | undefined;

    try {
      const noCsrf = await apiFetch(`${baseUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: csrfCookie },
        body: JSON.stringify({ email: 'admin-http@example.com', password: 'strong-admin-password' }),
      });
      assert.equal(noCsrf.status, 403);

      const login = await apiFetch(`${baseUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: csrfCookie,
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ email: 'admin-http@example.com', password: 'strong-admin-password' }),
      });
      assert.equal(login.status, 200);
      const body = (await login.json()) as Record<string, unknown> & {
        admin: { email: string };
        csrfToken: string;
      };
      assert.equal(body.admin.email, 'admin-http@example.com');
      assert.equal('accessToken' in body, false);
      assert.ok(body.csrfToken);
      const sessionCookie = cookiesFrom(login).find((value) =>
        value.startsWith('arafat_admin_session='),
      );
      assert.ok(sessionCookie);
      assert.match(sessionCookie, /HttpOnly/i);
      assert.match(sessionCookie, /SameSite=Lax/i);
      const token = sessionCookie.split(';')[0]!.slice('arafat_admin_session='.length);
      sessionHash = hashToken(token);
      const row = await client.adminSession.findUnique({ where: { tokenHash: sessionHash } });
      assert.ok(row);
      assert.equal(row.revokedAt, null);

      const whoami = await apiFetch(`${baseUrl}/api/v1/admin/whoami`, {
        headers: { Cookie: `arafat_admin_session=${token}` },
      });
      assert.equal(whoami.status, 200);
      assert.equal(
        ((await whoami.json()) as { admin: { email: string } }).admin.email,
        'admin-http@example.com',
      );

      // A customer cookie cannot access admin routes.
      const withCustomerCookie = await apiFetch(`${baseUrl}/api/v1/admin/whoami`, {
        headers: { Cookie: 'arafat_customer_session=not-admin' },
      });
      assert.equal(withCustomerCookie.status, 401);

      const logoutNoCsrf = await apiFetch(`${baseUrl}/api/v1/admin/auth/logout`, {
        method: 'POST',
        headers: { Cookie: `arafat_admin_session=${token}; ${csrfCookie}` },
      });
      assert.equal(logoutNoCsrf.status, 403);

      const logout = await apiFetch(`${baseUrl}/api/v1/admin/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: `arafat_admin_session=${token}; ${csrfCookie}`,
          'X-CSRF-Token': csrfToken,
        },
      });
      assert.equal(logout.status, 204);
      assert.ok(
        cookiesFrom(logout).some(
          (value) => value.startsWith('arafat_admin_session=;') || /arafat_admin_session=.*1970/i.test(value),
        ),
      );
      const afterLogout = await apiFetch(`${baseUrl}/api/v1/admin/whoami`, {
        headers: { Cookie: `arafat_admin_session=${token}` },
      });
      assert.equal(afterLogout.status, 401);
    } finally {
      await close();
      if (sessionHash) {
        await client.adminSession.deleteMany({ where: { tokenHash: sessionHash } });
      }
    }
  },
);
