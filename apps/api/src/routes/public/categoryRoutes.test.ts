import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from '../../middleware/error.js';
import { NotFoundError } from '../../lib/errors.js';
import type { CategoryService } from '../../services/categoryService.js';
import { createCategoryRouter } from './categoryRoutes.js';

const category = {
  id: 'cat-1',
  name: 'Living Room',
  slug: 'living-room',
  description: null,
  parentId: null,
  sortOrder: 0,
  imagePublicId: null,
};

type Calls = string[];

function createStubService(calls: Calls): CategoryService {
  return {
    listPublicCategories: async (options: { tree?: boolean } = {}) => {
      calls.push(`list:${options.tree === true}`);
      if (options.tree) {
        return [{ ...category, children: [] }];
      }
      return [category];
    },
    getPublicCategoryBySlug: async (slug: string) => {
      calls.push(`detail:${slug}`);
      if (slug === 'missing') {
        throw new NotFoundError('Category not found.');
      }
      return { ...category, attributes: [] };
    },
  } as unknown as CategoryService;
}

async function withServer(
  service: CategoryService,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/categories', createCategoryRouter(service));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/v1/categories`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('GET /categories returns the flat active category list', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [category]);
  });
  assert.deepEqual(calls, ['list:false']);
});

test('GET /categories?tree=true asks for the tree shape', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(`${baseUrl}?tree=true`);
    assert.equal(response.status, 200);

    const body = (await response.json()) as Array<{ id: string; children: unknown[] }>;
    assert.equal(body.length, 1);
    assert.equal(body[0]?.id, 'cat-1');
    assert.deepEqual(body[0]?.children, []);
  });
  assert.deepEqual(calls, ['list:true']);
});

test('GET /categories?tree=yes returns a 400 validation error', async () => {
  await withServer(createStubService([]), async (baseUrl) => {
    const response = await fetch(`${baseUrl}?tree=yes`);
    assert.equal(response.status, 400);

    const body = (await response.json()) as {
      error: { code: string; message: string; details: Array<{ path: string; message: string }> };
    };
    assert.equal(body.error.code, 'BAD_REQUEST');
    assert.equal(body.error.message, 'Validation failed.');
    assert.ok(body.error.details.some((detail) => detail.path === 'query.tree'));
  });
});

test('GET /categories/:slug returns category detail', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/living-room`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ...category, attributes: [] });
  });
  assert.deepEqual(calls, ['detail:living-room']);
});

test('GET /categories/:slug returns 404 with the error shape for a missing category', async () => {
  await withServer(createStubService([]), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: { code: 'NOT_FOUND', message: 'Category not found.' },
    });
  });
});

test('GET /categories/:slug returns 400 for an invalid slug', async () => {
  const calls: Calls = [];
  await withServer(createStubService(calls), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/Living%20Room`);
    assert.equal(response.status, 400);

    const body = (await response.json()) as {
      error: { code: string; details: Array<{ path: string }> };
    };
    assert.equal(body.error.code, 'BAD_REQUEST');
    assert.ok(body.error.details.some((detail) => detail.path === 'params.slug'));
  });
  assert.deepEqual(calls, []);
});
