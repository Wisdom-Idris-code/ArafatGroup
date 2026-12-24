import type { AdminStock } from './stock.js';

export type InventoryTargetTypeValue = 'SIMPLE' | 'VARIANT';
export type InventoryBucketValue = 'ON_HAND' | 'RESERVED';
export type InventoryReasonValue =
  | 'OPENING_STOCK'
  | 'RESTOCK'
  | 'SALE'
  | 'ADJUSTMENT'
  | 'CORRECTION'
  | 'RESERVATION'
  | 'RELEASE';

/** Admin inventory movement row for the movement listing endpoints. */
export type AdminInventoryMovement = {
  id: string;
  productId: string | null;
  variantId: string | null;
  targetType: InventoryTargetTypeValue;
  bucket: InventoryBucketValue;
  delta: number;
  reason: InventoryReasonValue;
  correctsMovementId: string | null;
  note: string | null;
  createdAt: Date;
  createdBy: string | null;
};

/** One low-stock item: a SIMPLE product or one active variant. */
export type AdminLowStockItem = {
  targetType: InventoryTargetTypeValue;
  productId: string;
  variantId: string | null;
  name: string;
  sku: string | null;
  stock: AdminStock;
};

export function toAdminInventoryMovement(
  row: AdminInventoryMovement,
): AdminInventoryMovement {
  return {
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    targetType: row.targetType,
    bucket: row.bucket,
    delta: row.delta,
    reason: row.reason,
    correctsMovementId: row.correctsMovementId,
    note: row.note,
    createdAt: row.createdAt,
    createdBy: row.createdBy,
  };
}
