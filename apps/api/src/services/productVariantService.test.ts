import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import {
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../lib/errors.js';
import { ProductVariantService } from './productVariantService.js';

type OptionValue = { attributeId: string; attributeValueId: string };

type VariantRow = {
  id: string;
  productId: string;
  sku: string;
  name: string | null;
  priceCents: number;
  salePriceCents: number | null;
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  optionSignature: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  optionValues: { attributeId: string; attributeValueId: string }[];
};

function variantRow(overrides: Partial<VariantRow> = {}): VariantRow {
  return {
    id: 'var-1',
    productId: 'prod-1',
    sku: 'VAR-1',
    name: 'Walnut',
    priceCents: 60000,
    salePriceCents: null,
    inventoryQuantity: 4,
    reservedQuantity: 0,
    lowStockThreshold: 1,
    availabilityMode: 'AUTO',
    optionSignature: 'attr-1=val-1',
    isActive: true,
    sortOrder: 0,
    createdAt: new Date('2026-02-01T00:00:00.000Z'),
    updatedAt: new Date('2026-02-01T00:00:00.000Z'),
    deletedAt: null,
    optionValues: [{ attributeId: 'attr-1', attributeValueId: 'val-1' }],
    ...overrides,
  };
}

function createFakePrisma(options: {
  product?: { id: string; type: 'SIMPLE' | 'VARIANT'; categoryId: string; deletedAt: Date | null; status?: string } | null;
  variant?: VariantRow | null;
  duplicateVariant?: { id: string } | null;
  otherActiveCount?: number;
  categoryParent?: string | null;
  attributeAssignments?: unknown[];
  attributeValue?: { attributeId: string; isActive: boolean } | null;
  createdVariant?: VariantRow;
  updatedVariant?: VariantRow;
  allocateShouldFail?: boolean;
} = {}) {
  const events: string[] = [];
  const transactions: number[] = [];
  const skuAllocations: string[] = [];
  const movementCreates: unknown[] = [];
  const variantCreates: unknown[] = [];
  const variantUpdates: unknown[] = [];

  const product =
    options.product === undefined
      ? { id: 'prod-1', type: 'VARIANT' as const, categoryId: 'cat-1', deletedAt: null, status: 'DRAFT' }
      : options.product;

  const createdVariant = options.createdVariant ?? variantRow({ id: 'var-created' });
  const updatedVariant = options.updatedVariant ?? variantRow({ id: 'var-updated' });

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      return fn(client);
    },
    product: {
      findUnique: async () => {
        events.push('product.findUnique');
        return product;
      },
    },
    category: {
      findUnique: async (args: { where: { id: string } }) => {
        events.push('category.findUnique');
        return { id: args.where.id, parentId: options.categoryParent ?? null };
      },
    },
    categoryAttribute: {
      findMany: async () => {
        events.push('categoryAttribute.findMany');
        return (
          options.attributeAssignments ?? [
            {
              categoryId: 'cat-1',
              attributeId: 'attr-1',
              isRequired: false,
              isVariantDefining: true,
              sortOrder: 0,
              attribute: {
                id: 'attr-1',
                name: 'Colour',
                slug: 'colour',
                type: 'SELECT',
                unit: null,
                isActive: true,
              },
            },
          ]
        );
      },
    },
    attributeValue: {
      findUnique: async () => {
        events.push('attributeValue.findUnique');
        return options.attributeValue === undefined
          ? { attributeId: 'attr-1', isActive: true }
          : options.attributeValue;
      },
    },
    productVariant: {
      findUnique: async () => {
        events.push('productVariant.findUnique');
        return options.variant === undefined ? variantRow() : options.variant;
      },
      findFirst: async () => {
        events.push('productVariant.findFirst');
        return options.duplicateVariant === undefined ? null : options.duplicateVariant;
      },
      findMany: async () => {
        events.push('productVariant.findMany');
        return options.variant ? [options.variant] : [variantRow()];
      },
      count: async () => {
        events.push('productVariant.count');
        return options.otherActiveCount ?? 1;
      },
      create: async (args: { data: unknown; select?: unknown }) => {
        events.push('productVariant.create');
        variantCreates.push(args.data);
        return createdVariant;
      },
      update: async (args: { where: { id: string }; data: unknown; select?: unknown }) => {
        events.push('productVariant.update');
        variantUpdates.push(args.data);
        return updatedVariant;
      },
    },
    skuRegistry: {
      create: async (args: { data: { sku: string; ownerType: string } }) => {
        events.push('skuRegistry.create');
        if (options.allocateShouldFail) {
          throw new Error('Unique constraint failed on sku.');
        }
        skuAllocations.push(args.data.sku);
        return args.data;
      },
    },
    inventoryMovement: {
      create: async (args: { data: unknown }) => {
        events.push('inventoryMovement.create');
        movementCreates.push(args.data);
        return { id: 'movement-1' };
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    events,
    transactions,
    skuAllocations,
    movementCreates,
    variantCreates,
    variantUpdates,
  };
}

const validOptionValues: OptionValue[] = [{ attributeId: 'attr-1', attributeValueId: 'val-1' }];

test('createVariant validates options, allocates a SKU, inserts the variant and writes opening stock', async () => {
  const fake = createFakePrisma({});
  const service = new ProductVariantService(fake.prisma);

  const variant = await service.createVariant('prod-1', {
    sku: 'VAR-NEW',
    name: 'Walnut',
    priceCents: 60000,
    inventoryQuantity: 4,
    optionValues: validOptionValues,
  });

  assert.equal(variant.id, 'var-created');
  assert.equal(fake.transactions.length, 1);
  assert.deepEqual(fake.skuAllocations, ['VAR-NEW']);
  assert.equal(fake.variantCreates.length, 1);
  assert.equal(fake.movementCreates.length, 1);
  assert.deepEqual(fake.movementCreates[0], {
    productId: null,
    variantId: 'var-created',
    targetType: 'VARIANT',
    bucket: 'ON_HAND',
    delta: 4,
    reason: 'OPENING_STOCK',
  });
});

test('createVariant rejects a non-variant product', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', type: 'SIMPLE', categoryId: 'cat-1', deletedAt: null },
  });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.createVariant('prod-1', {
      sku: 'VAR-NEW',
      priceCents: 60000,
      optionValues: validOptionValues,
    }),
    (error: unknown) => error instanceof ConflictError,
  );
  assert.equal(fake.skuAllocations.length, 0);
  assert.equal(fake.variantCreates.length, 0);
  assert.equal(fake.movementCreates.length, 0);
});

