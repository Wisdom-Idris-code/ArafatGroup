import type { AvailabilityMode, DerivedAvailability } from '@arafat/shared';

/** Returns the selling price in cents. The sale price wins when it is set. */
export const effectivePriceCents = (priceCents: number, salePriceCents?: number | null): number =>
  salePriceCents ?? priceCents;

export type OptionValuePair = {
  attributeId: string;
  attributeValueId: string;
};

/** Builds the canonical option signature from sorted pairs. */
export const optionSignature = (optionValues: ReadonlyArray<OptionValuePair>): string =>
  optionValues
    .map((optionValue) => `${optionValue.attributeId}=${optionValue.attributeValueId}`)
    .sort()
    .join('|');

export type StockAvailabilityInput = {
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: AvailabilityMode;
};

/** Returns the sellable quantity. It is never negative. */
export const availableQuantity = (inventoryQuantity: number, reservedQuantity: number): number =>
  Math.max(0, inventoryQuantity - reservedQuantity);

/** Returns true when the available quantity is at or below the low-stock threshold. */
export const isLowStock = (input: StockAvailabilityInput): boolean =>
  availableQuantity(input.inventoryQuantity, input.reservedQuantity) <= input.lowStockThreshold;

/** Derives availability for one stock target: a SIMPLE product or a variant. */
export const deriveAvailability = (input: StockAvailabilityInput): DerivedAvailability => {
  if (input.availabilityMode === 'DISCONTINUED') {
    return 'DISCONTINUED';
  }
  if (input.availabilityMode === 'PREORDER') {
    return 'PREORDER';
  }
  const available = availableQuantity(input.inventoryQuantity, input.reservedQuantity);
  if (available <= 0) {
    return 'OUT_OF_STOCK';
  }
  if (available <= input.lowStockThreshold) {
    return 'LOW_STOCK';
  }
  return 'IN_STOCK';
};

const AVAILABILITY_RANK: Record<DerivedAvailability, number> = {
  IN_STOCK: 0,
  LOW_STOCK: 1,
  PREORDER: 2,
  OUT_OF_STOCK: 3,
  DISCONTINUED: 4,
};

/**
 * Derives product availability from active variant availability.
 * A product with no active variants is OUT_OF_STOCK.
 */
export const deriveProductAvailability = (
  variantAvailabilities: ReadonlyArray<DerivedAvailability>,
): DerivedAvailability => {
  if (variantAvailabilities.length === 0) {
    return 'OUT_OF_STOCK';
  }
  const nonDiscontinued = variantAvailabilities.filter(
    (availability) => availability !== 'DISCONTINUED',
  );
  if (nonDiscontinued.length === 0) {
    return 'DISCONTINUED';
  }
  let best = nonDiscontinued[0] as DerivedAvailability;
  for (const availability of nonDiscontinued) {
    if (AVAILABILITY_RANK[availability] < AVAILABILITY_RANK[best]) {
      best = availability;
    }
  }
  return best;
};

export type PriceRange = {
  minCents: number;
  maxCents: number;
};

export type PriceRangeFilter = {
  minCents?: number | null;
  maxCents?: number | null;
};

/**
 * Returns true when the product price range overlaps the requested range.
 * A null product range never matches. Filter bounds are inclusive.
 */
export const priceRangesOverlap = (
  range: PriceRange | null | undefined,
  filter: PriceRangeFilter,
): boolean => {
  if (!range) {
    return false;
  }
  if (filter.minCents != null && range.maxCents < filter.minCents) {
    return false;
  }
  if (filter.maxCents != null && range.minCents > filter.maxCents) {
    return false;
  }
  return true;
};
