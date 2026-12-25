import { z } from 'zod';

export const addCartItemSchema = z
  .object({
    productId: z.string().trim().min(1).max(64),
    variantId: z.string().trim().min(1).max(64).nullable().optional(),
    quantity: z.number().int().min(1).max(100),
  })
  .strict();

export const updateCartItemSchema = z
  .object({
    quantity: z.number().int().min(1).max(100),
  })
  .strict();

export const cartItemParamsSchema = z.object({
  itemId: z.string().trim().min(1).max(64),
});
