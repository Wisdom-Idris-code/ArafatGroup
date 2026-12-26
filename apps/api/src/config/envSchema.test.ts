import assert from 'node:assert/strict';
import { test } from 'node:test';
import { envSchema } from './envSchema.js';

const productionBase = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  JWT_SECRET: 'a-production-secret-that-is-at-least-32-characters',
  ADMIN_EMAIL: 'admin@example.com',
  WEB_ORIGIN: 'https://frontend.example',
  PROXY_SHARED_SECRET: 'a-production-proxy-secret-that-is-long-enough',
};

test('production accepts ADMIN_PASSWORD without a hash', () => {
  const result = envSchema.safeParse({ ...productionBase, ADMIN_PASSWORD: 'strong-password' });
  assert.equal(result.success, true);
});

test('production accepts ADMIN_PASSWORD_HASH without ADMIN_PASSWORD', () => {
  const result = envSchema.safeParse({
    ...productionBase,
    ADMIN_PASSWORD_HASH: '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5Yq6m8G6rYl1YqLQ2YhU2YhU2YhU2Yh',
  });
  assert.equal(result.success, true);
});

test('production rejects missing ADMIN_PASSWORD and ADMIN_PASSWORD_HASH', () => {
  const result = envSchema.safeParse(productionBase);
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'ADMIN_PASSWORD'));
  }
});

test('production rejects missing WEB_ORIGIN (development default)', () => {
  const { WEB_ORIGIN: _ignored, ...withoutOrigin } = productionBase;
  const result = envSchema.safeParse(withoutOrigin);
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'WEB_ORIGIN'));
  }
});

test('production rejects localhost WEB_ORIGIN', () => {
  const result = envSchema.safeParse({ ...productionBase, WEB_ORIGIN: 'http://127.0.0.1:5173' });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'WEB_ORIGIN'));
  }
});

test('production rejects wildcard WEB_ORIGIN', () => {
  const result = envSchema.safeParse({ ...productionBase, WEB_ORIGIN: '*' });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'WEB_ORIGIN'));
  }
});

test('development keeps the default WEB_ORIGIN', () => {
  const result = envSchema.safeParse({
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
    PROXY_SHARED_SECRET: 'a-development-proxy-secret-that-is-long-enough',
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.WEB_ORIGIN, 'http://127.0.0.1:5173');
  }
});

test('production rejects missing PROXY_SHARED_SECRET', () => {
  const { PROXY_SHARED_SECRET: _ignored, ...withoutSecret } = productionBase;
  const result = envSchema.safeParse({ ...withoutSecret, ADMIN_PASSWORD: 'strong-password' });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'PROXY_SHARED_SECRET'));
  }
});

test('NODE_ENV unset (defaults to development) rejects missing PROXY_SHARED_SECRET', () => {
  const result = envSchema.safeParse({
    DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'PROXY_SHARED_SECRET'));
  }
});

test('development rejects missing PROXY_SHARED_SECRET', () => {
  const result = envSchema.safeParse({
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'PROXY_SHARED_SECRET'));
  }
});

test('test mode does not require PROXY_SHARED_SECRET', () => {
  const result = envSchema.safeParse({
    NODE_ENV: 'test',
    TEST_DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/test_db',
  });
  assert.equal(result.success, true);
});

const productionOriginCases: Array<{ name: string; origin: string; accepted: boolean }> = [
  { name: 'valid HTTPS origin', origin: 'https://frontend.example', accepted: true },
  { name: 'valid HTTPS origin with port', origin: 'https://frontend.example:8443', accepted: true },
  { name: 'HTTP origin', origin: 'http://frontend.example', accepted: false },
  { name: 'localhost', origin: 'https://localhost', accepted: false },
  { name: '127.0.0.1', origin: 'https://127.0.0.1', accepted: false },
  { name: '127.x loopback', origin: 'https://127.1.2.3', accepted: false },
  { name: 'IPv6 loopback', origin: 'https://[::1]', accepted: false },
  { name: 'unspecified 0.0.0.0', origin: 'https://0.0.0.0', accepted: false },
  { name: 'unspecified ::', origin: 'https://[::]', accepted: false },
  { name: 'wildcard in host', origin: 'https://*.example.com', accepted: false },
  { name: 'malformed URL', origin: 'not-a-url', accepted: false },
  { name: 'origin with path', origin: 'https://frontend.example/path', accepted: false },
  { name: 'origin with query', origin: 'https://frontend.example?x=1', accepted: false },
  { name: 'origin with fragment', origin: 'https://frontend.example#frag', accepted: false },
];

for (const { name, origin, accepted } of productionOriginCases) {
  test(`production WEB_ORIGIN: ${name}`, () => {
    const result = envSchema.safeParse({ ...productionBase, WEB_ORIGIN: origin, ADMIN_PASSWORD: 'strong-password' });
    assert.equal(result.success, accepted);
    if (!accepted && !result.success) {
      assert.ok(result.error.issues.some((issue) => issue.path[0] === 'WEB_ORIGIN'));
    }
  });
}
