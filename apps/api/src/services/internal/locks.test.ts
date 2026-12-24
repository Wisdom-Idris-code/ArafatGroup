import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '../../../generated/prisma/client.js';
import { CATEGORY_HIERARCHY_LOCK_KEY, acquireCategoryHierarchyLock } from './locks.js';

test('CATEGORY_HIERARCHY_LOCK_KEY is the approved constant', () => {
  assert.equal(CATEGORY_HIERARCHY_LOCK_KEY, 740500001);
});

test('acquireCategoryHierarchyLock takes one transaction advisory lock with the constant key', async () => {
  const calls: Array<{ sql: string; values: unknown[] }> = [];
  const tx = {
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      calls.push({ sql: strings.join('?'), values });
      return [{ pg_advisory_xact_lock: null }];
    },
  } as unknown as Prisma.TransactionClient;

  await acquireCategoryHierarchyLock(tx);

  assert.equal(calls.length, 1);
  assert.match(calls[0]?.sql ?? '', /SELECT pg_advisory_xact_lock\(\?::bigint\)/);
  assert.deepEqual(calls[0]?.values, [740500001]);
});
