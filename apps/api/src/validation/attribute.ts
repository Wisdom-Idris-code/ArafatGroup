import { z } from 'zod';

export const attributeTypeSchema = z.enum(['SELECT', 'SPECIFICATION']);

/** Lowercase URL-safe slug: letters, digits and single hyphens. */
export const attributeSlugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required.')
  .max(120, 'Slug must be at most 120 characters.')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers and single hyphens.',
  );

const attributeNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required.')
  .max(120, 'Name must be at most 120 characters.');

const attributeUnitSchema = z
  .string()
  .trim()
  .min(1, 'Unit is required when provided.')
  .max(30, 'Unit must be at most 30 characters.');

const attributeValueTextSchema = z
  .string()
  .trim()
  .min(1, 'Value is required.')
  .max(120, 'Value must be at most 120 characters.');

const sortOrderSchema = z.number().int().min(0, 'Sort order must be 0 or more.');

export const createAttributeSchema = z
  .object({
    name: attributeNameSchema,
    slug: attributeSlugSchema.optional(),
    type: attributeTypeSchema,
    unit: attributeUnitSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

/**
 * Attribute patch schema. The service allows a type change only before the
 * attribute has any reference. Unknown keys are rejected.
 */
export const updateAttributeSchema = z
  .object({
    name: attributeNameSchema.optional(),
    slug: attributeSlugSchema.optional(),
    type: attributeTypeSchema.optional(),
    unit: attributeUnitSchema.nullable().optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required.',
  });

export const createAttributeValueSchema = z
  .object({
    value: attributeValueTextSchema,
    slug: attributeSlugSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateAttributeValueSchema = z
  .object({
    value: attributeValueTextSchema.optional(),
    slug: attributeSlugSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required.',
  });

export const adminAttributeListQuerySchema = z
  .object({
    type: attributeTypeSchema.optional(),
    isActive: z.enum(['true', 'false']).optional(),
  })
  .strict()
  .transform((data) => ({
    type: data.type,
    isActive: data.isActive === undefined ? undefined : data.isActive === 'true',
  }));
