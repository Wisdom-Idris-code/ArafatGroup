import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

type Transform = {
  type: string;
  op: string;
  target?: { key: string };
  args?: string;
  env?: string[];
};
type Route = {
  src?: string;
  dest?: string;
  handle?: string;
  transforms?: Transform[];
};

const vercelPath = fileURLToPath(new URL('../../../../vercel.json', import.meta.url));

test('vercel.json proxies /api to Railway with a secret-injecting transform', () => {
  const config = JSON.parse(readFileSync(vercelPath, 'utf8')) as { routes?: Route[] };
  const routes = config.routes ?? [];
  assert.ok(routes.length >= 3);

  const apiRoute = routes.find((route) => route.src === '/api/(.*)');
  assert.ok(apiRoute, 'missing /api/(.*) proxy route');
  assert.equal(apiRoute?.dest, 'https://arafatapi-production.up.railway.app/api/$1');

  const transform = apiRoute?.transforms?.[0];
  assert.ok(transform, 'missing request header transform');
  assert.equal(transform?.type, 'request.headers');
  assert.equal(transform?.op, 'set');
  assert.equal(transform?.target?.key, 'x-vercel-proxy-secret');
  assert.equal(transform?.args, '$PROXY_SHARED_SECRET');
  assert.deepEqual(transform?.env, ['PROXY_SHARED_SECRET']);

  const filesystemIndex = routes.findIndex((route) => route.handle === 'filesystem');
  const apiIndex = routes.findIndex((route) => route.src === '/api/(.*)');
  const fallbackIndex = routes.findIndex((route) => route.dest === '/index.html');
  assert.ok(filesystemIndex >= 0, 'missing filesystem handle');
  assert.ok(apiIndex < fallbackIndex, 'API proxy must come before the SPA fallback');
});

test('vercel.json keeps the SPA fallback after the API proxy', () => {
  const config = JSON.parse(readFileSync(vercelPath, 'utf8')) as { routes?: Route[] };
  const routes = config.routes ?? [];
  const fallback = routes.find((route) => route.dest === '/index.html');
  assert.ok(fallback, 'missing SPA fallback');
  assert.equal(fallback?.src, '/((?!assets/|favicon\\.ico).*)');
});