export type AvailabilityMode = 'AUTO' | 'PREORDER' | 'DISCONTINUED';

export type DerivedAvailability =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'PREORDER'
  | 'DISCONTINUED';

/**
 * Public stock shape. It never contains reservedQuantity,
 * inventoryQuantity or lowStockThreshold.
 */
export type PublicStock = {
  availableQuantity: number;
  availabilityMode: AvailabilityMode;
  availability: DerivedAvailability;
};
