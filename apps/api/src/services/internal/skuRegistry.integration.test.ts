import assert from 'node:assert/strict';
import { test } from 'node:test';

// Integration test for the SKU helper. Runs only when TEST_DATABASE_URL points
// to a disposable PostgreSQL database. It never uses live Supabase URLs.
// All writes run inside one transaction that is rolled back, so no SKU row
// stays in the registry.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

class RollbackTransaction extends Error {}

test(
  'allocateSku inserts a registry row through TEST_DATABASE_URL and rejects a duplicate in the same transaction',
  { skip: !testDatabaseUrl ? 'TEST_DATABASE_URL is not set. No disposable test database available.' : false },
  async () => {
    // Use the same env loader, guard and factory as the API. The guard runs on
    // the loaded env (including MIGRATION_URL from the private .env) before
    // the client opens a connection.
    process.env.NODE_ENV = 'test';
    const { getPrismaClient } = await import('../../lib/prisma.js');
    const { allocateSku } = await import('./skuRegistry.js');
    const client = getPrismaClient();
    const sku = `TEST-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    try {
      await assert.rejects(
        client.$transaction(async (tx) => {
          const row = await allocateSku(tx, sku, 'PRODUCT');
          assert.equal(row.sku, sku);
          assert.equal(row.ownerType, 'PRODUCT');

          await assert.rejects(
            allocateSku(tx, sku, 'VARIANT'),
            (error: unknown) =>
              typeof error === 'object' &&
              error !== null &&
              (error as { code?: unknown }).code === 'P2002',
          );

          throw new RollbackTransaction('Roll back the test writes.');
        }),
        (error: unknown) => error instanceof RollbackTransaction,
      );
    } finally {
      // Do not disconnect the shared client returned by getPrismaClient();
      // disconnecting it would leave the cached singleton unusable for any
      // later use in the same process. The process exits after the suite.
    }
  },
);
