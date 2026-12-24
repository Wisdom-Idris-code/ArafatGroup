import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assertTestDatabaseIsSeparate,
  DatabaseConfigError,
  resolveRuntimeDatabaseUrl,
} from './database.js';

// Synthetic test values only. They match no real database or project.
const LIVE_REF = 'abcdefghijklmnopqrst';
const OTHER_REF = 'zyxwvutsrqponmlkjihg';
const LIVE_SECRET = 'live-secret-token';
const TEST_SECRET = 'test-secret-token';

const livePooler = `postgresql://postgres.${LIVE_REF}:${LIVE_SECRET}@aws-0-eu-central-2.pooler.supabase.com:5432/postgres?sslmode=require`;
const liveDirect = `postgresql://postgres:${LIVE_SECRET}@db.${LIVE_REF}.supabase.co:5432/postgres?sslmode=require`;
const otherProjectPooler = `postgresql://postgres.${OTHER_REF}:${LIVE_SECRET}@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require`;
const localTestDb = `postgresql://tester:${TEST_SECRET}@localhost:5432/arafat_test`;

function expectError(action: () => void, contains: string[] = []): string {
  try {
    action();
  } catch (error) {
    assert.ok(error instanceof DatabaseConfigError);
    const message = error.message;
    for (const text of contains) {
      assert.ok(message.includes(text), `Expected message to include "${text}": ${message}`);
    }
    for (const secret of [LIVE_REF, OTHER_REF, LIVE_SECRET, TEST_SECRET, 'tester', 'postgresql://']) {
      assert.ok(!message.includes(secret), `Message must not print values: ${message}`);
    }
    return message;
  }
  assert.fail('Expected the database guard to fail.');
}

test('test mode fails immediately when TEST_DATABASE_URL is missing', () => {
  expectError(() => assertTestDatabaseIsSeparate({ DATABASE_URL: livePooler }), ['TEST_DATABASE_URL']);
});

test('test mode does not fall back to DATABASE_URL or MIGRATION_URL', () => {
  expectError(() => resolveRuntimeDatabaseUrl('test', { DATABASE_URL: livePooler, MIGRATION_URL: liveDirect }), [
    'TEST_DATABASE_URL',
  ]);
});

test('test mode fails when TEST_DATABASE_URL matches DATABASE_URL on endpoint', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://other:${TEST_SECRET}@db.${LIVE_REF}.supabase.co:5432/postgres`,
        DATABASE_URL: liveDirect,
      }),
    ['DATABASE_URL'],
  );
});

test('endpoint comparison ignores query settings such as sslmode', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://tester:${TEST_SECRET}@localhost:5432/arafat_test?sslmode=disable`,
        DATABASE_URL: `postgresql://live:${LIVE_SECRET}@localhost:5432/arafat_test?sslmode=require`,
      }),
    ['DATABASE_URL'],
  );
});

test('endpoint comparison treats a missing port as 5432', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://tester:${TEST_SECRET}@localhost/arafat_test`,
        DATABASE_URL: `postgresql://live:${LIVE_SECRET}@localhost:5432/arafat_test`,
      }),
    ['DATABASE_URL'],
  );
});

test('test mode fails when TEST_DATABASE_URL matches MIGRATION_URL on endpoint', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://tester:${TEST_SECRET}@localhost:5432/arafat_test?sslmode=require`,
        MIGRATION_URL: `postgresql://live:${LIVE_SECRET}@localhost:5432/arafat_test?sslmode=require`,
      }),
    ['MIGRATION_URL'],
  );
});

test('test mode fails when TEST_DATABASE_URL targets the same Supabase project through another hostname', () => {
  // Pooler host compared with the direct host of the same project.
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://postgres.${LIVE_REF}:${TEST_SECRET}@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require`,
        DATABASE_URL: liveDirect,
      }),
    ['DATABASE_URL', 'same Supabase project'],
  );
});

