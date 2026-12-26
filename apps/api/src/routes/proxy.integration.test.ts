import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { hashToken } from '../lib/tokens.js';

// Set test mode before any module loads the environment. Integration tests
// must never connect to the development or production database.
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'proxy-admin@example.com';
process.env.ADMIN_PASSWORD = 'proxy-admin-password';

// Verifies the same-origin Vercel-style reverse proxy path: the browser calls
// /api/* on the storefront origin, and a local forward proxy sends it to the
// real API. Runs only when TEST_DATABASE_URL points to a disposable database.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) await sharedClient.$disconnect();
});

function prefix(): string {
  return `proxy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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

// Minimal equivalent of a Vercel external rewrite: method, path, query, headers
// (including Cookie and X-CSRF-Token), request body and Set-Cookie pass through.
async function startForwardProxy(
  targetBaseUrl: string,
): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const target = new URL(targetBaseUrl);
  const server = http.createServer((req, res) => {
    if (!req.url || !req.url.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found.' } }));
      return;
    }
    const upstream = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: target.host,
          'x-vercel-proxy-secret': process.env.PROXY_SHARED_SECRET ?? '',
        },
      },
      (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );
    upstream.on('error', () => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'PROXY_ERROR', message: 'Bad gateway.' } }));
    });
    req.pipe(upstream);
  });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

type CallOptions = {
  method?: string;
  jar?: CookieJar;
  csrf?: string;
  headers?: Record<string, string>;
  body?: unknown;
};

async function call(baseUrl: string, path: string, options: CallOptions = {}): Promise<Response> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  const cookie = options.jar?.header();
  if (cookie) headers.Cookie = cookie;
  if (options.csrf) headers['X-CSRF-Token'] = options.csrf;
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  });
  options.jar?.capture(response);
  return response;
}

async function fetchCsrf(baseUrl: string, jar: CookieJar): Promise<string> {
  const response = await call(baseUrl, '/api/v1/auth/csrf', { jar });
  assert.equal(response.status, 200);
  const body = (await response.json()) as { csrfToken: string };
  assert.equal(jar.get('arafat_csrf'), body.csrfToken);
  return body.csrfToken;
}

test(
  'same-origin /api proxy forwards health, CSRF, customer auth, cart, checkout and admin auth',
  { skip },
  async () => {
    const { createApp } = await import('../app.js');
    const { getPrismaClient } = await import('../lib/prisma.js');
    const client = getPrismaClient();
    sharedClient = client;

    const p = prefix();
    const email = `${p}@example.com`;
    const sku = `${p}-SKU`;
    const app = createApp();
    const api = await listen(app);
    const proxy = await startForwardProxy(api.baseUrl);

    let productId: string | undefined;
    let categoryId: string | undefined;
    let adminSessionHash: string | undefined;

    try {
      // Health check passes through the proxy.
      const health = await call(proxy.baseUrl, '/api/v1/health');
      assert.equal(health.status, 200);
      assert.deepEqual(await health.json(), { status: 'ok', service: 'arafat-group-api' });

      // Seed a published product for cart and checkout.
      const category = await client.category.create({
        data: { name: `Proxy ${p}`, slug: `${p}-cat` },
        select: { id: true },
      });
      categoryId = category.id;
      await client.skuRegistry.create({ data: { sku, ownerType: 'PRODUCT' } });
      const product = await client.product.create({
        data: {
          name: `Proxy chair ${p}`,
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

      // Guest starts with CSRF and cart cookies through the proxy origin.
      const guestJar = new CookieJar();
      const csrfResponse = await call(proxy.baseUrl, '/api/v1/auth/csrf', { jar: guestJar });
      assert.equal(csrfResponse.status, 200);
      const guestCsrf = ((await csrfResponse.json()) as { csrfToken: string }).csrfToken;
      assert.equal(guestJar.get('arafat_csrf'), guestCsrf);
      const csrfCookieRaw = cookiesFrom(csrfResponse).find((value) =>
        value.startsWith('arafat_csrf='),
      );
      assert.ok(csrfCookieRaw);
      assert.match(csrfCookieRaw, /SameSite=Lax/i);
      assert.match(csrfCookieRaw, /Path=\//i);
      assert.doesNotMatch(csrfCookieRaw, /HttpOnly/i);

      const emptyCart = await call(proxy.baseUrl, '/api/v1/cart', { jar: guestJar });
      assert.equal(emptyCart.status, 200);
      assert.ok(guestJar.get('arafat_guest'));
      const guestCookieRaw = cookiesFrom(emptyCart).find((value) =>
        value.startsWith('arafat_guest='),
      );
      assert.ok(guestCookieRaw);
      assert.match(guestCookieRaw, /HttpOnly/i);
      assert.match(guestCookieRaw, /SameSite=Lax/i);

      // Mutations without CSRF are rejected through the proxy.
      const noCsrf = await call(proxy.baseUrl, '/api/v1/cart/items', {
        method: 'POST',
        jar: guestJar,
        body: { productId, quantity: 1 },
      });
      assert.equal(noCsrf.status, 403);

      const added = await call(proxy.baseUrl, '/api/v1/cart/items', {
        method: 'POST',
        jar: guestJar,
        csrf: guestCsrf,
        body: { productId, quantity: 1 },
      });
      assert.equal(added.status, 201);
      assert.equal(((await added.json()) as { itemCount: number }).itemCount, 1);

      const persistedCart = await call(proxy.baseUrl, '/api/v1/cart', { jar: guestJar });
      assert.equal(persistedCart.status, 200);
      assert.equal(((await persistedCart.json()) as { itemCount: number }).itemCount, 1);

      // Registration through the proxy sets the session cookie and merges the guest cart.
      const registered = await call(proxy.baseUrl, '/api/v1/auth/register', {
        method: 'POST',
        jar: guestJar,
        csrf: guestCsrf,
        body: { email, password: 'correct-horse-battery' },
      });
      assert.equal(registered.status, 201);
      await registered.json();
      assert.equal(guestJar.get('arafat_guest'), null);
      const sessionToken = guestJar.get('arafat_customer_session');
      assert.ok(sessionToken);
      const registerCookies = cookiesFrom(registered);
      const sessionCookieRaw = registerCookies.find((value) =>
        value.startsWith('arafat_customer_session='),
      );
      assert.ok(sessionCookieRaw);
      assert.match(sessionCookieRaw, /HttpOnly/i);
      assert.match(sessionCookieRaw, /SameSite=Lax/i);
      assert.match(sessionCookieRaw, /Path=\//i);

      const me = await call(proxy.baseUrl, '/api/v1/auth/me', { jar: guestJar });
      assert.equal(me.status, 200);
      assert.equal(((await me.json()) as { customer: { email: string } }).customer.email, email);

      const mergedCart = await call(proxy.baseUrl, '/api/v1/cart', { jar: guestJar });
      assert.equal(mergedCart.status, 200);
      assert.equal(((await mergedCart.json()) as { itemCount: number }).itemCount, 1);

      // Checkout through the proxy: item price, order, stock and idempotency.
      const idempotencyKey = `${p}-idem`;
      const orderBody = {
        contactEmail: email,
        shippingAddress: { line1: '1 Proxy Road', city: 'Lagos', country: 'Nigeria' },
      };
      const ordered = await call(proxy.baseUrl, '/api/v1/orders', {
        method: 'POST',
        jar: guestJar,
        csrf: guestCsrf,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: orderBody,
      });
      assert.equal(ordered.status, 201);
      const order = (await ordered.json()) as {
        id: string;
        orderNumber: string;
        status: string;
        paymentStatus: string;
        currency: string;
        totalCents: number;
      };
      assert.match(order.orderNumber, /^AG-/);
      assert.equal(order.status, 'PENDING');
      assert.equal(order.paymentStatus, 'UNPAID');
      assert.equal(order.currency, 'USD');
      assert.equal(order.totalCents, 60000);

      const replay = await call(proxy.baseUrl, '/api/v1/orders', {
        method: 'POST',
        jar: guestJar,
        csrf: guestCsrf,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: orderBody,
      });
      assert.equal(replay.status, 200);
      assert.equal(((await replay.json()) as { id: string }).id, order.id);

      const stock = await client.product.findUnique({
        where: { id: productId },
        select: { inventoryQuantity: true },
      });
      assert.equal(stock?.inventoryQuantity, 4);

      // Admin authentication and a protected admin read pass through the proxy.
      const unauthenticated = await call(proxy.baseUrl, `/api/v1/admin/orders/${order.id}`);
      assert.equal(unauthenticated.status, 401);

      const adminJar = new CookieJar();
      const adminCsrf = await fetchCsrf(proxy.baseUrl, adminJar);
      const adminLogin = await call(proxy.baseUrl, '/api/v1/admin/auth/login', {
        method: 'POST',
        jar: adminJar,
        csrf: adminCsrf,
        body: { email: 'proxy-admin@example.com', password: 'proxy-admin-password' },
      });
      assert.equal(adminLogin.status, 200);
      await adminLogin.json();
      const adminToken = adminJar.get('arafat_admin_session');
      assert.ok(adminToken);
      adminSessionHash = hashToken(adminToken);

      const adminOrder = await call(proxy.baseUrl, `/api/v1/admin/orders/${order.id}`, {
        jar: adminJar,
      });
      assert.equal(adminOrder.status, 200);
      assert.equal(((await adminOrder.json()) as { id: string }).id, order.id);

      // Logout through the proxy revokes the customer session and clears the cookie.
      const logout = await call(proxy.baseUrl, '/api/v1/auth/logout', {
        method: 'POST',
        jar: guestJar,
        csrf: guestCsrf,
      });
      assert.equal(logout.status, 204);
      assert.equal(guestJar.get('arafat_customer_session'), null);
      const afterLogout = await call(proxy.baseUrl, '/api/v1/auth/me', {
        headers: { Cookie: `arafat_customer_session=${sessionToken}` },
      });
      assert.equal(afterLogout.status, 401);
    } finally {
      await proxy.close();
      await api.close();
      await client.order.deleteMany({ where: { idempotencyKey: { startsWith: p } } });
      if (adminSessionHash) {
        await client.adminSession.deleteMany({ where: { tokenHash: adminSessionHash } });
      }
      await client.customer.deleteMany({ where: { email } });
      if (productId) {
        await client.cartItem.deleteMany({ where: { productId } });
      }
      // Catalogue rows and the immutable SALE movement stay behind with the unique prefix.
      void categoryId;
    }
  },
);
