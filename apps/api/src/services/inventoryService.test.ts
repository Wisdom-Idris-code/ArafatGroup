import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../lib/errors.js';
import { InventoryService } from './inventoryService.js';

type LockedRow = {
  id: string;
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
};

type MovementInput = {
  productId: string | null;
  variantId: string | null;
  targetType: 'SIMPLE' | 'VARIANT';
  bucket: 'ON_HAND' | 'RESERVED';
  delta: number;
  reason: string;
  correctsMovementId: string | null;
  note: string | null;
};

type MovementRow = MovementInput & {
  id: string;
  createdAt: Date;
  createdBy: string | null;
};

type ProductRow = {
  id: string;
  name: string;
  sku: string | null;
  type: 'SIMPLE' | 'VARIANT';
  inventoryQuantity: number | null;
  reservedQuantity: number | null;
  lowStockThreshold: number | null;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  deletedAt: Date | null;
};

type VariantRow = {
  id: string;
  productId: string;
  name: string | null;
  sku: string;
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  deletedAt: Date | null;
  isActive: boolean;
  product: { name: string; type: 'SIMPLE' | 'VARIANT'; deletedAt: Date | null };
};

function lockedRow(overrides: Partial<LockedRow> = {}): LockedRow {
  return {
    id: 'prod-1',
    inventoryQuantity: 10,
    reservedQuantity: 2,
    lowStockThreshold: 5,
    availabilityMode: 'AUTO',
    ...overrides,
  };
}

function matchesWhere(
  row: Record<string, unknown>,
  where?: Record<string, unknown>,
): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    const value = row[key];
    if (expected === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }
    if (typeof expected === 'object' && expected !== null) {
      const record = expected as { in?: unknown[]; notIn?: unknown[] };
      if (record.in) {
        if (!record.in.includes(value)) return false;
        continue;
      }
      if (record.notIn) {
        if (record.notIn.includes(value)) return false;
        continue;
      }
      if (typeof value !== 'object' || value === null) return false;
      if (!matchesWhere(value as Record<string, unknown>, expected as Record<string, unknown>)) {
        return false;
      }
      continue;
    }
    if (value !== expected) return false;
  }
  return true;
}

function projectRow(
  row: Record<string, unknown>,
  select?: Record<string, unknown>,
): Record<string, unknown> {
  if (!select) return { ...row };
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(select)) {
    if (select[key]) result[key] = row[key];
  }
  return result;
}

function createFakePrisma(
  options: {
    productExists?: boolean;
    variantExists?: boolean;
    lockedRows?: LockedRow[];
    executeResults?: number[];
    correctionMovement?: {
      id: string;
      productId: string | null;
      variantId: string | null;
      bucket: 'ON_HAND' | 'RESERVED';
    } | null;
    movements?: MovementRow[];
    failMovementCreateOnCall?: number;
    products?: ProductRow[];
    variants?: VariantRow[];
  } = {},
) {
  const events: string[] = [];
  const transactions: number[] = [];
  const executeCalls: Array<{ sql: string; values: unknown[] }> = [];
  const rawCalls: Array<{ sql: string; values: unknown[] }> = [];
  const correctionLookups: unknown[] = [];
  const movements: MovementRow[] = [...(options.movements ?? [])];
  const executeResults = [...(options.executeResults ?? [])];
  let movementCreateCalls = 0;
  let movementCounter = movements.length;

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      const snapshot = movements.map((movement) => ({ ...movement }));
      try {
        return await fn(client);
      } catch (error) {
        // Simulates rollback: staged movement writes are removed on failure.
        movements.splice(0, movements.length, ...snapshot);
        throw error;
      }
    },
    product: {
      findUnique: async (args: { where: { id: string }; select?: Record<string, unknown> }) => {
        events.push('product.findUnique');
        if (args.select?.type) {
          return options.productExists === false
            ? null
            : { id: args.where.id, type: 'SIMPLE' as const };
        }
        return options.productExists === false ? null : { id: args.where.id };
      },
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('product.findMany');
        return [...(options.products ?? [])]
          .filter((row) => matchesWhere(row as unknown as Record<string, unknown>, args.where))
          .map((row) => projectRow(row as unknown as Record<string, unknown>, args.select));
      },
    },
    productVariant: {
      findUnique: async (args: { where: { id: string }; select?: Record<string, unknown> }) => {
        events.push('productVariant.findUnique');
        return options.variantExists === false ? null : { id: args.where.id };
      },
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('productVariant.findMany');
        return [...(options.variants ?? [])]
          .filter((row) => matchesWhere(row as unknown as Record<string, unknown>, args.where))
          .map((row) => projectRow(row as unknown as Record<string, unknown>, args.select));
      },
    },
    inventoryMovement: {
      findUnique: async (args: { where: { id: string } }) => {
        events.push('inventoryMovement.findUnique');
        correctionLookups.push(args);
        if (!options.correctionMovement) return null;
        return options.correctionMovement.id === args.where.id ? options.correctionMovement : null;
      },
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('inventoryMovement.findMany');
        return [...movements]
          .filter((row) => matchesWhere(row as unknown as Record<string, unknown>, args.where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
          .map((row) => projectRow(row as unknown as Record<string, unknown>, args.select));
      },
      create: async (args: { data: MovementInput }) => {
        events.push('inventoryMovement.create');
        movementCreateCalls += 1;
        if (options.failMovementCreateOnCall === movementCreateCalls) {
          throw new Error('Simulated movement write failure.');
        }
        movementCounter += 1;
        const row: MovementRow = {
          id: `movement-${movementCounter}`,
          ...args.data,
          createdAt: new Date(`2026-02-01T00:00:${String(movementCounter).padStart(2, '0')}.000Z`),
          createdBy: null,
        };
        movements.push(row);
        return row;
      },
    },
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      events.push('lock');
      rawCalls.push({ sql: strings.join('?'), values });
      return options.lockedRows ?? [];
    },
    $executeRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      events.push('execute');
      executeCalls.push({ sql: strings.join('?'), values });
      return executeResults.shift() ?? 1;
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    events,
    transactions,
    executeCalls,
    rawCalls,
    correctionLookups,
    movements,
  };
}

