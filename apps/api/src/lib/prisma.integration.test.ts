import assert from 'node:assert/strict';
import { test } from 'node:test';

// Integration check for Step 1. Runs only when TEST_DATABASE_URL points to a
// disposable PostgreSQL database. It never uses live Supabase URLs.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test(
  'PrismaPg adapter runs a read-only SELECT 1 through TEST_DATABASE_URL',
  { skip: !testDatabaseUrl ? 'TEST_DATABASE_URL is not set. No disposable test database available.' : false },
  async () => {
    // Use the same env loader, guard and factory as the API. The guard runs on
    // the loaded env (including MIGRATION_URL from the private .env) before
    // the client opens a connection.
    process.env.NODE_ENV = 'test';
    const { getPrismaClient } = await import('./prisma.js');
    const client = getPrismaClient();
    try {
      const rows = await client.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
      assert.equal(Number(rows[0]?.ok), 1);
    } finally {
      await client.$disconnect();
    }
  },
);
