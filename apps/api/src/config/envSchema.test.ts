import assert from 'node:assert/strict';
import { test } from 'node:test';
import { envSchema } from './envSchema.js';

const productionBase = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  JWT_SECRET: 'a-production-secret-that-is-at-least-32-characters',
  ADMIN_EMAIL: 'admin@example.com',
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