const productTarget = { targetType: 'SIMPLE' as const, productId: 'prod-1' };
const variantTarget = { targetType: 'VARIANT' as const, variantId: 'var-1' };

test('adjustStock locks the row, applies a conditional update and writes one ON_HAND movement', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()] });
  const service = new InventoryService(fake.prisma);

  const stock = await service.adjustStock(productTarget, {
    delta: 5,
    reason: 'RESTOCK',
    note: 'Delivery',
  });

  assert.deepEqual(stock, {
    inventoryQuantity: 15,
    reservedQuantity: 2,
    availableQuantity: 13,
    lowStockThreshold: 5,
    availabilityMode: 'AUTO',
    availability: 'IN_STOCK',
    isLowStock: false,
  });
  assert.equal(fake.transactions.length, 1);
  assert.deepEqual(fake.events.slice(0, 4), ['transaction', 'product.findUnique', 'lock', 'execute']);
  assert.match(fake.executeCalls[0]?.sql ?? '', /inventoryQuantity.*\+ \?/);
  assert.match(fake.executeCalls[0]?.sql ?? '', />= 0/);
  assert.deepEqual(fake.executeCalls[0]?.values, [5, 'prod-1', 5, 5]);
  assert.deepEqual(fake.movements, [
    {
      id: 'movement-1',
      productId: 'prod-1',
      variantId: null,
      targetType: 'SIMPLE',
      bucket: 'ON_HAND',
      delta: 5,
      reason: 'RESTOCK',
      correctsMovementId: null,
      note: 'Delivery',
      createdAt: new Date('2026-02-01T00:00:01.000Z'),
      createdBy: null,
    },
  ]);
});

test('adjustStock rejects a stock guard conflict and writes no movement', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()], executeResults: [0] });
  const service = new InventoryService(fake.prisma);

  await assert.rejects(
    service.adjustStock(productTarget, { delta: -9, reason: 'ADJUSTMENT' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Stock adjustment would make stock negative or below reserved stock.',
  );
  assert.equal(fake.movements.length, 0);
  assert.equal(fake.events.includes('inventoryMovement.create'), false);
});

test('adjustStock validates delta and correction fields before opening a transaction', async () => {
  const fake = createFakePrisma();
  const service = new InventoryService(fake.prisma);

  await assert.rejects(
    service.adjustStock(productTarget, { delta: 0, reason: 'RESTOCK' }),
    (error: unknown) =>
      error instanceof BadRequestError && error.message === 'Delta must be a non-zero integer.',
  );
  await assert.rejects(
    service.adjustStock(productTarget, { delta: 1, reason: 'CORRECTION' }),
    (error: unknown) =>
      error instanceof BadRequestError &&
      error.message === 'correctsMovementId is required for a correction.',
  );
  await assert.rejects(
    service.adjustStock(productTarget, {
      delta: 1,
      reason: 'RESTOCK',
      correctsMovementId: 'movement-1',
    }),
    (error: unknown) =>
      error instanceof BadRequestError &&
      error.message === 'correctsMovementId is only allowed for a correction.',
  );
  assert.equal(fake.transactions.length, 0);
});

