import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from '../lib/errors.js';
import { errorHandler, mapPrismaError, notFoundHandler } from './error.js';

type MockResponse = {
  headersSent: boolean;
  statusCode?: number;
  body?: unknown;
  status: (code: number) => MockResponse;
  json: (body: unknown) => MockResponse;
};

function createResponse(headersSent = false): MockResponse {
  const res: MockResponse = {
    headersSent,
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(body) {
      res.body = body;
      return res;
    },
  };
  return res;
}

function runHandler(err: unknown, res: MockResponse): void {
  errorHandler(err, {} as Request, res as unknown as Response, (() => {}) as NextFunction);
}

test('domain errors map to their HTTP status and a consistent body', () => {
  const cases: Array<[unknown, number, string]> = [
    [new BadRequestError('Invalid input.', [{ path: 'body.name', message: 'Required' }]), 400, 'BAD_REQUEST'],
    [new NotFoundError('Product not found.'), 404, 'NOT_FOUND'],
    [new ConflictError('SKU already exists.'), 409, 'CONFLICT'],
    [new UnprocessableError('Price is below the minimum.'), 422, 'UNPROCESSABLE'],
    [new ForbiddenError('Admin access required.'), 403, 'FORBIDDEN'],
  ];

  for (const [error, status, code] of cases) {
    const res = createResponse();
    runHandler(error, res);
    assert.equal(res.statusCode, status);
    assert.deepEqual(res.body, {
      error: {
        code,
        message: (error as Error).message,
        ...(error instanceof BadRequestError
          ? { details: [{ path: 'body.name', message: 'Required' }] }
          : {}),
      },
    });
  }
});

test('Prisma P2002 maps to 409 without constraint names', () => {
  const prismaError = {
    name: 'PrismaClientKnownRequestError',
    code: 'P2002',
    message: 'Unique constraint failed on the constraint: `Product_sku_key`',
    meta: { target: ['sku'], constraint: 'Product_sku_key' },
  };
  const res = createResponse();
  runHandler(prismaError, res);

  assert.equal(res.statusCode, 409);
  const body = res.body as { error: { code: string; message: string } };
  assert.equal(body.error.code, 'CONFLICT');
  assert.equal(body.error.message, 'A record with this value already exists.');
  assert.ok(!JSON.stringify(res.body).includes('Product_sku_key'));
});

test('Prisma P2003 maps to 409 without database details', () => {
  const prismaError = {
    name: 'PrismaClientKnownRequestError',
    code: 'P2003',
    message: 'Foreign key constraint violated on the field: `categoryId`',
    meta: { field_name: 'Product_categoryId_fkey (index)' },
  };
  const res = createResponse();
  runHandler(prismaError, res);

  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, {
    error: { code: 'CONFLICT', message: 'The request conflicts with a related record.' },
  });
  assert.ok(!JSON.stringify(res.body).includes('categoryId'));
});

test('Prisma P2025 maps to 404 without database details', () => {
  const prismaError = {
    name: 'PrismaClientKnownRequestError',
    code: 'P2025',
    message: 'An operation failed because it depends on one or more records that were required but not found.',
  };
  const res = createResponse();
  runHandler(prismaError, res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, {
    error: { code: 'NOT_FOUND', message: 'The requested record was not found.' },
  });
});

test('mapPrismaError ignores unknown codes and non-object errors', () => {
  assert.equal(mapPrismaError({ code: 'P2000' }), null);
  assert.equal(mapPrismaError({ code: 'ENOENT' }), null);
  assert.equal(mapPrismaError(new Error('plain error')), null);
  assert.equal(mapPrismaError('text'), null);
  assert.equal(mapPrismaError(null), null);
});

test('unexpected errors return a generic 500 and hide internal details', () => {
  const originalConsoleError = console.error;
  const logged: unknown[] = [];
  console.error = (...args: unknown[]) => {
    logged.push(...args);
  };

  try {
    const res = createResponse();
    const secret = 'postgresql://user:super-secret@db.example.com:5432/live';
    const error = new Error(`Connection failed for ${secret}`);
    runHandler(error, res);

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, {
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });

    const serialized = JSON.stringify(res.body);
    for (const text of [secret, 'super-secret', 'Connection failed', 'stack']) {
      assert.ok(!serialized.includes(text));
    }
    assert.equal(logged.length, 2);
  } finally {
    console.error = originalConsoleError;
  }
});

test('error handler does nothing when headers are already sent', () => {
  const res = createResponse(true);
  runHandler(new NotFoundError(), res);
  assert.equal(res.statusCode, undefined);
  assert.equal(res.body, undefined);
});

test('notFoundHandler returns the same error body shape', () => {
  const res = createResponse();
  notFoundHandler({} as Request, res as unknown as Response);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { error: { code: 'NOT_FOUND', message: 'Not found' } });
});
