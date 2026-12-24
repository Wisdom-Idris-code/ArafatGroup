import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { idSchema, textSchema } from '../validation/common.js';
import { BadRequestError } from '../lib/errors.js';
import { errorHandler } from './error.js';
import { validate } from './validate.js';

function runMiddleware(
  schemas: Parameters<typeof validate>[0],
  req: Record<string, unknown>,
): { nextArg: unknown; nextCalls: number; req: Record<string, unknown> } {
  const handler = validate(schemas);
  let nextArg: unknown;
  let nextCalls = 0;
  const next: NextFunction = (error?: unknown) => {
    nextCalls += 1;
    nextArg = error;
  };
  handler(req as unknown as Request, {} as Response, next);
  return { nextArg, nextCalls, req };
}

test('valid body passes and the parsed value replaces req.body', () => {
  const schema = z.object({ name: textSchema, quantity: z.coerce.number().int().positive() });
  const req: Record<string, unknown> = { body: { name: '  Widget  ', quantity: '3' } };

  const result = runMiddleware({ body: schema }, req);

  assert.equal(result.nextCalls, 1);
  assert.equal(result.nextArg, undefined);
  assert.deepEqual(req.body, { name: 'Widget', quantity: 3 });
});

test('invalid body passes a BadRequestError with field paths', () => {
  const schema = z.object({ name: textSchema, quantity: z.coerce.number().int().positive() }).strict();
  const req: Record<string, unknown> = { body: { name: '', quantity: -1, extra: true } };

  const result = runMiddleware({ body: schema }, req);

  assert.equal(result.nextCalls, 1);
  assert.ok(result.nextArg instanceof BadRequestError);

  const error = result.nextArg as BadRequestError;
  assert.equal(error.statusCode, 400);
  assert.equal(error.message, 'Validation failed.');
  assert.ok(error.details && error.details.length >= 3);

  const paths = error.details.map((detail) => detail.path);
  assert.ok(paths.includes('body.name'));
  assert.ok(paths.includes('body.quantity'));
  assert.ok(paths.includes('body'));

  for (const detail of error.details) {
    assert.equal(typeof detail.path, 'string');
    assert.equal(typeof detail.message, 'string');
    assert.ok(detail.message.length > 0);
  }
});

test('valid params, query and body are all parsed', () => {
  const req: Record<string, unknown> = {
    params: { id: '  abc123  ' },
    query: { page: '2' },
    body: { name: 'Widget' },
  };

  const result = runMiddleware(
    {
      params: z.object({ id: idSchema }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      body: z.object({ name: textSchema }),
    },
    req,
  );

  assert.equal(result.nextArg, undefined);
  assert.deepEqual(req.params, { id: 'abc123' });
  assert.deepEqual(req.query, { page: 2 });
  assert.deepEqual(req.body, { name: 'Widget' });
});

test('errors from several request components are collected together', () => {
  const req: Record<string, unknown> = {
    params: { id: '' },
    query: { page: '0' },
    body: { name: '' },
  };

  const result = runMiddleware(
    {
      params: z.object({ id: idSchema }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      body: z.object({ name: textSchema }),
    },
    req,
  );

  const error = result.nextArg as BadRequestError;
  assert.ok(error instanceof BadRequestError);
  assert.deepEqual(
    error.details?.map((detail) => detail.path).sort(),
    ['body.name', 'params.id', 'query.page'],
  );
});

test('components without a schema are left unchanged', () => {
  const req: Record<string, unknown> = {
    body: { name: ' Widget ' },
    query: { raw: '1' },
    params: { other: 'keep' },
  };
  const result = runMiddleware({ body: z.object({ name: textSchema }) }, req);

  assert.equal(result.nextArg, undefined);
  assert.deepEqual(req.body, { name: 'Widget' });
  assert.deepEqual({ ...(req.query as object) }, { raw: '1' });
  assert.deepEqual(req.params, { other: 'keep' });
});

test('HTTP flow: valid request reaches the controller with parsed query', async () => {
  const app = express();
  app.use(express.json());
  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: idSchema }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      body: z.object({ name: textSchema }).strict(),
    }),
    (req, res) => {
      res.json({ params: req.params, query: req.query, body: req.body });
    },
  );
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;

    const response = await fetch(`http://127.0.0.1:${port}/items/%20abc%20?page=2`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '  Widget  ' }),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      params: { id: 'abc' },
      query: { page: 2 },
      body: { name: 'Widget' },
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('HTTP flow: invalid request returns 400 with the validation error structure', async () => {
  const app = express();
  app.use(express.json());
  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: idSchema }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      body: z.object({ name: textSchema }).strict(),
    }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;

    const response = await fetch(`http://127.0.0.1:${port}/items/abc?page=0`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '', extra: false }),
    });

    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      error: { code: string; message: string; details: Array<{ path: string; message: string }> };
    };
    assert.equal(body.error.code, 'BAD_REQUEST');
    assert.equal(body.error.message, 'Validation failed.');
    assert.ok(Array.isArray(body.error.details));

    const paths = body.error.details.map((detail) => detail.path);
    assert.ok(paths.includes('query.page'));
    assert.ok(paths.includes('body.name'));
    assert.ok(paths.includes('body'));

    for (const detail of body.error.details) {
      assert.deepEqual(Object.keys(detail).sort(), ['message', 'path']);
      assert.equal(typeof detail.message, 'string');
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
