import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Request, Response } from 'express';
import { noStoreMiddleware, publicCatalogueCacheMiddleware, NO_STORE_VALUE, PUBLIC_CATALOGUE_CACHE_VALUE } from './cacheControl.js';

function makeRes() {
  const headers = new Map<string, string>();
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
    },
    removeHeader(name: string) {
      headers.delete(name.toLowerCase());
    },
    getHeader(name: string) {
      return headers.get(name.toLowerCase());
    },
    send(body: unknown) {
      return body;
    },
    end(chunk?: unknown, _encoding?: unknown, _cb?: unknown) {
      return chunk;
    },
  } as unknown as Response;
  return { res, headers };
}

test('noStoreMiddleware sets Cache-Control: no-store and Pragma: no-cache', () => {
  const { res, headers } = makeRes();
  const req = {} as Request;
  noStoreMiddleware(req, res, () => {});
  assert.equal(headers.get('cache-control'), NO_STORE_VALUE);
  assert.equal(headers.get('pragma'), 'no-cache');
});

test('publicCatalogueCacheMiddleware upgrades successful GET to public cache', () => {
  const { res, headers } = makeRes();
  const req = { method: 'GET' } as Request;
  publicCatalogueCacheMiddleware(req, res, () => {});
  (res as unknown as { statusCode: number }).statusCode = 200;
  res.send({ ok: true });
  assert.equal(headers.get('cache-control'), PUBLIC_CATALOGUE_CACHE_VALUE);
  assert.equal(headers.has('pragma'), false);
});

test('publicCatalogueCacheMiddleware keeps no-store for non-GET', () => {
  const { res, headers } = makeRes();
  const req = { method: 'POST' } as Request;
  publicCatalogueCacheMiddleware(req, res, () => {});
  (res as unknown as { statusCode: number }).statusCode = 200;
  res.send({ ok: true });
  assert.equal(headers.get('cache-control'), NO_STORE_VALUE);
  assert.equal(headers.get('pragma'), 'no-cache');
});

test('publicCatalogueCacheMiddleware keeps no-store for error responses', () => {
  const { res, headers } = makeRes();
  const req = { method: 'GET' } as Request;
  publicCatalogueCacheMiddleware(req, res, () => {});
  (res as unknown as { statusCode: number }).statusCode = 404;
  res.send({ error: { code: 'NOT_FOUND' } });
  assert.equal(headers.get('cache-control'), NO_STORE_VALUE);
  assert.equal(headers.get('pragma'), 'no-cache');
});