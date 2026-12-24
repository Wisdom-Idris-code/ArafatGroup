import { toAdminStock, type AdminStock } from './stock.js';

export type AdminProductVariantOptionValue = {
  attributeId: string;
  attributeValueId: string;
};

export type AdminProductVariant = {
  id: string;
  productId: string;
  sku: string;
  name: string | null;
  priceCents: number;
  salePriceCents: number | null;
  inventoryQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  availability: AdminStock['availability'];
  isLowStock: boolean;
  optionSignature: string;
  optionValues: AdminProductVariantOptionValue[];
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type AdminProductVariantRow = {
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

export function toAdminProductVariant(row: AdminProductVariantRow): AdminProductVariant {
  const stock = toAdminStock({
    inventoryQuantity: row.inventoryQuantity,
    reservedQuantity: row.reservedQuantity,
    lowStockThreshold: row.lowStockThreshold,
    availabilityMode: row.availabilityMode,
  });
  return {
    id: row.id,
    productId: row.productId,
    sku: row.sku,
    name: row.name,
    priceCents: row.priceCents,
    salePriceCents: row.salePriceCents,
    inventoryQuantity: row.inventoryQuantity,
    reservedQuantity: row.reservedQuantity,
    availableQuantity: stock.availableQuantity,
    lowStockThreshold: row.lowStockThreshold,
    availabilityMode: row.availabilityMode,
    availability: stock.availability,
    isLowStock: stock.isLowStock,
    optionSignature: row.optionSignature,
    optionValues: row.optionValues.map((value) => ({
      attributeId: value.attributeId,
      attributeValueId: value.attributeValueId,
    })),
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}
