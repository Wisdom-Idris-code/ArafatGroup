import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

// Load the private root .env file. Values are never logged.
// Paths are resolved from this file, so the config works from any working directory.
dotenv.config({
  path: [
    fileURLToPath(new URL('../../.env', import.meta.url)),
    fileURLToPath(new URL('.env', import.meta.url)),
  ],
  quiet: true,
});

// Migration commands read MIGRATION_URL only. There is no fallback to
// DATABASE_URL, TEST_DATABASE_URL, DIRECT_URL or SUPABASE_URL.
const migrationUrl = process.env.MIGRATION_URL;

if (!migrationUrl) {
  throw new Error(
    '[prisma] MIGRATION_URL is not set. Migration commands require MIGRATION_URL and never use another database variable.',
  );
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: migrationUrl,
  },
});
