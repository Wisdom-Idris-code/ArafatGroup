import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError } from '../lib/errors.js';
import type { InventoryService } from './inventoryService.js';

// Integration and concurrency tests for InventoryService.
// They run only when TEST_DATABASE_URL points to a disposable PostgreSQL
// database. They never use live Supabase URLs. InventoryMovement rows are
// immutable by design, so this test does not delete its rows. The disposable
// test database is reset between runs. Every test row uses a unique prefix.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) {
    await sharedClient.$disconnect();
  }
});

async function getIntegration(): Promise<{ client: PrismaClient; service: InventoryService }> {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const serviceModule = await import('./inventoryService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return { client, service: new serviceModule.InventoryService(client) };
}

function uniquePrefix(): string {
  return `p5-step8-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function createTargets(client: PrismaClient, prefix: string) {
  const category = await client.category.create({
    data: { name: 'Step 8 category', slug: `${prefix}-category` },
    select: { id: true },
  });

  const productSku = `${prefix}-product-sku`;
  const variantSku = `${prefix}-variant-sku`;
  await client.skuRegistry.createMany({
    data: [
      { sku: productSku, ownerType: 'PRODUCT' },
      { sku: variantSku, ownerType: 'VARIANT' },
    ],
  });

  const simple = await client.product.create({
    data: {
      name: 'Step 8 simple product',
      slug: `${prefix}-simple`,
      type: 'SIMPLE',
      sku: productSku,
      skuOwnerType: 'PRODUCT',
      priceCents: 50000,
      inventoryQuantity: 10,
      reservedQuantity: 0,
      lowStockThreshold: 5,
      categoryId: category.id,
    },
    select: { id: true },
  });

  const variantProduct = await client.product.create({
    data: {
      name: 'Step 8 variant product',
      slug: `${prefix}-variant-product`,
      type: 'VARIANT',
      categoryId: category.id,
    },
    select: { id: true },
  });

  const variant = await client.productVariant.create({
    data: {
      productId: variantProduct.id,
      sku: variantSku,
      skuOwnerType: 'VARIANT',
      priceCents: 50000,
      inventoryQuantity: 10,
      reservedQuantity: 0,
      lowStockThreshold: 5,
      optionSignature: `${prefix}=value`,
    },
    select: { id: true },
  });

  return {
    simpleTarget: { targetType: 'SIMPLE' as const, productId: simple.id },
    variantTarget: { targetType: 'VARIANT' as const, variantId: variant.id },
  };
}

test(
  'InventoryService adjustments, corrections, reserve, release and sale conversion keep stock guards',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();
    const { simpleTarget, variantTarget } = await createTargets(client, prefix);

    // Adjustment writes one ON_HAND movement and updates the stock row.
    const restocked = await service.adjustStock(simpleTarget, {
      delta: 5,
      reason: 'RESTOCK',
      note: 'Delivery',
    });
    assert.equal(restocked.inventoryQuantity, 15);
    assert.equal(restocked.reservedQuantity, 0);

    // A negative adjustment below zero returns 409 and writes no movement.
    const before = await client.inventoryMovement.count({
      where: { productId: simpleTarget.productId },
    });
    await assert.rejects(
      service.adjustStock(simpleTarget, { delta: -100, reason: 'ADJUSTMENT' }),
      (error: unknown) => error instanceof ConflictError,
    );
    assert.equal(
      await client.inventoryMovement.count({ where: { productId: simpleTarget.productId } }),
      before,
    );

    // Correction writes a new movement, points to the original and keeps the original row.
    const opening = await client.inventoryMovement.findFirst({
      where: { productId: simpleTarget.productId, reason: 'RESTOCK' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, delta: true },
    });
    assert.ok(opening);
    const corrected = await service.adjustStock(simpleTarget, {
      delta: -2,
      reason: 'CORRECTION',
      correctsMovementId: opening.id,
      note: 'Stock check',
    });
    assert.equal(corrected.inventoryQuantity, 13);
    const original = await client.inventoryMovement.findUnique({
      where: { id: opening.id },
      select: { delta: true },
    });
    assert.equal(original?.delta, opening.delta);

    // Reserve, release and sale conversion keep quantities and movements consistent.
    const reserved = await service.reserveStock(variantTarget, 6);
    assert.equal(reserved.inventoryQuantity, 10);
    assert.equal(reserved.reservedQuantity, 6);
    const released = await service.releaseStock(variantTarget, 1);
    assert.equal(released.reservedQuantity, 5);
    const converted = await service.convertSale(variantTarget, 3);
    assert.equal(converted.inventoryQuantity, 7);
    assert.equal(converted.reservedQuantity, 2);
    assert.equal(converted.availableQuantity, 5);

    const variantMovements = await service.listVariantMovements(variantTarget.variantId);
    assert.ok(variantMovements.length >= 4);
    const sale = variantMovements.find((movement) => movement.reason === 'SALE');
    assert.equal(sale?.bucket, 'ON_HAND');
    assert.equal(sale?.delta, -3);

    // A failed sale conversion due to insufficient reserved stock changes nothing.
    const movementsBefore = await client.inventoryMovement.count({
      where: { variantId: variantTarget.variantId },
    });
    await assert.rejects(
      service.convertSale(variantTarget, 5),
      (error: unknown) => error instanceof ConflictError,
    );
    const stored = await client.productVariant.findUnique({
      where: { id: variantTarget.variantId },
      select: { inventoryQuantity: true, reservedQuantity: true },
    });
    assert.equal(stored?.inventoryQuantity, 7);
    assert.equal(stored?.reservedQuantity, 2);
    assert.equal(
      await client.inventoryMovement.count({ where: { variantId: variantTarget.variantId } }),
      movementsBefore,
    );
  },
);

test(
  'InventoryService concurrency guards hold for reservations, adjustments, releases and sales',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();
    const { simpleTarget, variantTarget } = await createTargets(client, prefix);

    // Concurrent reservations on 10 units with 4 units each: at most 2 succeed.
    const reservationResults = await Promise.allSettled([
      service.reserveStock(simpleTarget, 4),
      service.reserveStock(simpleTarget, 4),
      service.reserveStock(simpleTarget, 4),
    ]);
    const fulfilledReservations = reservationResults.filter(
      (result) => result.status === 'fulfilled',
    ).length;
    assert.equal(fulfilledReservations, 2);
    const afterReservations = await client.product.findUnique({
      where: { id: simpleTarget.productId },
      select: { inventoryQuantity: true, reservedQuantity: true },
    });
    assert.equal(afterReservations?.reservedQuantity, 8);
    assert.ok((afterReservations?.reservedQuantity ?? 0) <= (afterReservations?.inventoryQuantity ?? 0));

    // Concurrent positive adjustments both succeed and keep the sum.
    const adjustmentResults = await Promise.allSettled([
      service.adjustStock(simpleTarget, { delta: 3, reason: 'RESTOCK' }),
      service.adjustStock(simpleTarget, { delta: 2, reason: 'RESTOCK' }),
    ]);
    assert.ok(adjustmentResults.every((result) => result.status === 'fulfilled'));
    const afterAdjustments = await client.product.findUnique({
      where: { id: simpleTarget.productId },
      select: { inventoryQuantity: true },
    });
    assert.equal(afterAdjustments?.inventoryQuantity, 15);

    // Concurrent negative adjustments that cannot both fit: one succeeds, one conflicts.
    const negativeResults = await Promise.allSettled([
      service.adjustStock(simpleTarget, { delta: -6, reason: 'ADJUSTMENT' }),
      service.adjustStock(simpleTarget, { delta: -6, reason: 'ADJUSTMENT' }),
    ]);
    assert.equal(
      negativeResults.filter((result) => result.status === 'fulfilled').length,
      1,
    );
    assert.equal(
      negativeResults.filter(
        (result) => result.status === 'rejected' && result.reason instanceof ConflictError,
      ).length,
      1,
    );

    // Concurrent releases that cannot both fit: one succeeds, one conflicts.
    await service.reserveStock(variantTarget, 6);
    const releaseResults = await Promise.allSettled([
      service.releaseStock(variantTarget, 4),
      service.releaseStock(variantTarget, 4),
    ]);
    assert.equal(releaseResults.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(
      releaseResults.filter(
        (result) => result.status === 'rejected' && result.reason instanceof ConflictError,
      ).length,
      1,
    );
    const afterRelease = await client.productVariant.findUnique({
      where: { id: variantTarget.variantId },
      select: { reservedQuantity: true },
    });
    assert.equal(afterRelease?.reservedQuantity, 2);

    // Concurrent sale conversions cannot oversell reserved stock.
    const saleResults = await Promise.allSettled([
      service.convertSale(variantTarget, 2),
      service.convertSale(variantTarget, 2),
    ]);
    assert.equal(saleResults.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(
      saleResults.filter(
        (result) => result.status === 'rejected' && result.reason instanceof ConflictError,
      ).length,
      1,
    );
    const afterSale = await client.productVariant.findUnique({
      where: { id: variantTarget.variantId },
      select: { inventoryQuantity: true, reservedQuantity: true },
    });
    assert.equal(afterSale?.inventoryQuantity, 8);
    assert.equal(afterSale?.reservedQuantity, 0);

    // The low-stock listing includes the simple product with low stock after the changes.
    const lowStock = await service.listLowStock();
    assert.ok(lowStock.some((item) => item.productId === simpleTarget.productId));
  },
);
