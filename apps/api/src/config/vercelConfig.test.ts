import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

type Rewrite = { source: string; destination: string };

const vercelPath = fileURLToPath(new URL('../../../../vercel.json', import.meta.url));

test('vercel.json proxies /api to Railway before the SPA fallback', () => {
  const config = JSON.parse(readFileSync(vercelPath, 'utf8')) as { rewrites?: Rewrite[] };
  const rewrites = config.rewrites ?? [];
  assert.ok(rewrites.length >= 2);

  const apiIndex = rewrites.findIndex((rewrite) => rewrite.source === '/api/:path*');
  assert.ok(apiIndex >= 0, 'missing /api/:path* proxy rewrite');
  assert.equal(
    rewrites[apiIndex]?.destination,
    'https://arafatapi-production.up.railway.app/api/:path*',
  );

  const fallbackIndex = rewrites.findIndex((rewrite) => rewrite.destination === '/index.html');
  assert.ok(fallbackIndex > apiIndex, 'API proxy must come before the SPA fallback');
});
