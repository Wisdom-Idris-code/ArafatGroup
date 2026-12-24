import type { Prisma, SkuOwnerType } from '../../../generated/prisma/client.js';

/**
 * Allocates one permanent SKU row inside the caller's transaction.
 * This helper never opens a transaction. A duplicate SKU keeps its Prisma
 * unique-violation error, which the API error middleware maps to 409.
 */
export async function allocateSku(
  tx: Prisma.TransactionClient,
  sku: string,
  ownerType: SkuOwnerType,
) {
  return tx.skuRegistry.create({
    data: { sku, ownerType },
  });
}
