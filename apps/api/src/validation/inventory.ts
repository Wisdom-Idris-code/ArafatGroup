import { z } from 'zod';

export const stockAdjustmentReasonSchema = z.enum(['RESTOCK', 'ADJUSTMENT', 'CORRECTION']);

/** Positive integer quantity for reserve, release and sale conversion inputs. */
export const stockQuantitySchema = z
  .number()
  .int('Quantity must be an integer.')
  .positive('Quantity must be greater than zero.');

/**
 * Adjustment input. The correction field is required only for review reasons
 * of a correction and is rejected for other reasons. Unknown keys return 400.
 */
export const stockAdjustmentSchema = z
  .object({
    delta: z
      .number()
      .int('Delta must be an integer.')
      .refine((value) => value !== 0, 'Delta must be a non-zero integer.'),
    reason: stockAdjustmentReasonSchema,
    correctsMovementId: z
      .string()
      .trim()
      .min(1, 'Movement identifier is required.')
      .optional(),
    note: z.string().max(500, 'Note must be at most 500 characters.').optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reason === 'CORRECTION' && data.correctsMovementId === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['correctsMovementId'],
        message: 'correctsMovementId is required for a correction.',
      });
    }
    if (data.reason !== 'CORRECTION' && data.correctsMovementId !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['correctsMovementId'],
        message: 'correctsMovementId is only allowed for a correction.',
      });
    }
  });
