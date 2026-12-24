import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load the private root .env file. Also allow an apps/api local .env file.
dotenv.config({
  path: [
    resolve(process.cwd(), '../../.env'),
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../../.env'),
  ],
  quiet: true,
});

const optionalSecret = z.string().min(1).optional();

const envSchema = z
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
      if (!data.ADMIN_PASSWORD) {
        ctx.addIssue({
          code: 'custom',
          path: ['ADMIN_PASSWORD'],
          message: 'Required in production.',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // List only the variable names. Never print values.
  const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
  console.error(`[env] Invalid environment variables: ${names}`);
  process.exit(1);
}

/** Typed environment settings. Values are never logged. */
export const env = parsed.data;

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

/**
 * Server-side Cloudinary settings. Never send these values to the browser.
 * Accepts CLOUDINARY_URL (cloudinary://key:secret@cloud) or separate variables.
 */
export function getCloudinaryConfig(): CloudinaryConfig | null {
  if (env.CLOUDINARY_URL) {
    try {
      const url = new URL(env.CLOUDINARY_URL);
      const cloudName = url.hostname;
      const apiKey = decodeURIComponent(url.username);
      const apiSecret = decodeURIComponent(url.password);
      if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
    } catch {
      // Invalid URL format. Fall through to the separate variables.
    }
  }

  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
    };
  }

  return null;
}