test('adjustStock writes a compensating correction and never updates the original movement', async () => {
  const fake = createFakePrisma({
    lockedRows: [lockedRow()],
    correctionMovement: {
      id: 'original-1',
      productId: 'prod-1',
      variantId: null,
      bucket: 'ON_HAND',
    },
  });
  const service = new InventoryService(fake.prisma);

  const stock = await service.adjustStock(productTarget, {
    delta: -3,
    reason: 'CORRECTION',
    correctsMovementId: 'original-1',
    note: 'Wrong count',
  });

  assert.equal(stock.inventoryQuantity, 7);
  assert.deepEqual(fake.correctionLookups, [
    {
      where: { id: 'original-1' },
      select: { id: true, productId: true, variantId: true, bucket: true },
    },
  ]);
  assert.equal(fake.movements.length, 1);
  assert.equal(fake.movements[0]?.reason, 'CORRECTION');
  assert.equal(fake.movements[0]?.bucket, 'ON_HAND');
  assert.equal(fake.movements[0]?.correctsMovementId, 'original-1');
  assert.equal(fake.movements[0]?.productId, 'prod-1');
});

test('adjustStock rejects a missing correction target, another target or a RESERVED movement', async () => {
  const missing = createFakePrisma({ lockedRows: [lockedRow()], correctionMovement: null });
  await assert.rejects(
    new InventoryService(missing.prisma).adjustStock(productTarget, {
      delta: -1,
      reason: 'CORRECTION',
      correctsMovementId: 'missing',
    }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Movement not found.',
  );

  const otherTarget = createFakePrisma({
    lockedRows: [lockedRow()],
    correctionMovement: { id: 'm1', productId: 'prod-2', variantId: null, bucket: 'ON_HAND' },
  });
  await assert.rejects(
    new InventoryService(otherTarget.prisma).adjustStock(productTarget, {
      delta: -1,
      reason: 'CORRECTION',
      correctsMovementId: 'm1',
    }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Correction movement targets another stock row.',
  );

  const reservedBucket = createFakePrisma({
    lockedRows: [lockedRow()],
    correctionMovement: { id: 'm1', productId: 'prod-1', variantId: null, bucket: 'RESERVED' },
  });
  await assert.rejects(
    new InventoryService(reservedBucket.prisma).adjustStock(productTarget, {
      delta: -1,
      reason: 'CORRECTION',
      correctsMovementId: 'm1',
    }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Correction movement must be on the ON_HAND bucket.',
  );

  for (const fake of [missing, otherTarget, reservedBucket]) {
    assert.equal(fake.movements.length, 0);
    assert.equal(fake.executeCalls.length, 0);
  }
});

test('reserveStock uses a conditional update, writes a RESERVED movement and handles a conflict', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()] });
  const service = new InventoryService(fake.prisma);

  const stock = await service.reserveStock(productTarget, 3);

  assert.equal(stock.inventoryQuantity, 10);
  assert.equal(stock.reservedQuantity, 5);
  assert.equal(stock.availableQuantity, 5);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"reservedQuantity" = "reservedQuantity" \+ \?/);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"inventoryQuantity" - "reservedQuantity" >= \?/);
  assert.deepEqual(fake.executeCalls[0]?.values, [3, 'prod-1', 3]);
  assert.equal(fake.movements[0]?.bucket, 'RESERVED');
  assert.equal(fake.movements[0]?.reason, 'RESERVATION');
  assert.equal(fake.movements[0]?.delta, 3);

  const conflict = createFakePrisma({ lockedRows: [lockedRow()], executeResults: [0] });
  await assert.rejects(
    new InventoryService(conflict.prisma).reserveStock(productTarget, 9),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Not enough available stock to reserve.',
  );
  assert.equal(conflict.movements.length, 0);

  await assert.rejects(
    service.reserveStock(productTarget, 0),
    (error: unknown) =>
      error instanceof BadRequestError &&
      error.message === 'Quantity must be a positive integer.',
  );
  await assert.rejects(
    service.reserveStock(productTarget, 1.5),
    (error: unknown) => error instanceof BadRequestError,
  );
});

