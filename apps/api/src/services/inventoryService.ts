import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { BadRequestError, ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import {
  toAdminInventoryMovement,
  type AdminInventoryMovement,
  type AdminLowStockItem,
} from '../mappers/inventory.js';
import { toAdminStock, type AdminStock } from '../mappers/stock.js';
import {
  lockStockRowInTx,
  type InventoryTarget,
} from './internal/inventoryRows.js';

export type StockAdjustmentReason = 'RESTOCK' | 'ADJUSTMENT' | 'CORRECTION';

export type StockAdjustmentInput = {
  delta: number;
  reason: StockAdjustmentReason;
  correctsMovementId?: string;
  note?: string;
};

const movementSelect = {
  id: true,
  productId: true,
  variantId: true,
  targetType: true,
  bucket: true,
  delta: true,
  reason: true,
  correctsMovementId: true,
  note: true,
  createdAt: true,
  createdBy: true,
} satisfies Prisma.InventoryMovementSelect;

const lowStockProductSelect = {
  id: true,
  name: true,
  sku: true,
  inventoryQuantity: true,
  reservedQuantity: true,
  lowStockThreshold: true,
  availabilityMode: true,
} satisfies Prisma.ProductSelect;

const lowStockVariantSelect = {
  id: true,
  productId: true,
  name: true,
  sku: true,
  inventoryQuantity: true,
  reservedQuantity: true,
  lowStockThreshold: true,
  availabilityMode: true,
  product: { select: { name: true } },
} satisfies Prisma.ProductVariantSelect;

/**
 * Inventory service: stock adjustments, compensating corrections, reserve,
 * release, sale conversion and read-only inventory listings. Each write
 * method owns one transaction. Listing queries run directly through Prisma
 * without a transaction. Inventory routes are admin routes and are added in
 * Step 14.
 */
export class InventoryService {
  constructor(private readonly prisma: PrismaClient) {}

  async adjustStock(
    target: InventoryTarget,
    input: StockAdjustmentInput,
  ): Promise<AdminStock> {
    assertAdjustmentInput(input);

    return this.prisma.$transaction(async (tx) => {
      const locked = await lockStockRowInTx(tx, target);

      let correctsMovementId: string | null = null;
      if (input.reason === 'CORRECTION') {
        correctsMovementId = await resolveCorrectionInTx(
          tx,
          target,
          input.correctsMovementId as string,
        );
      }

      const updatedRows = await applyOnHandDeltaInTx(tx, target, input.delta);
      if (updatedRows === 0) {
        throw new ConflictError(
          'Stock adjustment would make stock negative or below reserved stock.',
        );
      }

      await writeMovementInTx(tx, target, {
        bucket: 'ON_HAND',
        delta: input.delta,
        reason: input.reason,
        correctsMovementId,
        note: input.note,
      });

      return toAdminStock({
        inventoryQuantity: locked.inventoryQuantity + input.delta,
        reservedQuantity: locked.reservedQuantity,
        lowStockThreshold: locked.lowStockThreshold,
        availabilityMode: locked.availabilityMode,
      });
    });
  }

  async reserveStock(target: InventoryTarget, quantity: number): Promise<AdminStock> {
    assertPositiveQuantity(quantity);

    return this.prisma.$transaction(async (tx) => {
      const locked = await lockStockRowInTx(tx, target);

      const updatedRows =
        target.targetType === 'SIMPLE'
          ? await tx.$executeRaw`
              UPDATE "Product"
              SET "reservedQuantity" = "reservedQuantity" + ${quantity}, "updatedAt" = NOW()
              WHERE "id" = ${target.productId}
                AND "inventoryQuantity" - "reservedQuantity" >= ${quantity}
            `
          : await tx.$executeRaw`
              UPDATE "ProductVariant"
              SET "reservedQuantity" = "reservedQuantity" + ${quantity}, "updatedAt" = NOW()
              WHERE "id" = ${target.variantId}
                AND "inventoryQuantity" - "reservedQuantity" >= ${quantity}
            `;
      if (updatedRows === 0) {
        throw new ConflictError('Not enough available stock to reserve.');
      }

      await writeMovementInTx(tx, target, {
        bucket: 'RESERVED',
        delta: quantity,
        reason: 'RESERVATION',
      });

      return toAdminStock({
        inventoryQuantity: locked.inventoryQuantity,
        reservedQuantity: locked.reservedQuantity + quantity,
        lowStockThreshold: locked.lowStockThreshold,
        availabilityMode: locked.availabilityMode,
      });
    });
  }

  async releaseStock(target: InventoryTarget, quantity: number): Promise<AdminStock> {
    assertPositiveQuantity(quantity);

    return this.prisma.$transaction(async (tx) => {
      const locked = await lockStockRowInTx(tx, target);

      const updatedRows =
        target.targetType === 'SIMPLE'
          ? await tx.$executeRaw`
              UPDATE "Product"
              SET "reservedQuantity" = "reservedQuantity" - ${quantity}, "updatedAt" = NOW()
              WHERE "id" = ${target.productId}
                AND "reservedQuantity" >= ${quantity}
            `
          : await tx.$executeRaw`
              UPDATE "ProductVariant"
              SET "reservedQuantity" = "reservedQuantity" - ${quantity}, "updatedAt" = NOW()
              WHERE "id" = ${target.variantId}
                AND "reservedQuantity" >= ${quantity}
            `;
      if (updatedRows === 0) {
        throw new ConflictError('Not enough reserved stock to release.');
      }

      await writeMovementInTx(tx, target, {
        bucket: 'RESERVED',
        delta: -quantity,
        reason: 'RELEASE',
      });

      return toAdminStock({
        inventoryQuantity: locked.inventoryQuantity,
        reservedQuantity: locked.reservedQuantity - quantity,
        lowStockThreshold: locked.lowStockThreshold,
        availabilityMode: locked.availabilityMode,
      });
    });
  }

  async convertSale(target: InventoryTarget, quantity: number): Promise<AdminStock> {
    assertPositiveQuantity(quantity);

    return this.prisma.$transaction(async (tx) => {
      const locked = await lockStockRowInTx(tx, target);

      const updatedRows =
        target.targetType === 'SIMPLE'
          ? await tx.$executeRaw`
              UPDATE "Product"
              SET "inventoryQuantity" = "inventoryQuantity" - ${quantity},
                  "reservedQuantity" = "reservedQuantity" - ${quantity},
                  "updatedAt" = NOW()
              WHERE "id" = ${target.productId}
                AND "inventoryQuantity" >= ${quantity}
                AND "reservedQuantity" >= ${quantity}
            `
          : await tx.$executeRaw`
              UPDATE "ProductVariant"
              SET "inventoryQuantity" = "inventoryQuantity" - ${quantity},
                  "reservedQuantity" = "reservedQuantity" - ${quantity},
                  "updatedAt" = NOW()
              WHERE "id" = ${target.variantId}
                AND "inventoryQuantity" >= ${quantity}
                AND "reservedQuantity" >= ${quantity}
            `;
      if (updatedRows === 0) {
        throw new ConflictError('Sale conversion conflicts with current stock.');
      }

      await writeMovementInTx(tx, target, {
        bucket: 'ON_HAND',
        delta: -quantity,
        reason: 'SALE',
      });
      await writeMovementInTx(tx, target, {
        bucket: 'RESERVED',
        delta: -quantity,
        reason: 'RELEASE',
      });

      return toAdminStock({
        inventoryQuantity: locked.inventoryQuantity - quantity,
        reservedQuantity: locked.reservedQuantity - quantity,
        lowStockThreshold: locked.lowStockThreshold,
        availabilityMode: locked.availabilityMode,
      });
    });
  }

  /** Read-only low-stock list. Runs directly through Prisma without a transaction. */
  async listLowStock(): Promise<AdminLowStockItem[]> {
    const [products, variants] = await Promise.all([
      this.prisma.product.findMany({
        where: { type: 'SIMPLE', deletedAt: null },
        select: lowStockProductSelect,
      }),
      this.prisma.productVariant.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          product: { type: 'VARIANT', deletedAt: null },
        },
        select: lowStockVariantSelect,
      }),
    ]);

    const items: AdminLowStockItem[] = [];

    for (const product of products) {
      const stock = toAdminStock({
        inventoryQuantity: product.inventoryQuantity ?? 0,
        reservedQuantity: product.reservedQuantity ?? 0,
        lowStockThreshold: product.lowStockThreshold ?? 0,
        availabilityMode: product.availabilityMode,
      });
      if (!stock.isLowStock) continue;
      items.push({
        targetType: 'SIMPLE',
        productId: product.id,
        variantId: null,
        name: product.name,
        sku: product.sku,
        stock,
      });
    }

    for (const variant of variants) {
      const stock = toAdminStock({
        inventoryQuantity: variant.inventoryQuantity,
        reservedQuantity: variant.reservedQuantity,
        lowStockThreshold: variant.lowStockThreshold,
        availabilityMode: variant.availabilityMode,
      });
      if (!stock.isLowStock) continue;
      items.push({
        targetType: 'VARIANT',
        productId: variant.productId,
        variantId: variant.id,
        name: variant.name ?? variant.product.name,
        sku: variant.sku,
        stock,
      });
    }

    return items.sort(
      (a, b) =>
        a.stock.availableQuantity - b.stock.availableQuantity ||
        a.targetType.localeCompare(b.targetType) ||
        (a.variantId ?? a.productId).localeCompare(b.variantId ?? b.productId),
    );
  }

  /** Read-only movement list for one simple product. No transaction. */
  async listProductMovements(productId: string): Promise<AdminInventoryMovement[]> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }
    const rows = await this.prisma.inventoryMovement.findMany({
      where: { productId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: movementSelect,
    });
    return rows.map(toAdminInventoryMovement);
  }

  /** Read-only movement list for one variant. No transaction. */
  async listVariantMovements(variantId: string): Promise<AdminInventoryMovement[]> {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    });
    if (!variant) {
      throw new NotFoundError('Variant not found.');
    }
    const rows = await this.prisma.inventoryMovement.findMany({
      where: { variantId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: movementSelect,
    });
    return rows.map(toAdminInventoryMovement);
  }
}

