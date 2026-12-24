import { z } from 'zod';
import { MIN_PRODUCT_PRICE_USD } from '@arafat/shared';

const MIN_PRICE_CENTS = MIN_PRODUCT_PRICE_USD * 100;

const optionValueSchema = z.object({
  attributeId: z.string().trim().min(1, 'Attribute identifier is required.'),
  attributeValueId: z.string().trim().min(1, 'Attribute value identifier is required.'),
});

const availabilityModeSchema = z.enum(['AUTO', 'PREORDER', 'DISCONTINUED']);

export const createVariantSchema = z
  .object({
    sku: z.string().trim().min(1, 'SKU is required.').max(64, 'SKU must be at most 64 characters.'),
    name: z.string().trim().min(1, 'Variant name is required.').max(200).optional(),
    priceCents: z
      .number()
      .int('Price must be an integer.')
      .min(MIN_PRICE_CENTS, `Price must be at least ${MIN_PRICE_CENTS} cents.`)
      .max(100_000_000),
    salePriceCents: z
      .number()
      .int('Sale price must be an integer.')
      .min(MIN_PRICE_CENTS)
      .max(100_000_000)
      .optional(),
    inventoryQuantity: z
      .number()
      .int('Inventory quantity must be an integer.')
      .min(0, 'Inventory quantity cannot be negative.')
      .optional(),
    lowStockThreshold: z
      .number()
      .int('Low-stock threshold must be an integer.')
      .min(0, 'Low-stock threshold cannot be negative.')
      .optional(),
    availabilityMode: availabilityModeSchema.optional(),
    sortOrder: z.number().int('Sort order must be an integer.').optional(),
    isActive: z.boolean().optional(),
    optionValues: z.array(optionValueSchema).min(1, 'At least one option value is required.'),
  })
  .strict();

export const updateVariantSchema = z
  .object({
    sku: z.string().trim().min(1, 'SKU is required.').max(64).optional(),
    name: z.string().trim().min(1).max(200).nullable().optional(),
    priceCents: z
      .number()
      .int('Price must be an integer.')
      .min(MIN_PRICE_CENTS)
      .max(100_000_000)
      .optional(),
    salePriceCents: z
      .number()
      .int('Sale price must be an integer.')
      .min(MIN_PRICE_CENTS)
      .max(100_000_000)
      .nullable()
      .optional(),
    lowStockThreshold: z
      .number()
      .int('Low-stock threshold must be an integer.')
      .min(0)
      .optional(),
    availabilityMode: availabilityModeSchema.optional(),
    sortOrder: z.number().int('Sort order must be an integer.').optional(),
    isActive: z.boolean().optional(),
    optionValues: z.array(optionValueSchema).min(1).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({ code: 'custom', message: 'Variant update must include at least one field.' });
    }
  });