test('releaseStock uses a conditional update, writes a negative RESERVED RELEASE movement and handles a conflict', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()] });
  const service = new InventoryService(fake.prisma);

  const stock = await service.releaseStock(productTarget, 2);

  assert.equal(stock.reservedQuantity, 0);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"reservedQuantity" = "reservedQuantity" - \?/);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"reservedQuantity" >= \?/);
  assert.equal(fake.movements[0]?.bucket, 'RESERVED');
  assert.equal(fake.movements[0]?.reason, 'RELEASE');
  assert.equal(fake.movements[0]?.delta, -2);

  const conflict = createFakePrisma({ lockedRows: [lockedRow()], executeResults: [0] });
  await assert.rejects(
    new InventoryService(conflict.prisma).releaseStock(productTarget, 9),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Not enough reserved stock to release.',
  );
  assert.equal(conflict.movements.length, 0);
});

test('convertSale updates both quantities and writes SALE and RELEASE movements in one transaction', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()] });
  const service = new InventoryService(fake.prisma);

  const stock = await service.convertSale(productTarget, 2);

  assert.equal(stock.inventoryQuantity, 8);
  assert.equal(stock.reservedQuantity, 0);
  assert.equal(stock.availableQuantity, 8);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"inventoryQuantity" = "inventoryQuantity" - \?/);
  assert.match(fake.executeCalls[0]?.sql ?? '', /"reservedQuantity" = "reservedQuantity" - \?/);
  assert.equal(fake.transactions.length, 1);
  assert.deepEqual(
    fake.movements.map((movement) => ({
      bucket: movement.bucket,
      reason: movement.reason,
      delta: movement.delta,
      targetType: movement.targetType,
    })),
    [
      { bucket: 'ON_HAND', reason: 'SALE', delta: -2, targetType: 'SIMPLE' },
      { bucket: 'RESERVED', reason: 'RELEASE', delta: -2, targetType: 'SIMPLE' },
    ],
  );
});

test('convertSale rolls back all movement writes when a write fails', async () => {
  const fake = createFakePrisma({
    lockedRows: [lockedRow()],
    failMovementCreateOnCall: 2,
  });
  const service = new InventoryService(fake.prisma);

  await assert.rejects(
    service.convertSale(productTarget, 2),
    (error: unknown) =>
      error instanceof Error && error.message === 'Simulated movement write failure.',
  );
  assert.equal(fake.movements.length, 0);
  assert.equal(fake.transactions.length, 1);
});

test('convertSale rejects a stock conflict and writes no movements', async () => {
  const fake = createFakePrisma({ lockedRows: [lockedRow()], executeResults: [0] });
  const service = new InventoryService(fake.prisma);

  await assert.rejects(
    service.convertSale(productTarget, 2),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Sale conversion conflicts with current stock.',
  );
  assert.equal(fake.movements.length, 0);
});

test('variant targets use the ProductVariant stock row and variant movement fields', async () => {
  const fake = createFakePrisma({
    lockedRows: [lockedRow({ id: 'var-1', inventoryQuantity: 4, reservedQuantity: 1 })],
  });
  const service = new InventoryService(fake.prisma);

  const stock = await service.adjustStock(variantTarget, { delta: 2, reason: 'RESTOCK' });

  assert.equal(stock.inventoryQuantity, 6);
  assert.match(fake.rawCalls[0]?.sql ?? '', /FROM "ProductVariant"/);
  assert.deepEqual(fake.rawCalls[0]?.values, ['var-1']);
  assert.match(fake.executeCalls[0]?.sql ?? '', /UPDATE "ProductVariant"/);
  assert.equal(fake.movements[0]?.variantId, 'var-1');
  assert.equal(fake.movements[0]?.productId, null);
  assert.equal(fake.movements[0]?.targetType, 'VARIANT');
});

