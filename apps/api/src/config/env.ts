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

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('127.0.0.1'),
  // Named API_PORT to avoid a collision with a generic PORT variable in the shell.
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().url().default('http://127.0.0.1:5173'),

  // Reserved for later phases. Not required yet.
  DATABASE_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32).optional(),
  CLOUDINARY_CLOUD_NAME: optionalSecret,
  CLOUDINARY_API_KEY: optionalSecret,
  CLOUDINARY_API_SECRET: optionalSecret,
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
