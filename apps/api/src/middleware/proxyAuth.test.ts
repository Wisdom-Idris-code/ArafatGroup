import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';

// Set env before importing modules that parse the environment.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.TEST_DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.PROXY_SHARED_SECRET = 'a-production-proxy-secret-that-is-long-enough';

const SECRET = process.env.PROXY_SHARED_SECRET as string;

const { createProxyAuth, extractClientIp, PROXY_SECRET_HEADER } = await import('./proxyAuth.js');
const { createRateLimiter } = await import('./rateLimit.js');

async function listen(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

function makeApp(): express.Express {
  const app = express();
  app.use(express.json());
  app.use(createProxyAuth());
  app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', service: 'arafat-group-api' }));
  app.get('/api/v1/products', (_req, res) => res.json({ items: [] }));
  return app;
}

test('proxy auth rejects a request with no secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 401);
  } finally {
    await close();
  }
});

test('proxy auth rejects an incorrect secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { [PROXY_SECRET_HEADER]: 'wrong-secret-value-that-is-long-enough' },
    });
    assert.equal(res.status, 401);
  } finally {
    await close();
  }
});

test('proxy auth accepts the correct secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', service: 'arafat-group-api' });
  } finally {
    await close();
  }
});

test('proxy auth rejects an empty secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { [PROXY_SECRET_HEADER]: '' },
    });
    assert.equal(res.status, 401);
  } finally {
    await close();
  }
});

test('timing-safe comparison: different-length secrets are rejected', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { [PROXY_SECRET_HEADER]: 'short' },
    });
    assert.equal(res.status, 401);
  } finally {
    await close();
  }
});

test('direct request spoofing forwarding headers is rejected without the secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: {
        'x-real-ip': '1.2.3.4',
        'x-forwarded-for': '1.2.3.4',
        'x-client-ip': '1.2.3.4',
      },
    });
    assert.equal(res.status, 401);
  } finally {
    await close();
  }
});

test('valid proxied request exposes the extracted client IP', async () => {
  const app = express();
  app.use(express.json());
  app.use(createProxyAuth());
  app.get('/api/v1/health', (req, res) => res.json({ ip: req.ip }));
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: {
        [PROXY_SECRET_HEADER]: SECRET,
        'x-real-ip': '203.0.113.9',
      },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ip: '203.0.113.9' });
  } finally {
    await close();
  }
});

test('client IP falls back to x-forwarded-for first entry', async () => {
  const app = express();
  app.use(express.json());
  app.use(createProxyAuth());
  app.get('/api/v1/health', (req, res) => res.json({ ip: req.ip }));
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: {
        [PROXY_SECRET_HEADER]: SECRET,
        'x-forwarded-for': '198.51.100.7, 10.0.0.1',
      },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ip: '198.51.100.7' });
  } finally {
    await close();
  }
});

test('invalid IP in forwarding headers keeps the socket-derived req.ip default', async () => {
  const app = express();
  app.use(express.json());
  app.use(createProxyAuth());
  app.get('/api/v1/health', (req, res) => res.json({ ip: req.ip, socketIp: req.socket.remoteAddress }));
  const { baseUrl, close } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: {
        [PROXY_SECRET_HEADER]: SECRET,
        'x-real-ip': 'not-an-ip',
      },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ip: string; socketIp: string };
    assert.equal(body.ip, body.socketIp);
  } finally {
    await close();
  }
});

test('rate limiter keys on the extracted client IP for proxied users', async () => {
  const policy = { windowMs: 60_000, max: 1, message: 'Too many requests.' };
  const app = express();
  app.use(express.json());
  app.use(createProxyAuth());
  app.use('/api/v1/products', createRateLimiter(policy));
  app.get('/api/v1/products', (_req, res) => res.status(200).json({ ok: true }));
  const { baseUrl, close } = await listen(app);
  try {
    const first = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-real-ip': '203.0.113.50' },
    });
    assert.equal(first.status, 200);
    const secondSameIp = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-real-ip': '203.0.113.50' },
    });
    assert.equal(secondSameIp.status, 429);
    const otherIp = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-real-ip': '203.0.113.51' },
    });
    assert.equal(otherIp.status, 200);
  } finally {
    await close();
  }
});

