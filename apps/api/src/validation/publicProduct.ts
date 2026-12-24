import { z } from 'zod';

const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'));

export const publicProductListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    sort: z.enum(['newest', 'price-asc', 'price-desc', 'featured']).optional(),
    category: z.string().trim().min(1).optional(),
    collection: z.string().trim().min(1).optional(),
    q: z.string().trim().min(1).optional(),
    minPriceCents: z.coerce.number().int().min(0).optional(),
    maxPriceCents: z.coerce.number().int().min(0).optional(),
    availability: z
      .union([z.string(), z.array(z.string())])
      .transform((value) => (Array.isArray(value) ? value : value.split(',').filter(Boolean)))
      .optional(),
    isFeatured: booleanQuery.optional(),
  })
  .strict();
