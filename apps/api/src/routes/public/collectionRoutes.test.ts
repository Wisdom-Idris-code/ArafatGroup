import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from '../../middleware/error.js';
import { NotFoundError } from '../../lib/errors.js';
import type { CollectionService } from '../../services/collectionService.js';
import { createCollectionRouter } from './collectionRoutes.js';

const collection = {
  id: 'col-1',
  name: 'Featured Pieces',
  slug: 'featured-pieces',
  description: null,
  sortOrder: 0,
  imagePublicId: null,
};

type Calls = string[];

function createStubService(calls: Calls): CollectionService {
  return {
    listPublicCollections: async () => {
      calls.push('list');
      return [collection];
    },
    getPublicCollectionBySlug: async (slug: string) => {
      calls.push(`detail:${slug}`);
      if (slug === 'missing') {
        throw new NotFoundError('Collection not found.');
      }
      return collection;
    },
  } as unknown as CollectionService;
}

async function withServer(
  service: CollectionService,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/collections', createCollectionRouter(service));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/collections`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('GET /collections returns the active collection list', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [collection]);
  });
  assert.deepEqual(calls, ['list']);
});

test('GET /collections/:slug returns collection detail', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/featured-pieces`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), collection);
  });
  assert.deepEqual(calls, ['detail:featured-pieces']);
});

test('GET /collections/:slug returns 404 with the error shape for a missing collection', async () => {
  await withServer(createStubService([]), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: { code: 'NOT_FOUND', message: 'Collection not found.' },
    });
  });
});

test('GET /collections/:slug returns 400 for an invalid slug', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/Featured%20Pieces`);
    assert.equal(response.status, 400);

    const body = (await response.json()) as {
      error: { code: string; details: Array<{ path: string }> };
    };
    assert.equal(body.error.code, 'BAD_REQUEST');
    assert.ok(body.error.details.some((detail) => detail.path === 'params.slug'));
  });
  assert.deepEqual(calls, []);
});