test('test mode fails when the direct test host matches the pooler live project', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://postgres:${TEST_SECRET}@db.${LIVE_REF}.supabase.co:5432/postgres?sslmode=require`,
        MIGRATION_URL: livePooler,
      }),
    ['MIGRATION_URL', 'same Supabase project'],
  );
});

test('test mode fails when TEST_DATABASE_URL matches a live project through MIGRATION_URL with another pooler host', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://postgres.${LIVE_REF}:${TEST_SECRET}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`,
        MIGRATION_URL: livePooler,
      }),
    ['MIGRATION_URL', 'same Supabase project'],
  );
});

test('a Supabase test URL with a different project reference passes', () => {
  assert.doesNotThrow(() =>
    assertTestDatabaseIsSeparate({
      TEST_DATABASE_URL: otherProjectPooler,
      DATABASE_URL: livePooler,
      MIGRATION_URL: liveDirect,
    }),
  );
});

test('a non-Supabase disposable test database passes with live Supabase URLs configured', () => {
  assert.doesNotThrow(() =>
    assertTestDatabaseIsSeparate({
      TEST_DATABASE_URL: localTestDb,
      DATABASE_URL: livePooler,
      MIGRATION_URL: livePooler,
    }),
  );
});

test('a Supabase test URL with an unreadable project reference fails closed', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://postgres:${TEST_SECRET}@db.supabase.co:5432/postgres`,
        DATABASE_URL: livePooler,
      }),
    ['TEST_DATABASE_URL'],
  );
});

test('a live Supabase URL with an unreadable project reference fails closed', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: localTestDb,
        DATABASE_URL: `postgresql://postgres:${LIVE_SECRET}@db.supabase.co:5432/postgres`,
      }),
    ['DATABASE_URL'],
  );
});

test('a pooler username without a project reference fails closed', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: `postgresql://postgres:${TEST_SECRET}@aws-0-eu-central-2.pooler.supabase.com:5432/postgres`,
        DATABASE_URL: liveDirect,
      }),
    ['TEST_DATABASE_URL'],
  );
});

test('a Supabase test URL with no configured live project reference fails closed', () => {
  expectError(
    () =>
      assertTestDatabaseIsSeparate({
        TEST_DATABASE_URL: otherProjectPooler,
      }),
    ['TEST_DATABASE_URL'],
  );
});

test('a malformed TEST_DATABASE_URL fails closed', () => {
  expectError(() => assertTestDatabaseIsSeparate({ TEST_DATABASE_URL: 'not-a-url', DATABASE_URL: livePooler }), [
    'TEST_DATABASE_URL',
  ]);
});

test('test mode passes TEST_DATABASE_URL to the caller, not DATABASE_URL', () => {
  const testUrl = `postgresql://postgres.${OTHER_REF}:${TEST_SECRET}@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
  const selected = resolveRuntimeDatabaseUrl('test', {
    TEST_DATABASE_URL: testUrl,
    DATABASE_URL: livePooler,
    MIGRATION_URL: liveDirect,
  });
  assert.equal(selected, testUrl);
});

test('runtime mode selects DATABASE_URL only', () => {
  const selected = resolveRuntimeDatabaseUrl('development', {
    DATABASE_URL: livePooler,
    TEST_DATABASE_URL: localTestDb,
    MIGRATION_URL: liveDirect,
  });
  assert.equal(selected, livePooler);
});

test('runtime mode fails when DATABASE_URL is missing even when other URLs exist', () => {
  expectError(
    () =>
      resolveRuntimeDatabaseUrl('production', {
        TEST_DATABASE_URL: localTestDb,
        MIGRATION_URL: livePooler,
      }),
    ['DATABASE_URL'],
  );
});

test('runtime mode fails when DATABASE_URL is not a PostgreSQL URL', () => {
  expectError(() => resolveRuntimeDatabaseUrl('development', { DATABASE_URL: 'http://example.com/db' }), [
    'DATABASE_URL',
  ]);
});