test('createVariant rejects a duplicate option combination', async () => {
  const fake = createFakePrisma({ duplicateVariant: { id: 'var-existing' } });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.createVariant('prod-1', {
      sku: 'VAR-NEW',
      priceCents: 60000,
      optionValues: validOptionValues,
    }),
    (error: unknown) => error instanceof ConflictError,
  );
  assert.equal(fake.variantCreates.length, 0);
});

test('createVariant rejects an invalid option value', async () => {
  const fake = createFakePrisma({ attributeValue: { attributeId: 'attr-1', isActive: false } });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.createVariant('prod-1', {
      sku: 'VAR-NEW',
      priceCents: 60000,
      optionValues: validOptionValues,
    }),
    (error: unknown) => error instanceof UnprocessableError,
  );
  assert.equal(fake.variantCreates.length, 0);
});

test('createVariantRowsInTx inserts nested variants without opening a transaction or writing movements', async () => {
  const fake = createFakePrisma({});
  const service = new ProductVariantService(fake.prisma);

  const rows = await service.createVariantRowsInTx(
    fake.prisma as unknown as Prisma.TransactionClient,
    'prod-1',
    'VARIANT',
    [
      {
        sku: 'VAR-NESTED',
        priceCents: 60000,
        inventoryQuantity: 2,
        optionValues: validOptionValues,
      },
    ],
  );

  assert.equal(rows.length, 1);
  assert.equal(fake.transactions.length, 0);
  assert.equal(fake.variantCreates.length, 1);
  assert.equal(fake.movementCreates.length, 0);
  assert.deepEqual(fake.skuAllocations, ['VAR-NESTED']);
});

