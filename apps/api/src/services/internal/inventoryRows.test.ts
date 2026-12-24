import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '../../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { lockStockRowInTx, writeOpeningStockInTx } from './inventoryRows.js';

type RawCall = { sql: string; values: unknown[] };

function createFakeTx(options: {
  product?: { id: string; type: 'SIMPLE' | 'VARIANT' } | null;
  variant?: { id: string } | null;
  lockedRows?: unknown[];
}) {
  const calls = {
    productFindUnique: [] as unknown[],
    variantFindUnique: [] as unknown[],
    raw: [] as RawCall[],
    movementCreate: [] as unknown[],
  };

  const tx = {
    product: {
      findUnique: async (args: unknown) => {
        calls.productFindUnique.push(args);
        return options.product ?? null;
      },
    },
    productVariant: {
      findUnique: async (args: unknown) => {
        calls.variantFindUnique.push(args);
        return options.variant ?? null;
      },
    },
    inventoryMovement: {
      create: async (args: unknown) => {
        calls.movementCreate.push(args);
        return { id: 'movement-1' };
      },
    },
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      calls.raw.push({ sql: strings.join('?'), values });
      return options.lockedRows ?? [];
    },
  };

  return { tx: tx as unknown as Prisma.TransactionClient, calls };
}

test('writeOpeningStockInTx writes one ON_HAND OPENING_STOCK movement for a SIMPLE product', async () => {
  const { tx, calls } = createFakeTx({});

  await writeOpeningStockInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' }, 7);

  assert.deepEqual(calls.movementCreate, [
    {
      data: {
        productId: 'prod-1',
        variantId: null,
        targetType: 'SIMPLE',
        bucket: 'ON_HAND',
        delta: 7,
        reason: 'OPENING_STOCK',
      },
    },
  ]);
  assert.equal(calls.raw.length, 0);
});

test('writeOpeningStockInTx writes one ON_HAND OPENING_STOCK movement for a variant', async () => {
  const { tx, calls } = createFakeTx({});

  await writeOpeningStockInTx(tx, { targetType: 'VARIANT', variantId: 'var-1' }, 3);

  assert.deepEqual(calls.movementCreate, [
    {
      data: {
        productId: null,
        variantId: 'var-1',
        targetType: 'VARIANT',
        bucket: 'ON_HAND',
        delta: 3,
        reason: 'OPENING_STOCK',
      },
    },
  ]);
});

test('writeOpeningStockInTx writes no movement for zero or negative quantity', async () => {
  const { tx, calls } = createFakeTx({});

  await writeOpeningStockInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' }, 0);
  await writeOpeningStockInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' }, -2);
  await writeOpeningStockInTx(tx, { targetType: 'VARIANT', variantId: 'var-1' }, 0);

  assert.equal(calls.movementCreate.length, 0);
  assert.equal(calls.raw.length, 0);
});

test('lockStockRowInTx locks the SIMPLE product stock row and returns its fields', async () => {
  const lockedRow = {
    id: 'prod-1',
    inventoryQuantity: 12,
    reservedQuantity: 2,
    lowStockThreshold: 3,
    availabilityMode: 'AUTO',
  };
  const { tx, calls } = createFakeTx({
    product: { id: 'prod-1', type: 'SIMPLE' },
    lockedRows: [lockedRow],
  });

  const result = await lockStockRowInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' });

  assert.deepEqual(result, lockedRow);
  assert.deepEqual(calls.productFindUnique, [
    { where: { id: 'prod-1' }, select: { id: true, type: true } },
  ]);
  assert.equal(calls.raw.length, 1);
  assert.match(calls.raw[0]?.sql ?? '', /FROM "Product"/);
  assert.match(calls.raw[0]?.sql ?? '', /FOR UPDATE/);
  assert.deepEqual(calls.raw[0]?.values, ['prod-1']);
});

test('lockStockRowInTx locks the variant stock row and returns its fields', async () => {
  const lockedRow = {
    id: 'var-1',
    inventoryQuantity: 5,
    reservedQuantity: 1,
    lowStockThreshold: 0,
    availabilityMode: 'PREORDER',
  };
  const { tx, calls } = createFakeTx({
    variant: { id: 'var-1' },
    lockedRows: [lockedRow],
  });

  const result = await lockStockRowInTx(tx, { targetType: 'VARIANT', variantId: 'var-1' });

  assert.deepEqual(result, lockedRow);
  assert.deepEqual(calls.variantFindUnique, [
    { where: { id: 'var-1' }, select: { id: true } },
  ]);
  assert.equal(calls.raw.length, 1);
  assert.match(calls.raw[0]?.sql ?? '', /FROM "ProductVariant"/);
  assert.match(calls.raw[0]?.sql ?? '', /FOR UPDATE/);
  assert.deepEqual(calls.raw[0]?.values, ['var-1']);
});

test('lockStockRowInTx rejects a missing product or variant without a lock query', async () => {
  const missingProduct = createFakeTx({});
  await assert.rejects(
    lockStockRowInTx(missingProduct.tx, { targetType: 'SIMPLE', productId: 'missing' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Product not found.',
  );
  assert.equal(missingProduct.calls.raw.length, 0);

  const missingVariant = createFakeTx({});
  await assert.rejects(
    lockStockRowInTx(missingVariant.tx, { targetType: 'VARIANT', variantId: 'missing' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Variant not found.',
  );
  assert.equal(missingVariant.calls.raw.length, 0);
});

test('lockStockRowInTx rejects a VARIANT product used as a SIMPLE stock target', async () => {
  const { tx, calls } = createFakeTx({ product: { id: 'prod-1', type: 'VARIANT' } });

  await assert.rejects(
    lockStockRowInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Stock for a VARIANT product is tracked on each variant.',
  );
  assert.equal(calls.raw.length, 0);
});

test('lockStockRowInTx returns NotFoundError when the locked row is gone', async () => {
  const { tx } = createFakeTx({
    product: { id: 'prod-1', type: 'SIMPLE' },
    lockedRows: [],
  });

  await assert.rejects(
    lockStockRowInTx(tx, { targetType: 'SIMPLE', productId: 'prod-1' }),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Stock target not found.',
  );
});
