import { z } from 'zod';

/** Lowercase URL-safe slug: letters, digits and single hyphens. */
export const categorySlugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required.')
  .max(120, 'Slug must be at most 120 characters.')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers and single hyphens.',
  );

/** Cloudinary public ID. Stored as sent, without transformation. */
export const cloudinaryPublicIdSchema = z
  .string()
  .min(1, 'Image public ID is required.')
  .max(512, 'Image public ID must be at most 512 characters.');

export const categoryAttributeInputSchema = z
  .object({
    attributeId: z.string().trim().min(1, 'Attribute identifier is required.'),
    isRequired: z.boolean().optional(),
    isVariantDefining: z.boolean().optional(),
    sortOrder: z.number().int().min(0, 'Sort order must be 0 or more.').optional(),
  })
  .strict();

/** Full attribute assignment list. Each attribute can appear only once. */
export const categoryAttributeListSchema = z
  .array(categoryAttributeInputSchema)
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    for (const [index, item] of items.entries()) {
      if (seen.has(item.attributeId)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'attributeId'],
          message: 'Each attribute can be assigned only once.',
        });
      }
      seen.add(item.attributeId);
    }
  });

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(120, 'Name must be at most 120 characters.'),
    slug: categorySlugSchema.optional(),
    description: z
      .string()
      .max(1000, 'Description must be at most 1000 characters.')
      .optional(),
    parentId: z.string().trim().min(1, 'Parent identifier is required.').optional(),
    sortOrder: z.number().int().min(0, 'Sort order must be 0 or more.').optional(),
    isActive: z.boolean().optional(),
    imagePublicId: cloudinaryPublicIdSchema.optional(),
    attributes: categoryAttributeListSchema.optional(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required.')
      .max(120, 'Name must be at most 120 characters.')
      .optional(),
    slug: categorySlugSchema.optional(),
    description: z
      .string()
      .max(1000, 'Description must be at most 1000 characters.')
      .nullable()
      .optional(),
    parentId: z
      .string()
      .trim()
      .min(1, 'Parent identifier is required.')
      .nullable()
      .optional(),
    sortOrder: z.number().int().min(0, 'Sort order must be 0 or more.').optional(),
    isActive: z.boolean().optional(),
    imagePublicId: cloudinaryPublicIdSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required.',
  });

export const replaceCategoryAttributesSchema = z
  .object({
    attributes: categoryAttributeListSchema,
  })
  .strict();

export const publicCategoryListQuerySchema = z
  .object({
    tree: z.enum(['true', 'false']).optional(),
  })
  .strict()
  .transform((data) => ({ tree: data.tree === 'true' }));
