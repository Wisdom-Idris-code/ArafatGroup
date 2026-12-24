import type { Prisma } from '../../../generated/prisma/client.js';

/** One constant advisory lock key for every category hierarchy write. */
export const CATEGORY_HIERARCHY_LOCK_KEY = 740500001;

/**
 * Acquires the transaction-scoped category hierarchy lock.
 * The lock releases at commit or rollback. The caller owns the transaction.
 */
export async function acquireCategoryHierarchyLock(
  tx: Prisma.TransactionClient,
): Promise<void> {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(${CATEGORY_HIERARCHY_LOCK_KEY}::bigint)::text`;
}
