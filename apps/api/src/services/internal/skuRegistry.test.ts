import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '../../../generated/prisma/client.js';
import { allocateSku } from './skuRegistry.js';

test('allocateSku inserts the registry row with the SKU and owner type', async () => {
  const calls: unknown[] = [];
  const tx = {
    skuRegistry: {
      create: async (args: unknown) => {
        calls.push(args);
        return { sku: 'ARF-001', ownerType: 'PRODUCT', createdAt: new Date('2026-12-23T00:00:00Z') };
      },
    },
  } as unknown as Prisma.TransactionClient;

  const row = await allocateSku(tx, 'ARF-001', 'PRODUCT');

  assert.equal(row.sku, 'ARF-001');
  assert.deepEqual(calls, [{ data: { sku: 'ARF-001', ownerType: 'PRODUCT' } }]);
});

test('allocateSku accepts the VARIANT owner type', async () => {
  const calls: unknown[] = [];
  const tx = {
    skuRegistry: {
      create: async (args: unknown) => {
        calls.push(args);
        return { sku: 'ARF-001-V1', ownerType: 'VARIANT', createdAt: new Date('2026-12-23T00:00:00Z') };
      },
    },
  } as unknown as Prisma.TransactionClient;

  await allocateSku(tx, 'ARF-001-V1', 'VARIANT');

  assert.deepEqual(calls, [{ data: { sku: 'ARF-001-V1', ownerType: 'VARIANT' } }]);
});

test('allocateSku passes a duplicate-key error through unchanged', async () => {
  const duplicate = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const tx = {
    skuRegistry: {
      create: async () => {
        throw duplicate;
      },
    },
  } as unknown as Prisma.TransactionClient;

  await assert.rejects(allocateSku(tx, 'ARF-001', 'PRODUCT'), (error) => error === duplicate);
});
