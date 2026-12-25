import { z } from 'zod';

const addressSchema = z
  .object({
    line1: z.string().trim().min(1).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(1).max(120),
    region: z.string().trim().max(120).optional(),
    postalCode: z.string().trim().max(30).optional(),
    country: z.string().trim().min(1).max(120),
  })
  .strict();

export const createOrderSchema = z
  .object({
    contactEmail: z.string().trim().email('A valid email is required.').max(255),
    contactPhone: z.string().trim().min(3).max(40).optional(),
    shippingAddress: addressSchema,
    billingAddress: addressSchema.optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const adminOrderListQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    q: z.string().trim().max(200).optional(),
    status: z
      .enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
      .optional(),
    paymentStatus: z
      .enum(['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'])
      .optional(),
  })
  .strict();

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

export const orderIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
});
