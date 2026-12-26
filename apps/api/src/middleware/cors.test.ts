import assert from 'node:assert/strict';
import express from 'express';
import cors from 'cors';
import { test } from 'node:test';

// Minimal app mirroring apps/api/src/app.ts CORS configuration.
function makeApp(origin: string) {
  const app = express();
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (requestOrigin && requestOrigin === origin) {
          callback(null, requestOrigin);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    }),
  );
  app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok' }));
  return app;
}

async function listen(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as { port: number };
  return { baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

test('CORS allows the configured origin with credentials', async () => {
  const app = makeApp('https://frontend.example');
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, { headers: { Origin: 'https://frontend.example' } });
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://frontend.example');
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
  } finally {
    await close();
  }
});

test('CORS does not allow an unauthorized origin', async () => {
  const app = makeApp('https://frontend.example');
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  } finally {
    await close();
  }
});

test('CORS preflight from configured origin allows credentials', async () => {
  const app = makeApp('https://frontend.example');
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://frontend.example',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://frontend.example');
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
  } finally {
    await close();
  }
});