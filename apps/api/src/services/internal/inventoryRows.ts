import type { AvailabilityMode, Prisma } from '../../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';

/** One stock target: a SIMPLE product or one product variant. */
export type InventoryTarget =
  | { targetType: 'SIMPLE'; productId: string }
  | { targetType: 'VARIANT'; variantId: string };

/** Stock row fields returned after the row lock is taken. */
export type LockedStockRow = {
  id: string;
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: AvailabilityMode;
};

async function assertTargetExistsInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
): Promise<void> {
  if (target.targetType === 'SIMPLE') {
    const product = await tx.product.findUnique({
      where: { id: target.productId },
      select: { id: true, type: true },
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }
    if (product.type !== 'SIMPLE') {
      throw new ConflictError('Stock for a VARIANT product is tracked on each variant.');
    }
    return;
  }

  const variant = await tx.productVariant.findUnique({
    where: { id: target.variantId },
    select: { id: true },
  });
  if (!variant) {
    throw new NotFoundError('Variant not found.');
  }
}

/**
 * Locks the stock row for a target in the caller's transaction and returns the
 * current quantity fields. The caller owns the transaction.
 */
export async function lockStockRowInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
): Promise<LockedStockRow> {
  await assertTargetExistsInTx(tx, target);

  const rows =
    target.targetType === 'SIMPLE'
      ? await tx.$queryRaw<LockedStockRow[]>`
          SELECT "id", "inventoryQuantity", "reservedQuantity", "lowStockThreshold", "availabilityMode"
          FROM "Product"
          WHERE "id" = ${target.productId}
          FOR UPDATE
        `
      : await tx.$queryRaw<LockedStockRow[]>`
          SELECT "id", "inventoryQuantity", "reservedQuantity", "lowStockThreshold", "availabilityMode"
          FROM "ProductVariant"
          WHERE "id" = ${target.variantId}
          FOR UPDATE
        `;

  const row = rows[0];
  if (!row) {
    throw new NotFoundError('Stock target not found.');
  }
  return row;
}

/**
 * Writes one ON_HAND OPENING_STOCK movement when the opening quantity is
 * greater than zero. Zero or negative quantities write no movement.
 * This helper never opens a transaction.
 */
export async function writeOpeningStockInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
  quantity: number,
): Promise<void> {
  if (quantity <= 0) {
    return;
  }

  if (target.targetType === 'SIMPLE') {
    await tx.inventoryMovement.create({
      data: {
        productId: target.productId,
        variantId: null,
        targetType: 'SIMPLE',
        bucket: 'ON_HAND',
        delta: quantity,
        reason: 'OPENING_STOCK',
      },
    });
    return;
  }

  await tx.inventoryMovement.create({
    data: {
      productId: null,
      variantId: target.variantId,
      targetType: 'VARIANT',
      bucket: 'ON_HAND',
      delta: quantity,
      reason: 'OPENING_STOCK',
    },
  });
}
