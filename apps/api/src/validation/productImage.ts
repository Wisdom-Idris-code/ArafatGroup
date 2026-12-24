import { z } from 'zod';

const productImageBaseSchema = z.object({
  cloudinaryPublicId: z.string().trim().min(1, 'Cloudinary public ID is required.').max(512),
  alt: z.string().trim().max(255, 'Alt text must be at most 255 characters.').optional(),
  width: z.number().int('Width must be an integer.').positive('Width must be greater than zero.').optional(),
  height: z.number().int('Height must be an integer.').positive('Height must be greater than zero.').optional(),
  format: z.string().trim().min(1).max(16, 'Format must be at most 16 characters.').optional(),
  sortOrder: z.number().int('Sort order must be an integer.').optional(),
  isPrimary: z.boolean().optional(),
});

/** Product-level image input. Unknown keys, including variantId, return 400. */
export const createProductImageSchema = productImageBaseSchema.strict();

/** Variant-level image input. Unknown keys, including productId and variantId, return 400. */
export const createVariantImageSchema = productImageBaseSchema.strict();

/** Partial image update. At least one field is required. Unknown keys return 400. */
export const updateProductImageSchema = productImageBaseSchema
  .partial()
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Image update must include at least one field.',
      });
    }
  });
