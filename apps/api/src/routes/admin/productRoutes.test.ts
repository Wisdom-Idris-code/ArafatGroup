import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from '../../middleware/error.js';
import type { ProductService } from '../../services/productService.js';
import { createProductRouter } from './productRoutes.js';

function createStubService(): ProductService {
  return {
    createProduct: async () => ({ id: 'prod-1' }),
    getProductById: async (id: string) => ({ id }),
    updateProduct: async (id: string) => ({ id }),
    changeProductStatus: async (id: string, status: string) => ({ id, status }),
    setProductFeatured: async (id: string, isFeatured: boolean) => ({ id, isFeatured }),
    moveProductCategory: async (id: string, categoryId: string) => ({ id, categoryId }),
    softDeleteProduct: async (id: string) => ({ id, deletedAt: new Date() }),
  } as unknown as ProductService;
}

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin/products', createProductRouter(createStubService()));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/admin/products`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('POST /admin/products creates a product', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Chair', type: 'SIMPLE', categoryId: 'cat-1', sku: 'CHAIR-1', priceCents: 50000 }),
    });
    assert.equal(response.status, 201);
  });
});

test('GET /admin/products/:id returns a product', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/prod-1`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { id: 'prod-1' });
  });
});

test('PATCH /admin/products/:id/status changes status', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/prod-1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'PUBLISHED' }),
    });
    assert.equal(response.status, 200);
  });
});

test('DELETE /admin/products/:id soft-deletes a product', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/prod-1`, { method: 'DELETE' });
    assert.equal(response.status, 200);
  });
});