function assertAdjustmentInput(input: StockAdjustmentInput): void {
  if (!Number.isInteger(input.delta) || input.delta === 0) {
    throw new BadRequestError('Delta must be a non-zero integer.');
  }
  if (input.reason === 'CORRECTION') {
    if (input.correctsMovementId === undefined || input.correctsMovementId.trim().length === 0) {
      throw new BadRequestError('correctsMovementId is required for a correction.');
    }
    return;
  }
  if (input.correctsMovementId !== undefined) {
    throw new BadRequestError('correctsMovementId is only allowed for a correction.');
  }
}

function assertPositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new BadRequestError('Quantity must be a positive integer.');
  }
}

/**
 * Checks the referenced movement for a correction: it must exist, target the
 * same stock row and be on the ON_HAND bucket. Returns the movement id.
 */
async function resolveCorrectionInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
  movementId: string,
): Promise<string> {
  const movement = await tx.inventoryMovement.findUnique({
    where: { id: movementId },
    select: { id: true, productId: true, variantId: true, bucket: true },
  });
  if (!movement) {
    throw new NotFoundError('Movement not found.');
  }

  const sameTarget =
    target.targetType === 'SIMPLE'
      ? movement.productId === target.productId && movement.variantId === null
      : movement.variantId === target.variantId && movement.productId === null;
  if (!sameTarget) {
    throw new UnprocessableError('Correction movement targets another stock row.');
  }
  if (movement.bucket !== 'ON_HAND') {
    throw new UnprocessableError('Correction movement must be on the ON_HAND bucket.');
  }
  return movement.id;
}

