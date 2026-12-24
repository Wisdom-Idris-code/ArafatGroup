import { z } from 'zod';

/** Lowercase URL-safe slug: letters, digits and single hyphens. */
export const collectionSlugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required.')
  .max(120, 'Slug must be at most 120 characters.')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers and single hyphens.',
  );

const collectionImagePublicIdSchema = z
  .string()
  .min(1, 'Image public ID is required.')
  .max(512, 'Image public ID must be at most 512 characters.');

const collectionDescriptionSchema = z
  .string()
  .max(1000, 'Description must be at most 1000 characters.');

const sortOrderSchema = z.number().int().min(0, 'Sort order must be 0 or more.');

export const createCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required.')
      .max(120, 'Name must be at most 120 characters.'),
    slug: collectionSlugSchema.optional(),
    description: collectionDescriptionSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
    imagePublicId: collectionImagePublicIdSchema.optional(),
  })
  .strict();

export const updateCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required.')
      .max(120, 'Name must be at most 120 characters.')
      .optional(),
    slug: collectionSlugSchema.optional(),
    description: collectionDescriptionSchema.nullable().optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
    imagePublicId: collectionImagePublicIdSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required.',
  });

export const collectionProductInputSchema = z
  .object({
    productId: z.string().trim().min(1, 'Product identifier is required.'),
    sortOrder: sortOrderSchema.optional(),
  })
  .strict();

/** Full membership list. Each product can appear only once. */
export const collectionProductListSchema = z
  .array(collectionProductInputSchema)
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    for (const [index, item] of items.entries()) {
      if (seen.has(item.productId)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'productId'],
          message: 'Each product can be in a collection only once.',
        });
      }
      seen.add(item.productId);
    }
  });

export const replaceCollectionProductsSchema = z
  .object({
    products: collectionProductListSchema,
  })
  .strict();

export const updateCollectionProductOrderSchema = z
  .object({
    sortOrder: sortOrderSchema,
  })
  .strict();
