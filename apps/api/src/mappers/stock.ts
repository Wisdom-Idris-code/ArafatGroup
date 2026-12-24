import type { AvailabilityMode, DerivedAvailability } from '@arafat/shared';
import { availableQuantity, deriveAvailability, isLowStock } from '../lib/catalogue.js';

/** Admin stock shape. It includes the server-managed stock fields. */
export type AdminStock = {
  inventoryQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  availabilityMode: AvailabilityMode;
  availability: DerivedAvailability;
  isLowStock: boolean;
};

/** Stored stock fields needed to build the admin stock shape. */
export type AdminStockFields = {
  inventoryQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  availabilityMode: AvailabilityMode;
};

export function toAdminStock(fields: AdminStockFields): AdminStock {
  const input = {
    inventoryQuantity: fields.inventoryQuantity,
    reservedQuantity: fields.reservedQuantity,
    lowStockThreshold: fields.lowStockThreshold,
    availabilityMode: fields.availabilityMode,
  };
  return {
    inventoryQuantity: fields.inventoryQuantity,
    reservedQuantity: fields.reservedQuantity,
    availableQuantity: availableQuantity(fields.inventoryQuantity, fields.reservedQuantity),
    lowStockThreshold: fields.lowStockThreshold,
    availabilityMode: fields.availabilityMode,
    availability: deriveAvailability(input),
    isLowStock: isLowStock(input),
  };
}