/** Conditional on-hand update. Zero updated rows means a stock guard rejected it. */
async function applyOnHandDeltaInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
  delta: number,
): Promise<number> {
  if (target.targetType === 'SIMPLE') {
    return tx.$executeRaw`
      UPDATE "Product"
      SET "inventoryQuantity" = "inventoryQuantity" + ${delta}, "updatedAt" = NOW()
      WHERE "id" = ${target.productId}
        AND "inventoryQuantity" + ${delta} >= 0
        AND "inventoryQuantity" + ${delta} >= "reservedQuantity"
    `;
  }
  return tx.$executeRaw`
    UPDATE "ProductVariant"
    SET "inventoryQuantity" = "inventoryQuantity" + ${delta}, "updatedAt" = NOW()
    WHERE "id" = ${target.variantId}
      AND "inventoryQuantity" + ${delta} >= 0
      AND "inventoryQuantity" + ${delta} >= "reservedQuantity"
  `;
}

async function writeMovementInTx(
  tx: Prisma.TransactionClient,
  target: InventoryTarget,
  data: {
    bucket: 'ON_HAND' | 'RESERVED';
    delta: number;
    reason: StockAdjustmentReason | 'RESERVATION' | 'RELEASE' | 'SALE';
    correctsMovementId?: string | null;
    note?: string;
  },
): Promise<void> {
  await tx.inventoryMovement.create({
    data: {
      productId: target.targetType === 'SIMPLE' ? target.productId : null,
      variantId: target.targetType === 'VARIANT' ? target.variantId : null,
      targetType: target.targetType,
      bucket: data.bucket,
      delta: data.delta,
      reason: data.reason,
      correctsMovementId: data.correctsMovementId ?? null,
      note: data.note ?? null,
    },
  });
}
