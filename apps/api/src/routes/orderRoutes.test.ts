import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler, notFoundHandler } from '../middleware/error.js';
import { createOptionalCustomer } from '../middleware/auth.js';
import { createOrderRouter } from './orderRoutes.js';
import { createAdminOrderRouter } from './admin/orderRoutes.js';
import type { OrderService } from '../services/orderService.js';
import type { OrderView } from '../mappers/order.js';

const validBody = {
  contactEmail: 'buyer@example.com',
  shippingAddress: { line1: '1 Gallery Road', city: 'Lagos', country: 'Nigeria' },
};

const orderView = { id: 'order-1', orderNumber: 'AG-1', status: 'PENDING', totalCents: 60000 } as unknown as OrderView;

type Call = { method: string; owner?: unknown; args?: unknown[] };

function createStub(calls: Call[], result = { order: orderView, created: true }): OrderService {
  return {
    createOrder: async (owner: unknown, input: unknown, key: string) => {
      calls.push({ method: 'createOrder', owner, args: [input, key] });
      return result;
    },
    listAdminOrders: async (query: unknown) => {
      calls.push({ method: 'listAdminOrders', args: [query] });
      return { items: [orderView], total: 1, page: 1, limit: 20 };
    },
    getAdminOrder: async (id: string) => {
      calls.push({ method: 'getAdminOrder', args: [id] });
      return orderView;
    },
    updateOrderStatus: async (id: string, status: string, options: unknown) => {
      calls.push({ method: 'updateOrderStatus', args: [id, status, options] });
      return orderView;
    },
  } as unknown as OrderService;
}

async function withOrderServer(calls: Call[], result: any, run: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/v1/orders', createOrderRouter(createStub(calls, result)));
  app.use(notFoundHandler);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/orders`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('POST /orders requires an Idempotency-Key header', async () => {
  await withOrderServer([], { order: orderView, created: true }, async (baseUrl) => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });
    assert.equal(response.status, 400);
  });
});

test('POST /orders returns 201 for a new order and 200 for an idempotent replay', async () => {
  const calls: Call[] = [];
  await withOrderServer(calls, { order: orderView, created: true }, async (baseUrl) => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'checkout-key-123' },
      body: JSON.stringify(validBody),
    });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), orderView);
  });

  await withOrderServer([], { order: orderView, created: false }, async (baseUrl) => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'checkout-key-123' },
      body: JSON.stringify(validBody),
    });
    assert.equal(response.status, 200);
  });
  assert.equal(calls[0]?.args?.[1], 'checkout-key-123');
});

test('POST /orders rejects client-supplied totals and prices', async () => {
  await withOrderServer([], { order: orderView, created: true }, async (baseUrl) => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'checkout-key-123' },
      body: JSON.stringify({ ...validBody, totalCents: 1, subtotalCents: 1 }),
    });
    assert.equal(response.status, 400);
  });
});

test('POST /orders uses the customer id for signed-in customers and guest cookie otherwise', async () => {
  const calls: Call[] = [];
  const verifier = {
    verifySession: async () => ({ id: 'cust-1', email: 'buyer@example.com', firstName: null, lastName: null }),
  };
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(
    '/api/v1/orders',
    createOptionalCustomer(verifier),
    createOrderRouter(createStub(calls)),
  );
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}/api/v1/orders`;
    const post = (cookie: string) =>
      fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'key-12345678', Cookie: cookie },
        body: JSON.stringify(validBody),
      });
    await post('arafat_customer_session=customer-token');
    await post('arafat_guest=guest-token');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  assert.deepEqual(calls[0]?.owner, { customerId: 'cust-1' });
  assert.deepEqual(calls[1]?.owner, { guestToken: 'guest-token' });
});

test('admin order routes pass the admin identity and reject missing admin sessions', async () => {
  const calls: Call[] = [];
  const { createRequireAdmin } = await import('../middleware/auth.js');
  const requireAdmin = createRequireAdmin({
    verifySession: async (token: string) =>
      token === 'admin-token' ? { email: 'admin@example.com', sessionId: 's1' } : null,
  });
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/v1/admin/orders', requireAdmin, createAdminOrderRouter(createStub(calls)));
  app.use(notFoundHandler);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}/api/v1/admin/orders`;

    const unauthorized = await fetch(base);
    assert.equal(unauthorized.status, 401);

    const list = await fetch(base, { headers: { Cookie: 'arafat_admin_session=admin-token' } });
    assert.equal(list.status, 200);

    const detail = await fetch(`${base}/order-1`, { headers: { Cookie: 'arafat_admin_session=admin-token' } });
    assert.equal(detail.status, 200);

    const patch = await fetch(`${base}/order-1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: 'arafat_admin_session=admin-token' },
      body: JSON.stringify({ status: 'CONFIRMED', note: 'Paid by bank transfer check' }),
    });
    assert.equal(patch.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  const update = calls.find((call) => call.method === 'updateOrderStatus');
  assert.deepEqual(update?.args, ['order-1', 'CONFIRMED', { adminEmail: 'admin@example.com', note: 'Paid by bank transfer check' }]);
});
