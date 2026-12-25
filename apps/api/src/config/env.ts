import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { envSchema } from './envSchema.js';

// Load the private root .env file. Also allow an apps/api local .env file.
dotenv.config({
  path: [
    resolve(process.cwd(), '../../.env'),
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../../.env'),
  ],
  quiet: true,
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
