import type { Prisma } from '../../../generated/prisma/client.js';
import type { AvailabilityMode } from '@arafat/shared';
import { effectivePriceCents } from '../../lib/catalogue.js';
import { UnprocessableError } from '../../lib/errors.js';

export type LineSnapshot = {
  productId: string;
  productSlug: string;
  productName: string;
  productType: 'SIMPLE' | 'VARIANT';
  variantId: string | null;
  variantName: string | null;
  sku: string;
  imagePublicId: string | null;
  unitPriceCents: number;
  availabilityMode: AvailabilityMode;
  availableQuantity: number;
  isValid: boolean;
  reason: string | null;
};

/**
 * Loads the current, server-side truth for one cart/order line.
 * Prices, names, SKUs and stock always come from the database, never the client.
 * The caller owns the transaction.
 */
export async function getLineSnapshotInTx(
  tx: Prisma.TransactionClient,
  productId: string,
  variantId: string | null,
): Promise<LineSnapshot> {
  const product = await tx.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
      sku: true,
      priceCents: true,
      salePriceCents: true,
      inventoryQuantity: true,
      reservedQuantity: true,
      lowStockThreshold: true,
      availabilityMode: true,
      status: true,
      deletedAt: true,
      category: { select: { isActive: true, deletedAt: true } },
      images: {
        where: { variantId: null },
        select: { cloudinaryPublicId: true, sortOrder: true, isPrimary: true },
      },
      variants: {
        where: { id: variantId ?? '__none__' },
        select: {
          id: true,
          productId: true,
          sku: true,
          name: true,
          priceCents: true,
          salePriceCents: true,
          inventoryQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          availabilityMode: true,
          isActive: true,
          deletedAt: true,
          images: {
            select: { cloudinaryPublicId: true, sortOrder: true, isPrimary: true },
          },
        },
      },
    },
  });

  if (!product) {
    return invalid(productId, variantId, 'Product not found.');
  }

  const primaryImage =
    [...product.images].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder,
    )[0]?.cloudinaryPublicId ??
    product.variants
      .flatMap((variant) => variant.images)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)[0]
      ?.cloudinaryPublicId ??
    null;

  const base = {
    productId: product.id,
    productSlug: product.slug,
    productName: product.name,
    productType: product.type,
    sku: product.sku ?? '',
    imagePublicId: primaryImage,
  };

  const productAvailable =
    product.status === 'PUBLISHED' &&
    product.deletedAt === null &&
    product.category.isActive &&
    product.category.deletedAt === null;

  if (!productAvailable) {
    return {
      ...base,
      variantId: variantId,
      variantName: null,
      unitPriceCents: 0,
      availabilityMode: product.availabilityMode,
      availableQuantity: 0,
      isValid: false,
      reason: 'Product is not available.',
    };
  }

  if (product.type === 'SIMPLE') {
    if (variantId !== null) {
      return {
        ...base,
        variantId,
        variantName: null,
        unitPriceCents: 0,
        availabilityMode: product.availabilityMode,
        availableQuantity: 0,
        isValid: false,
        reason: 'Selected variant does not belong to this product.',
      };
    }
    if (product.priceCents == null) {
      return {
        ...base,
        variantId: null,
        variantName: null,
        unitPriceCents: 0,
        availabilityMode: product.availabilityMode,
        availableQuantity: 0,
        isValid: false,
        reason: 'Product has no price.',
      };
    }
    if (product.availabilityMode === 'DISCONTINUED') {
      return {
        ...base,
        variantId: null,
        variantName: null,
        sku: product.sku ?? '',
        unitPriceCents: effectivePriceCents(product.priceCents, product.salePriceCents),
        availabilityMode: product.availabilityMode,
        availableQuantity: 0,
        isValid: false,
        reason: 'Product is not available.',
      };
    }
    return {
      ...base,
      variantId: null,
      variantName: null,
      sku: product.sku ?? '',
      unitPriceCents: effectivePriceCents(product.priceCents, product.salePriceCents),
      availabilityMode: product.availabilityMode,
      availableQuantity: Math.max(
        0,
        (product.inventoryQuantity ?? 0) - (product.reservedQuantity ?? 0),
      ),
      isValid: true,
      reason: null,
    };
  }

  // VARIANT product.
  if (variantId === null) {
    return {
      ...base,
      variantId: null,
      variantName: null,
      unitPriceCents: 0,
      availabilityMode: product.availabilityMode,
      availableQuantity: 0,
      isValid: false,
      reason: 'Select a product variant.',
    };
  }
  const variant = product.variants[0];
  if (
    !variant ||
    variant.productId !== product.id ||
    !variant.isActive ||
    variant.deletedAt !== null
  ) {
    return {
      ...base,
      variantId,
      variantName: null,
      unitPriceCents: 0,
      availabilityMode: product.availabilityMode,
      availableQuantity: 0,
      isValid: false,
      reason: 'Selected variant is not available.',
    };
  }
  const variantPrice = effectivePriceCents(variant.priceCents, variant.salePriceCents);
  if (variant.availabilityMode === 'DISCONTINUED') {
    return {
      ...base,
      variantId,
      variantName: variant.name,
      sku: variant.sku,
      unitPriceCents: variantPrice,
      availabilityMode: variant.availabilityMode,
      availableQuantity: 0,
      isValid: false,
      reason: 'Selected variant is not available.',
    };
  }
  return {
    ...base,
    variantId,
    variantName: variant.name,
    sku: variant.sku,
    unitPriceCents: variantPrice,
    availabilityMode: variant.availabilityMode,
    availableQuantity: Math.max(0, variant.inventoryQuantity - variant.reservedQuantity),
    isValid: true,
    reason: null,
  };
}

function invalid(productId: string, variantId: string | null, reason: string): LineSnapshot {
  return {
    productId,
    productSlug: '',
    productName: '',
    productType: 'SIMPLE',
    variantId,
    variantName: null,
    sku: '',
    imagePublicId: null,
    unitPriceCents: 0,
    availabilityMode: 'AUTO',
    availableQuantity: 0,
    isValid: false,
    reason,
  };
}

/** Throws when the line is unavailable or has too little stock for the quantity. */
export function assertLinePurchasable(snapshot: LineSnapshot, quantity: number): void {
  if (!snapshot.isValid) {
    throw new UnprocessableError(snapshot.reason ?? 'Product is not available.');
  }
  if (snapshot.availabilityMode !== 'PREORDER' && snapshot.availableQuantity < quantity) {
    throw new UnprocessableError('Not enough stock available.');
  }
}

/** Deterministic lock key for cart mutations. */
export function cartLockKey(owner: {
  customerId?: string | null;
  guestTokenHash?: string | null;
}): string {
  return owner.customerId ? `cart:customer:${owner.customerId}` : `cart:guest:${owner.guestTokenHash}`;
}

export async function acquireCartLockInTx(
  tx: Prisma.TransactionClient,
  key: string,
): Promise<void> {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
}
