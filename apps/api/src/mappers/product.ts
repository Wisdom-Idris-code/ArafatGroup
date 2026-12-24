import { toAdminStock, type AdminStock } from './stock.js';

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: 'SIMPLE' | 'VARIANT';
  sku: string | null;
  skuOwnerType: 'PRODUCT' | 'VARIANT' | null;
  priceCents: number | null;
  salePriceCents: number | null;
  inventoryQuantity: number | null;
  reservedQuantity: number | null;
  availableQuantity: number | null;
  lowStockThreshold: number | null;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  availability: AdminStock['availability'] | null;
  isLowStock: boolean | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  publishedAt: Date | null;
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  weightGrams: number | null;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: 'SIMPLE' | 'VARIANT';
  sku: string | null;
  skuOwnerType: 'PRODUCT' | 'VARIANT' | null;
  priceCents: number | null;
  salePriceCents: number | null;
  inventoryQuantity: number | null;
  reservedQuantity: number | null;
  lowStockThreshold: number | null;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  publishedAt: Date | null;
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  weightGrams: number | null;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export function toAdminProduct(row: AdminProductRow): AdminProduct {
  const stock =
    row.type === 'SIMPLE' && row.inventoryQuantity != null && row.reservedQuantity != null && row.lowStockThreshold != null
      ? toAdminStock({
          inventoryQuantity: row.inventoryQuantity,
          reservedQuantity: row.reservedQuantity,
          lowStockThreshold: row.lowStockThreshold,
          availabilityMode: row.availabilityMode,
        })
      : null;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    description: row.description,
    type: row.type,
    sku: row.sku,
    skuOwnerType: row.skuOwnerType,
    priceCents: row.priceCents,
    salePriceCents: row.salePriceCents,
    inventoryQuantity: row.inventoryQuantity,
    reservedQuantity: row.reservedQuantity,
    availableQuantity: stock?.availableQuantity ?? null,
    lowStockThreshold: row.lowStockThreshold,
    availabilityMode: row.availabilityMode,
    availability: stock?.availability ?? null,
    isLowStock: stock?.isLowStock ?? null,
    status: row.status,
    isFeatured: row.isFeatured,
    publishedAt: row.publishedAt,
    widthMm: row.widthMm,
    heightMm: row.heightMm,
    depthMm: row.depthMm,
    weightGrams: row.weightGrams,
    categoryId: row.categoryId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}
