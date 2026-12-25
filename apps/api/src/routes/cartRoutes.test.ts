import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler, notFoundHandler } from '../middleware/error.js';
import { createOptionalCustomer } from '../middleware/auth.js';
import { createCartRouter } from './cartRoutes.js';
import type { CartService, CartView } from '../services/cartService.js';

type Call = { method: string; owner: unknown; args: unknown[] };

const EMPTY: CartView = { id: null, items: [], itemCount: 0, subtotalCents: 0, currency: 'USD' };

function createStub(calls: Call[]): CartService {
  const record = (method: string) => async (owner: unknown, ...args: unknown[]) => {
    calls.push({ method, owner, args });
    return EMPTY;
  };
  return {
    getCart: record('getCart'),
    addItem: record('addItem'),
    updateItem: record('updateItem'),
    removeItem: record('removeItem'),
    clearCart: record('clearCart'),
  } as unknown as CartService;
}

async function withServer(
  calls: Call[],
  customerEmail: string | null,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const verifier = {
    verifySession: async (token: string) =>
      customerEmail && token === 'customer-token'
        ? { id: 'cust-1', email: customerEmail, firstName: null, lastName: null }
        : null,
  };
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(
    '/api/v1/cart',
    createOptionalCustomer(verifier),
    createCartRouter(createStub(calls)),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/cart`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('GET /cart creates a guest cookie and returns the guest cart', async () => {
  const calls: Call[] = [];
  await withServer(calls, null, async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    assert.match(response.headers.getSetCookie().join(';'), /arafat_guest=/);
    assert.match(response.headers.getSetCookie().join(';'), /HttpOnly/i);
  });
  assert.equal(calls[0]?.method, 'getCart');
  assert.ok((calls[0]?.owner as { guestToken?: string }).guestToken);
});

test('cart requests from a signed-in customer use the customer id and ignore the guest cookie', async () => {
  const calls: Call[] = [];
  await withServer(calls, 'buyer@example.com', async (baseUrl) => {
    const response = await fetch(baseUrl, {
      headers: { Cookie: 'arafat_customer_session=customer-token; arafat_guest=old-guest' },
    });
    assert.equal(response.status, 200);
  });
  assert.deepEqual(calls[0]?.owner, { customerId: 'cust-1' });
});

test('POST /cart/items passes validated input and rejects client-supplied prices', async () => {
  const calls: Call[] = [];
  await withServer(calls, null, async (baseUrl) => {
    const ok = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-1', variantId: null, quantity: 2 }),
    });
    assert.equal(ok.status, 201);

    const withPrice = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-1', quantity: 1, unitPriceCents: 1 }),
    });
    assert.equal(withPrice.status, 400);

    const badQuantity = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-1', quantity: 0 }),
    });
    assert.equal(badQuantity.status, 400);
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]?.args[0], { productId: 'prod-1', variantId: null, quantity: 2 });
});

test('PATCH and DELETE cart items validate params and call the service', async () => {
  const calls: Call[] = [];
  await withServer(calls, null, async (baseUrl) => {
    const patch = await fetch(`${baseUrl}/items/item-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity: 3 }),
    });
    assert.equal(patch.status, 200);
    const invalid = await fetch(`${baseUrl}/items/item-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity: 101 }),
    });
    assert.equal(invalid.status, 400);
    const remove = await fetch(`${baseUrl}/items/item-1`, { method: 'DELETE' });
    assert.equal(remove.status, 200);
    const clear = await fetch(baseUrl, { method: 'DELETE' });
    assert.equal(clear.status, 200);
  });
  assert.deepEqual(calls.map((call) => call.method), ['updateItem', 'removeItem', 'clearCart']);
  assert.deepEqual(calls[0]?.args, ['item-1', 3]);
});
