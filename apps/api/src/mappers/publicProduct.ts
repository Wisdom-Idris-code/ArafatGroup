import type { AvailabilityMode, DerivedAvailability, PublicStock } from '@arafat/shared';
import { availableQuantity, deriveAvailability, deriveProductAvailability, effectivePriceCents } from '../lib/catalogue.js';

export type PublicProductImage = {
  cloudinaryPublicId: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

export type PublicCategoryRef = {
  id: string;
  name: string;
  slug: string;
};

export type PublicProductVariant = {
  id: string;
  sku: string;
  name: string | null;
  priceCents: number;
  salePriceCents: number | null;
  effectivePriceCents: number;
  stock: PublicStock;
  availability: DerivedAvailability;
  isActive: boolean;
  sortOrder: number;
  optionValues: { attributeId: string; attributeValueId: string }[];
};

export type PublicPriceRange = {
  minCents: number;
  maxCents: number;
} | null;

export type PublicProductListItem = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  type: 'SIMPLE' | 'VARIANT';
  priceRange: PublicPriceRange;
  availability: DerivedAvailability;
  isFeatured: boolean;
  primaryImage: PublicProductImage | null;
  category: PublicCategoryRef;
  createdAt: Date;
};

export type PublicProductDetail = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: 'SIMPLE' | 'VARIANT';
  priceRange: PublicPriceRange;
  availability: DerivedAvailability;
  isFeatured: boolean;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  attributes: { attributeId: string; value: string }[];
  category: PublicCategoryRef;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicProductRow = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: 'SIMPLE' | 'VARIANT';
  sku: string | null;
  priceCents: number | null;
  salePriceCents: number | null;
  inventoryQuantity: number | null;
  reservedQuantity: number | null;
  lowStockThreshold: number | null;
  availabilityMode: AvailabilityMode;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
  category: PublicCategoryRef;
  images: {
    cloudinaryPublicId: string;
    alt: string | null;
    width: number | null;
    height: number | null;
    format: string | null;
    sortOrder: number;
    isPrimary: boolean;
    variantId: string | null;
  }[];
  variants: {
    id: string;
    sku: string;
    name: string | null;
    priceCents: number;
    salePriceCents: number | null;
    inventoryQuantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
    availabilityMode: AvailabilityMode;
    isActive: boolean;
    sortOrder: number;
    optionValues: { attributeId: string; attributeValueId: string }[];
  }[];
  attributes: { attributeId: string; value: string }[];
};

export function toPublicStock(
  inventoryQuantity: number,
  reservedQuantity: number,
  lowStockThreshold: number,
  availabilityMode: AvailabilityMode,
): PublicStock {
  return {
    availableQuantity: availableQuantity(inventoryQuantity, reservedQuantity),
    availabilityMode,
    availability: deriveAvailability({
      inventoryQuantity,
      reservedQuantity,
      lowStockThreshold,
      availabilityMode,
    }),
  };
}

export function toPublicProductImage(image: PublicProductRow['images'][number]): PublicProductImage {
  return {
    cloudinaryPublicId: image.cloudinaryPublicId,
    alt: image.alt,
    width: image.width,
    height: image.height,
    format: image.format,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
  };
}

export function toPublicProductListItem(row: PublicProductRow): PublicProductListItem {
  const activeVariants = row.variants.filter((variant) => variant.isActive);
  const priceRange = computePriceRange(row, activeVariants);

  const availability =
    row.type === 'SIMPLE'
      ? deriveAvailability({
          inventoryQuantity: row.inventoryQuantity ?? 0,
          reservedQuantity: row.reservedQuantity ?? 0,
          lowStockThreshold: row.lowStockThreshold ?? 0,
          availabilityMode: row.availabilityMode,
        })
      : deriveProductAvailability(activeVariants.map((variant) =>
          deriveAvailability({
            inventoryQuantity: variant.inventoryQuantity,
            reservedQuantity: variant.reservedQuantity,
            lowStockThreshold: variant.lowStockThreshold,
            availabilityMode: variant.availabilityMode,
          }),
        ));

  const primaryImage =
    row.images
      .filter((image) => image.variantId === null)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)[0] ?? null;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    type: row.type,
    priceRange,
    availability,
    isFeatured: row.isFeatured,
    primaryImage: primaryImage ? toPublicProductImage(primaryImage) : null,
    category: row.category,
    createdAt: row.createdAt,
  };
}

export function toPublicProductDetail(row: PublicProductRow): PublicProductDetail {
  const activeVariants = row.variants.filter((variant) => variant.isActive);
  const priceRange = computePriceRange(row, activeVariants);

  const availability =
    row.type === 'SIMPLE'
      ? deriveAvailability({
          inventoryQuantity: row.inventoryQuantity ?? 0,
          reservedQuantity: row.reservedQuantity ?? 0,
          lowStockThreshold: row.lowStockThreshold ?? 0,
          availabilityMode: row.availabilityMode,
        })
      : deriveProductAvailability(activeVariants.map((variant) =>
          deriveAvailability({
            inventoryQuantity: variant.inventoryQuantity,
            reservedQuantity: variant.reservedQuantity,
            lowStockThreshold: variant.lowStockThreshold,
            availabilityMode: variant.availabilityMode,
          }),
        ));

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    description: row.description,
    type: row.type,
    priceRange,
    availability,
    isFeatured: row.isFeatured,
    images: row.images
      .filter((image) => image.variantId === null)
      .sort((a, b) => a.sortOrder - b.sortOrder || (a.isPrimary ? -1 : 1))
      .map(toPublicProductImage),
    variants: activeVariants
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
      .map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        name: variant.name,
        priceCents: variant.priceCents,
        salePriceCents: variant.salePriceCents,
        effectivePriceCents: effectivePriceCents(variant.priceCents, variant.salePriceCents),
        stock: toPublicStock(
          variant.inventoryQuantity,
          variant.reservedQuantity,
          variant.lowStockThreshold,
          variant.availabilityMode,
        ),
        availability: deriveAvailability({
          inventoryQuantity: variant.inventoryQuantity,
          reservedQuantity: variant.reservedQuantity,
          lowStockThreshold: variant.lowStockThreshold,
          availabilityMode: variant.availabilityMode,
        }),
        isActive: variant.isActive,
        sortOrder: variant.sortOrder,
        optionValues: variant.optionValues,
      })),
    attributes: row.attributes,
    category: row.category,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function computePriceRange(
  row: PublicProductRow,
  activeVariants: PublicProductRow['variants'],
): PublicPriceRange {
  if (row.type === 'SIMPLE') {
    if (row.priceCents == null) return null;
    const effective = effectivePriceCents(row.priceCents, row.salePriceCents);
    return { minCents: effective, maxCents: effective };
  }
  if (activeVariants.length === 0) return null;
  const prices = activeVariants.map((variant) =>
    effectivePriceCents(variant.priceCents, variant.salePriceCents),
  );
  return { minCents: Math.min(...prices), maxCents: Math.max(...prices) };
}