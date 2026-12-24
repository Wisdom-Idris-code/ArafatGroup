import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';
import { resolveRuntimeDatabaseUrl } from '../config/database.js';

export type PgAdapterFactory = (connectionString: string) => PrismaPg;

/** Builds the pg adapter from the selected connection string. Opens no connection. */
export function createPgAdapter(connectionString: string): PrismaPg {
  return new PrismaPg({ connectionString });
}

/**
 * Creates a Prisma client with a PrismaPg adapter from one connection string.
 * The caller selects the URL by mode (runtime DATABASE_URL or test TEST_DATABASE_URL).
 */
export function createPrismaClient(
  connectionString: string,
  adapterFactory: PgAdapterFactory = createPgAdapter,
): PrismaClient {
  if (!connectionString) {
    throw new Error('A database connection string is required to create the Prisma client.');
  }
  const adapter = adapterFactory(connectionString);
  return new PrismaClient({ adapter });
}

let client: PrismaClient | undefined;

/**
 * Returns the shared Prisma client. The connection string is selected by mode:
 * TEST_DATABASE_URL in test mode, DATABASE_URL otherwise. No fallback.
 * In test mode the safety guard runs before the client is created.
 */
export function getPrismaClient(): PrismaClient {
  if (!client) {
    const connectionString = resolveRuntimeDatabaseUrl(env.NODE_ENV, {
      DATABASE_URL: env.DATABASE_URL,
      TEST_DATABASE_URL: env.TEST_DATABASE_URL,
      MIGRATION_URL: env.MIGRATION_URL,
    });
    client = createPrismaClient(connectionString);
  }
  return client;
}