test('extractClientIp prefers x-real-ip over x-forwarded-for', () => {
  const req = {
    headers: {
      'x-real-ip': '203.0.113.1',
      'x-forwarded-for': '198.51.100.2',
    },
  } as unknown as express.Request;
  assert.equal(extractClientIp(req), '203.0.113.1');
});

test('health and public catalogue requests require the secret', async () => {
  const app = makeApp();
  const { baseUrl, close } = await listen(app);
  try {
    let res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 401);
    res = await fetch(`${baseUrl}/api/v1/products`);
    assert.equal(res.status, 401);
    res = await fetch(`${baseUrl}/api/v1/health`, { headers: { [PROXY_SECRET_HEADER]: SECRET } });
    assert.equal(res.status, 200);
    res = await fetch(`${baseUrl}/api/v1/products`, { headers: { [PROXY_SECRET_HEADER]: SECRET } });
    assert.equal(res.status, 200);
  } finally {
    await close();
  }
});

test('extractClientIp handles IPv4 and IPv6 addresses', () => {
  const ipv4 = { headers: { 'x-real-ip': '203.0.113.7' } } as unknown as express.Request;
  const ipv6 = { headers: { 'x-real-ip': '2001:db8::1' } } as unknown as express.Request;
  assert.equal(extractClientIp(ipv4), '203.0.113.7');
  assert.equal(extractClientIp(ipv6), '2001:db8::1');
});

test('extractClientIp reads array-valued headers', () => {
  const realIp = {
    headers: { 'x-real-ip': ['203.0.113.8', '203.0.113.9'] },
  } as unknown as express.Request;
  assert.equal(extractClientIp(realIp), '203.0.113.8');

  const forwarded = {
    headers: { 'x-forwarded-for': ['198.51.100.4, 10.0.0.1', '192.0.2.1'] },
  } as unknown as express.Request;
  assert.equal(extractClientIp(forwarded), '198.51.100.4');
});

test('extractClientIp uses the leftmost entry of multiple X-Forwarded-For entries', () => {
  const req = {
    headers: { 'x-forwarded-for': ' 203.0.113.10 , 198.51.100.2, 10.0.0.1' },
  } as unknown as express.Request;
  assert.equal(extractClientIp(req), '203.0.113.10');
});

test('extractClientIp returns null for invalid forwarding values', () => {
  const req = {
    headers: { 'x-real-ip': 'not-an-ip', 'x-forwarded-for': 'unknown, 10.0.0.1' },
  } as unknown as express.Request;
  assert.equal(extractClientIp(req), null);
});

test('rate limiter keys on X-Forwarded-For client IP without validation noise', async () => {
  const policy = { windowMs: 60_000, max: 1, message: 'Too many requests.' };
  const app = express();
  app.use(express.json());
  app.set('trust proxy', false);
  app.use(createProxyAuth());
  app.use('/api/v1/products', createRateLimiter(policy));
  app.get('/api/v1/products', (_req, res) => res.status(200).json({ ok: true }));
  const { baseUrl, close } = await listen(app);
  const errors: unknown[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args);
  };
  try {
    const first = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-forwarded-for': '198.51.100.7, 10.0.0.1' },
    });
    assert.equal(first.status, 200);
    const secondSameIp = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-forwarded-for': '198.51.100.7, 10.0.0.1' },
    });
    assert.equal(secondSameIp.status, 429);
    const otherIp = await fetch(`${baseUrl}/api/v1/products`, {
      headers: { [PROXY_SECRET_HEADER]: SECRET, 'x-forwarded-for': '198.51.100.8, 10.0.0.1' },
    });
    assert.equal(otherIp.status, 200);
    const loggedForwardedValidation = errors.some((args) => String(args).includes('X-Forwarded-For'));
    assert.equal(loggedForwardedValidation, false);
  } finally {
    console.error = originalError;
    await close();
  }
});