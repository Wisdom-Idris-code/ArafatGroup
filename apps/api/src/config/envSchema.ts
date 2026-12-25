import { z } from 'zod';

const optionalSecret = z.string().min(1).optional();

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    // Railway injects PORT in production. API_PORT remains the development port.
    PORT: z.coerce.number().int().positive().optional(),
    API_PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGIN: z.string().url().default('http://127.0.0.1:5173'),

    // Runtime connection for the API when NODE_ENV is not test. Required by mode.
    DATABASE_URL: z.string().url().optional(),
    // Test connection for NODE_ENV=test only. Required by mode. No fallback.
    TEST_DATABASE_URL: z.string().url().optional(),
    // Migration-only connection. Used by apps/api/prisma7.config.ts, never by the running API.
    MIGRATION_URL: z.string().url().optional(),

    // Reserved for later phases. Not required yet.
    JWT_SECRET: z.string().min(32).optional(),
    ADMIN_EMAIL: z.string().email().optional(),
    ADMIN_PASSWORD: z.string().min(1).optional(),
    ADMIN_PASSWORD_HASH: z.string().min(20).optional(),
    ADMIN_SESSION_TTL_HOURS: z.coerce.number().positive().default(8),
    CUSTOMER_SESSION_TTL_HOURS: z.coerce.number().positive().default(720),
    CLOUDINARY_URL: optionalSecret,
    CLOUDINARY_CLOUD_NAME: optionalSecret,
    CLOUDINARY_API_KEY: optionalSecret,
    CLOUDINARY_API_SECRET: optionalSecret,
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'test') {
      if (!data.TEST_DATABASE_URL) {
        ctx.addIssue({
          code: 'custom',
          path: ['TEST_DATABASE_URL'],
          message: 'Required when NODE_ENV is test.',
        });
      }
      return;
    }

    if (!data.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'Required when NODE_ENV is not test.',
      });
    }

    if (data.NODE_ENV === 'production') {
      if (!data.JWT_SECRET) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message: 'Required in production.',
        });
      }
      if (!data.ADMIN_EMAIL) {
        ctx.addIssue({
          code: 'custom',
          path: ['ADMIN_EMAIL'],
          message: 'Required in production.',
        });
      }
      if (!data.ADMIN_PASSWORD && !data.ADMIN_PASSWORD_HASH) {
        ctx.addIssue({
          code: 'custom',
          path: ['ADMIN_PASSWORD'],
          message: 'Required in production when ADMIN_PASSWORD_HASH is not set.',
        });
      }
    }
  });