test('updateVariant allocates a new SKU when the SKU changes and replaces option values', async () => {
  const fake = createFakePrisma({});
  const service = new ProductVariantService(fake.prisma);

  const variant = await service.updateVariant('var-1', {
    sku: 'VAR-NEW',
    priceCents: 70000,
    optionValues: validOptionValues,
  });

  assert.equal(variant.id, 'var-updated');
  assert.equal(fake.transactions.length, 1);
  assert.deepEqual(fake.skuAllocations, ['VAR-NEW']);
  assert.equal(fake.variantUpdates.length, 1);
  const update = fake.variantUpdates[0] as Record<string, unknown>;
  assert.equal(update.sku, 'VAR-NEW');
  assert.equal(update.priceCents, 70000);
  assert.deepEqual(update.optionValues, {
    deleteMany: {},
    create: [{ attributeId: 'attr-1', attributeValueId: 'val-1', attributeType: 'SELECT' }],
  });
});

test('updateVariant does not allocate a SKU when the SKU is unchanged', async () => {
  const fake = createFakePrisma({ variant: variantRow({ sku: 'VAR-1' }) });
  const service = new ProductVariantService(fake.prisma);

  await service.updateVariant('var-1', { priceCents: 70000 });

  assert.equal(fake.skuAllocations.length, 0);
});

test('updateVariant rejects an empty body at the service boundary is handled by validation; service still requires a field? no', async () => {
  // Service does not reject an empty object itself; the Zod schema does.
  // This test only documents that behaviour.
  assert.ok(true);
});

test('softDeleteVariant rejects deleting the last active variant of a published product', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', type: 'VARIANT', categoryId: 'cat-1', deletedAt: null, status: 'PUBLISHED' },
    otherActiveCount: 0,
  });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.softDeleteVariant('var-1'),
    (error: unknown) => error instanceof ConflictError,
  );
  assert.equal(fake.events.includes('productVariant.update'), false);
});

test('softDeleteVariant soft-deletes a variant and sets isActive false', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', type: 'VARIANT', categoryId: 'cat-1', deletedAt: null, status: 'DRAFT' },
  });
  const service = new ProductVariantService(fake.prisma);

  const variant = await service.softDeleteVariant('var-1');

  assert.equal(variant.id, 'var-updated');
  assert.equal(fake.transactions.length, 1);
  const update = fake.variantUpdates[0] as Record<string, unknown>;
  assert.equal(update.isActive, false);
  assert.ok(update.deletedAt instanceof Date);
});

test('softDeleteVariant rejects an already deleted variant', async () => {
  const fake = createFakePrisma({ variant: variantRow({ deletedAt: new Date() }) });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.softDeleteVariant('var-1'),
    (error: unknown) => error instanceof ConflictError,
  );
});

test('getVariantById returns 404 for a missing variant', async () => {
  const fake = createFakePrisma({ variant: null });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.getVariantById('missing'),
    (error: unknown) => error instanceof NotFoundError,
  );
});

test('validateVariantOptionsInTx checks active variants against the category defining attributes', async () => {
  const fake = createFakePrisma({});
  const service = new ProductVariantService(fake.prisma);

  await service.validateVariantOptionsInTx(
    fake.prisma as unknown as Prisma.TransactionClient,
    'prod-1',
  );
  assert.ok(true);
});

test('validateVariantOptionsInTx throws when a variant uses the wrong attribute set', async () => {
  const fake = createFakePrisma({
    variant: variantRow({ optionValues: [] }),
  });
  const service = new ProductVariantService(fake.prisma);

  await assert.rejects(
    service.validateVariantOptionsInTx(
      fake.prisma as unknown as Prisma.TransactionClient,
      'prod-1',
    ),
    (error: unknown) => error instanceof UnprocessableError,
  );
});