test('listLowStock returns only low-stock targets in a stable order without a transaction', async () => {
  const baseProduct = (overrides: Partial<ProductRow>): ProductRow => ({
    id: 'p1',
    name: 'Sofa',
    sku: 'SOFA-1',
    type: 'SIMPLE',
    inventoryQuantity: 10,
    reservedQuantity: 0,
    lowStockThreshold: 5,
    availabilityMode: 'AUTO',
    deletedAt: null,
    ...overrides,
  });
  const baseVariant = (overrides: Partial<VariantRow>): VariantRow => ({
    id: 'v1',
    productId: 'p2',
    name: 'Chair Walnut',
    sku: 'CHAIR-W',
    inventoryQuantity: 3,
    reservedQuantity: 2,
    lowStockThreshold: 2,
    availabilityMode: 'AUTO',
    deletedAt: null,
    isActive: true,
    product: { name: 'Chair', type: 'VARIANT', deletedAt: null },
    ...overrides,
  });

  const fake = createFakePrisma({
    products: [
      baseProduct({ id: 'p-low', name: 'Low Sofa', inventoryQuantity: 4, reservedQuantity: 0 }),
      baseProduct({ id: 'p-ok', name: 'Full Sofa', inventoryQuantity: 20 }),
      baseProduct({ id: 'p-deleted', name: 'Deleted Sofa', inventoryQuantity: 1, deletedAt: new Date() }),
      baseProduct({ id: 'p-variant-type', name: 'Variant Parent', type: 'VARIANT', inventoryQuantity: null }),
    ],
    variants: [
      baseVariant({ id: 'v-low', inventoryQuantity: 3, reservedQuantity: 2, lowStockThreshold: 2 }),
      baseVariant({ id: 'v-ok', inventoryQuantity: 10, reservedQuantity: 0, lowStockThreshold: 2 }),
      baseVariant({ id: 'v-inactive', isActive: false, inventoryQuantity: 1 }),
      baseVariant({ id: 'v-deleted', deletedAt: new Date(), inventoryQuantity: 1 }),
      baseVariant({
        id: 'v-deleted-product',
        product: { name: 'Chair', type: 'VARIANT', deletedAt: new Date() },
        inventoryQuantity: 1,
      }),
      baseVariant({ id: 'v-noname', name: null, inventoryQuantity: 1, reservedQuantity: 0 }),
    ],
  });
  const service = new InventoryService(fake.prisma);

  const items = await service.listLowStock();

  assert.deepEqual(
    items.map((item) => ({
      targetType: item.targetType,
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      available: item.stock.availableQuantity,
      isLowStock: item.stock.isLowStock,
    })),
    [
      {
        targetType: 'VARIANT',
        productId: 'p2',
        variantId: 'v-low',
        name: 'Chair Walnut',
        available: 1,
        isLowStock: true,
      },
      {
        targetType: 'VARIANT',
        productId: 'p2',
        variantId: 'v-noname',
        name: 'Chair',
        available: 1,
        isLowStock: true,
      },
      {
        targetType: 'SIMPLE',
        productId: 'p-low',
        variantId: null,
        name: 'Low Sofa',
        available: 4,
        isLowStock: true,
      },
    ],
  );
  assert.equal(fake.transactions.length, 0);
});

function movementRow(id: string, overrides: Partial<MovementRow> = {}): MovementRow {
  return {
    id,
    productId: 'prod-1',
    variantId: null,
    targetType: 'SIMPLE',
    bucket: 'ON_HAND',
    delta: 5,
    reason: 'RESTOCK',
    correctsMovementId: null,
    note: null,
    createdAt: new Date('2026-02-01T00:00:00.000Z'),
    createdBy: null,
    ...overrides,
  };
}

test('listProductMovements and listVariantMovements return newest movements without a transaction', async () => {
  const fake = createFakePrisma({
    movements: [
      movementRow('m-old', { createdAt: new Date('2026-02-01T00:00:00.000Z') }),
      movementRow('m-new', {
        createdAt: new Date('2026-02-02T00:00:00.000Z'),
        reason: 'ADJUSTMENT',
        delta: -1,
        note: 'Count',
      }),
      movementRow('m-variant', {
        productId: null,
        variantId: 'var-1',
        targetType: 'VARIANT',
        createdAt: new Date('2026-02-03T00:00:00.000Z'),
      }),
    ],
  });
  const service = new InventoryService(fake.prisma);

  const productMovements = await service.listProductMovements('prod-1');
  assert.deepEqual(
    productMovements.map((movement) => movement.id),
    ['m-new', 'm-old'],
  );
  assert.equal(productMovements[0]?.note, 'Count');
  assert.equal(productMovements[0]?.createdBy, null);

  const variantMovements = await service.listVariantMovements('var-1');
  assert.deepEqual(
    variantMovements.map((movement) => movement.id),
    ['m-variant'],
  );
  assert.equal(variantMovements[0]?.targetType, 'VARIANT');
  assert.equal(fake.transactions.length, 0);
});

test('movement listings return 404 for a missing product or variant', async () => {
  const fake = createFakePrisma({ productExists: false, variantExists: false });
  const service = new InventoryService(fake.prisma);

  await assert.rejects(
    service.listProductMovements('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Product not found.',
  );
  await assert.rejects(
    service.listVariantMovements('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Variant not found.',
  );
  assert.equal(fake.transactions.length, 0);
});
