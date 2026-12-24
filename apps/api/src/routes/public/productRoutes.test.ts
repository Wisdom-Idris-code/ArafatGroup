import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from '../../middleware/error.js';
import { NotFoundError } from '../../lib/errors.js';
import type { PublicCatalogueService } from '../../services/publicCatalogueService.js';
import { createPublicProductRouter } from './productRoutes.js';

const item = {
  id: 'prod-1',
  name: 'Chair',
  slug: 'chair',
  shortDescription: null,
  type: 'SIMPLE' as const,
  priceRange: { minCents: 50000, maxCents: 50000 },
  availability: 'IN_STOCK' as const,
  isFeatured: false,
  primaryImage: null,
  category: { id: 'cat-1', name: 'Living', slug: 'living' },
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createStubService(): PublicCatalogueService {
  return {
    listProducts: async () => ({ items: [item], total: 1, page: 1, limit: 24 }),
    getProductBySlug: async (slug: string) => {
      if (slug === 'missing') throw new NotFoundError('Product not found.');
      return { ...item, description: null, images: [], variants: [], attributes: [], updatedAt: item.createdAt };
    },
    listFeatured: async () => [item],
  } as unknown as PublicCatalogueService;
}

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/products', createPublicProductRouter(createStubService()));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/products`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('GET /products returns the public product list', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    const body = (await response.json()) as { items: unknown[]; total: number };
    assert.equal(body.items.length, 1);
    assert.equal(body.total, 1);
  });
});

test('GET /products/featured returns featured products', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/featured`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as { items: unknown[] };
    assert.equal(body.items.length, 1);
  });
});

test('GET /products/:slug returns product detail', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/chair`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as { slug: string };
    assert.equal(body.slug, 'chair');
  });
});

test('GET /products/:slug returns 404 for a missing product', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);
    assert.equal(response.status, 404);
  });
});
