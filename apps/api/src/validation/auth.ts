import { z } from 'zod';

export const adminLoginSchema = z
  .object({
    email: z.string().trim().email('A valid email is required.'),
    password: z.string().min(1, 'Password is required.'),
  })
  .strict();

export const registerSchema = z
  .object({
    email: z.string().trim().email('A valid email is required.').max(255),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password is too long.'),
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    phone: z.string().trim().min(3).max(40).optional(),
  })
  .strict();

export const customerLoginSchema = z
  .object({
    email: z.string().trim().email('A valid email is required.'),
    password: z.string().min(1, 'Password is required.').max(128),
  })
  .strict();
