import { z } from 'zod';
import { createVariantSchema } from './productVariant.js';

const MIN_PRICE_CENTS = 50000;

const availabilityModeSchema = z.enum(['AUTO', 'PREORDER', 'DISCONTINUED']);

const cloudinaryPublicIdSchema = z.string().min(1).max(512);

const attributeInputSchema = z
  .object({
    attributeId: z.string().trim().min(1),
    value: z.string().trim().min(1),
  })
  .strict();

const createProductImageSchema = z
  .object({
    cloudinaryPublicId: cloudinaryPublicIdSchema,
    alt: z.string().trim().max(200).optional(),
    width: z.number().int().min(0).optional(),
    height: z.number().int().min(0).optional(),
    format: z.string().trim().max(20).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPrimary: z.boolean().optional(),
  })
  .strict();

const variantImageInputSchema = z
  .object({
    variantId: z.string().trim().min(1),
    cloudinaryPublicId: cloudinaryPublicIdSchema,
    alt: z.string().trim().max(200).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPrimary: z.boolean().optional(),
  })
  .strict();

const collectionIdSchema = z.string().trim().min(1);

export const createProductSchema = z
  .object({
    name: z.string().trim().min(1, 'Product name is required.').max(200),
    slug: z.string().trim().min(1).max(120).optional(),
    shortDescription: z.string().trim().max(500).optional(),
    description: z.string().trim().max(10000).optional(),
    type: z.enum(['SIMPLE', 'VARIANT']),
    sku: z.string().trim().min(1).max(64).optional(),
    priceCents: z.number().int().min(MIN_PRICE_CENTS).max(100_000_000).optional(),
    salePriceCents: z.number().int().min(MIN_PRICE_CENTS).max(100_000_000).optional(),
    inventoryQuantity: z.number().int().min(0).optional(),
    lowStockThreshold: z.number().int().min(0).optional(),
    availabilityMode: availabilityModeSchema.optional(),
    widthMm: z.number().int().min(0).optional(),
    heightMm: z.number().int().min(0).optional(),
    depthMm: z.number().int().min(0).optional(),
    weightGrams: z.number().int().min(0).optional(),
    categoryId: z.string().trim().min(1, 'Category identifier is required.'),
    attributes: z.array(attributeInputSchema).optional(),
    productImages: z.array(createProductImageSchema).optional(),
    variantImages: z.array(variantImageInputSchema).optional(),
    variants: z.array(createVariantSchema).optional(),
    collectionIds: z.array(collectionIdSchema).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.type === 'SIMPLE') {
      if (!data.sku) {
        ctx.addIssue({ code: 'custom', path: ['sku'], message: 'SKU is required for a simple product.' });
      }
      if (data.priceCents === undefined) {
        ctx.addIssue({ code: 'custom', path: ['priceCents'], message: 'Price is required for a simple product.' });
      }
      if (data.variants && data.variants.length > 0) {
        ctx.addIssue({ code: 'custom', path: ['variants'], message: 'A simple product cannot have variants.' });
      }
    }
    if (data.type === 'VARIANT') {
      if (!data.variants || data.variants.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['variants'], message: 'A variant product must have at least one variant.' });
      }
      if (data.sku) {
        ctx.addIssue({ code: 'custom', path: ['sku'], message: 'A variant product does not have a product-level SKU.' });
      }
      if (data.priceCents !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['priceCents'], message: 'A variant product does not have a product-level price.' });
      }
      if (data.inventoryQuantity !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['inventoryQuantity'], message: 'A variant product does not have product-level inventory.' });
      }
    }
  });

export const updateProductSchema = z
  .object({
    categoryId: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    slug: z.string().trim().min(1).max(120).optional(),
    shortDescription: z.string().trim().max(500).nullable().optional(),
    description: z.string().trim().max(10000).nullable().optional(),
    sku: z.string().trim().min(1).max(64).optional(),
    priceCents: z.number().int().min(MIN_PRICE_CENTS).max(100_000_000).optional(),
    salePriceCents: z.number().int().min(MIN_PRICE_CENTS).max(100_000_000).nullable().optional(),
    inventoryQuantity: z.number().int().min(0).optional(),
    lowStockThreshold: z.number().int().min(0).optional(),
    availabilityMode: availabilityModeSchema.optional(),
    widthMm: z.number().int().min(0).optional(),
    heightMm: z.number().int().min(0).optional(),
    depthMm: z.number().int().min(0).optional(),
    weightGrams: z.number().int().min(0).optional(),
    isFeatured: z.boolean().optional(),
    attributes: z.array(attributeInputSchema).optional(),
    collectionIds: z.array(collectionIdSchema).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required.',
  });

export const adminProductListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    q: z.string().trim().min(1).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    type: z.enum(['SIMPLE', 'VARIANT']).optional(),
    categoryId: z.string().trim().min(1).optional(),
    isFeatured: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
      .optional(),
  })
  .strict();
