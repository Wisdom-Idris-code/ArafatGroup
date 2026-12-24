import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PrismaPg } from '@prisma/adapter-pg';

// Use test mode with a synthetic URL so env.ts can load without a real database.
// These values match no real database and open no connection.
process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_URL = 'postgresql://tester@localhost:5432/arafat_unit_test';

const { createPrismaClient, createPgAdapter } = await import('./prisma.js');

test('createPgAdapter builds a PrismaPg adapter from the connection string', () => {
  const adapter = createPgAdapter('postgresql://tester@localhost:5432/arafat_unit_test');
  assert.ok(adapter instanceof PrismaPg);
});

test('createPrismaClient passes the selected connection string to the adapter factory', () => {
  const seen: string[] = [];
  // Return a real PrismaPg built from an unused local address. No connection opens.
  const factory = (connectionString: string) => {
    seen.push(connectionString);
    return new PrismaPg({ connectionString: 'postgresql://unused@127.0.0.1:1/unused' });
  };

  createPrismaClient('postgresql://tester@localhost:5432/arafat_unit_test', factory);

  assert.deepEqual(seen, ['postgresql://tester@localhost:5432/arafat_unit_test']);
});

test('createPrismaClient rejects an empty connection string', () => {
  assert.throws(() => createPrismaClient(''), /connection string is required/);
});
