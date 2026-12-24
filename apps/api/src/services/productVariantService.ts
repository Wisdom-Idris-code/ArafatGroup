import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { effectivePriceCents, optionSignature } from '../lib/catalogue.js';
import { allocateSku } from './internal/skuRegistry.js';
import { getEffectiveCategoryAttributes } from './internal/categoryAttributes.js';
import { writeOpeningStockInTx } from './internal/inventoryRows.js';
import { toAdminProductVariant, type AdminProductVariant, type AdminProductVariantRow } from '../mappers/productVariant.js';

export type CreateVariantInput = {
  sku: string;
  name?: string;
  priceCents: number;
  salePriceCents?: number | null;
  inventoryQuantity?: number;
  lowStockThreshold?: number;
  availabilityMode?: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  sortOrder?: number;
  isActive?: boolean;
  optionValues: { attributeId: string; attributeValueId: string }[];
};

export type UpdateVariantInput = {
  sku?: string;
  name?: string | null;
  priceCents?: number;
  salePriceCents?: number | null;
  lowStockThreshold?: number;
  availabilityMode?: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  sortOrder?: number;
  isActive?: boolean;
  optionValues?: { attributeId: string; attributeValueId: string }[];
};

const MIN_PRICE_CENTS = 500 * 100;

const variantSelect = {
  id: true,
  productId: true,
  sku: true,
  name: true,
  priceCents: true,
  salePriceCents: true,
  inventoryQuantity: true,
  reservedQuantity: true,
  lowStockThreshold: true,
  availabilityMode: true,
  optionSignature: true,
  isActive: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  optionValues: { select: { attributeId: true, attributeValueId: true } },
} satisfies Prisma.ProductVariantSelect;

/**
 * ProductVariantService. Standalone create, update and soft delete own a
 * transaction. createVariantRowsInTx and validateVariantOptionsInTx are
 * transaction-scoped helpers for ProductService and category moves.
 */
export class ProductVariantService {
  constructor(private readonly prisma: PrismaClient) {}

  async listVariantsByProduct(productId: string): Promise<AdminProductVariant[]> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }
    const rows = await this.prisma.productVariant.findMany({
      where: { productId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: variantSelect,
    });
    return rows.map(toAdminProductVariant);
  }

  async createVariant(productId: string, input: CreateVariantInput): Promise<AdminProductVariant> {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, type: true, categoryId: true, deletedAt: true },
      });
      if (!product || product.deletedAt) {
        throw new NotFoundError('Product not found.');
      }
      if (product.type !== 'VARIANT') {
        throw new ConflictError('Variants can only be created for a VARIANT product.');
      }

      const optionValues = input.optionValues;
      await validateOptionValuesInTx(tx, productId, optionValues);

      const signature = optionSignature(optionValues);
      const duplicate = await tx.productVariant.findFirst({
        where: { productId, optionSignature: signature, deletedAt: null },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError('A variant with these options already exists.');
      }

      validatePrices(input.priceCents, input.salePriceCents);

      await allocateSku(tx, input.sku, 'VARIANT');

      const variant = await tx.productVariant.create({
        data: {
          productId,
          productType: 'VARIANT',
          sku: input.sku,
          skuOwnerType: 'VARIANT',
          name: input.name ?? null,
          priceCents: input.priceCents,
          salePriceCents: input.salePriceCents ?? null,
          inventoryQuantity: input.inventoryQuantity ?? 0,
          reservedQuantity: 0,
          lowStockThreshold: input.lowStockThreshold ?? 0,
          availabilityMode: input.availabilityMode ?? 'AUTO',
          optionSignature: signature,
          isActive: input.isActive ?? true,
          sortOrder: input.sortOrder ?? 0,
          optionValues: {
            create: optionValues.map((value) => ({
              attributeId: value.attributeId,
              attributeValueId: value.attributeValueId,
              attributeType: 'SELECT',
            })),
          },
        },
        select: variantSelect,
      });

      await writeOpeningStockInTx(
        tx,
        { targetType: 'VARIANT', variantId: variant.id },
        input.inventoryQuantity ?? 0,
      );

      return toAdminProductVariant(variant as unknown as AdminProductVariantRow);
    });
  }

  /**
   * Transaction-scoped helper for ProductService. Validates and inserts variant
   * rows with SKU rows and option values. It does not write opening stock; the
   * caller writes movements with writeOpeningStockInTx. It does not open a
   * transaction.
   */
  async createVariantRowsInTx(
    tx: Prisma.TransactionClient,
    productId: string,
    productType: 'SIMPLE' | 'VARIANT',
    variants: CreateVariantInput[],
  ): Promise<AdminProductVariantRow[]> {
    if (productType !== 'VARIANT') {
      throw new ConflictError('Variants can only be created for a VARIANT product.');
    }

    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true, type: true, categoryId: true, deletedAt: true },
    });
    if (!product || product.deletedAt) {
      throw new NotFoundError('Product not found.');
    }
    if (product.type !== 'VARIANT') {
      throw new ConflictError('Variants can only be created for a VARIANT product.');
    }

    const created: AdminProductVariantRow[] = [];

    for (const input of variants) {
      await validateOptionValuesInTx(tx, productId, input.optionValues);

      const signature = optionSignature(input.optionValues);
      const duplicate = await tx.productVariant.findFirst({
        where: { productId, optionSignature: signature, deletedAt: null },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError('A variant with these options already exists.');
      }

      validatePrices(input.priceCents, input.salePriceCents);

      await allocateSku(tx, input.sku, 'VARIANT');

      const variant = await tx.productVariant.create({
        data: {
          productId,
          productType: 'VARIANT',
          sku: input.sku,
          skuOwnerType: 'VARIANT',
          name: input.name ?? null,
          priceCents: input.priceCents,
          salePriceCents: input.salePriceCents ?? null,
          inventoryQuantity: input.inventoryQuantity ?? 0,
          reservedQuantity: 0,
          lowStockThreshold: input.lowStockThreshold ?? 0,
          availabilityMode: input.availabilityMode ?? 'AUTO',
          optionSignature: signature,
          isActive: input.isActive ?? true,
          sortOrder: input.sortOrder ?? 0,
          optionValues: {
            create: input.optionValues.map((value) => ({
              attributeId: value.attributeId,
              attributeValueId: value.attributeValueId,
              attributeType: 'SELECT',
            })),
          },
        },
        select: variantSelect,
      });

      created.push(variant as unknown as AdminProductVariantRow);
    }

    return created;
  }

  async updateVariant(variantId: string, input: UpdateVariantInput): Promise<AdminProductVariant> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: variantSelect,
      });
      if (!existing) {
        throw new NotFoundError('Variant not found.');
      }
      if (existing.deletedAt) {
        throw new ConflictError('A deleted variant cannot be updated.');
      }

      const productId = existing.productId;

      if (input.sku !== undefined && input.sku !== existing.sku) {
        await allocateSku(tx, input.sku, 'VARIANT');
      }

      let newSignature = existing.optionSignature;
      if (input.optionValues !== undefined) {
        await validateOptionValuesInTx(tx, productId, input.optionValues);
        newSignature = optionSignature(input.optionValues);
        const duplicate = await tx.productVariant.findFirst({
          where: {
            productId,
            optionSignature: newSignature,
            deletedAt: null,
            id: { not: variantId },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictError('A variant with these options already exists.');
        }
      }

      const priceCents = input.priceCents ?? existing.priceCents;
      const salePriceCents =
        input.salePriceCents === undefined ? existing.salePriceCents : input.salePriceCents;
      validatePrices(priceCents, salePriceCents);

      const updated = await tx.productVariant.update({
        where: { id: variantId },
        data: {
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
          ...(input.salePriceCents !== undefined ? { salePriceCents: input.salePriceCents } : {}),
          ...(input.lowStockThreshold !== undefined
            ? { lowStockThreshold: input.lowStockThreshold }
            : {}),
          ...(input.availabilityMode !== undefined
            ? { availabilityMode: input.availabilityMode }
            : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          optionSignature: newSignature,
          ...(input.optionValues !== undefined
            ? {
                optionValues: {
                  deleteMany: {},
                  create: input.optionValues.map((value) => ({
                    attributeId: value.attributeId,
                    attributeValueId: value.attributeValueId,
                    attributeType: 'SELECT',
                  })),
                },
              }
            : {}),
        },
        select: variantSelect,
      });

      return toAdminProductVariant(updated as unknown as AdminProductVariantRow);
    });
  }

  async softDeleteVariant(variantId: string): Promise<AdminProductVariant> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { id: true, productId: true, isActive: true, deletedAt: true },
      });
      if (!existing) {
        throw new NotFoundError('Variant not found.');
      }
      if (existing.deletedAt) {
        throw new ConflictError('Variant is already deleted.');
      }

      const product = await tx.product.findUnique({
        where: { id: existing.productId },
        select: { status: true },
      });
      if (product?.status === 'PUBLISHED') {
        const otherActive = await tx.productVariant.count({
          where: {
            productId: existing.productId,
            isActive: true,
            deletedAt: null,
            id: { not: variantId },
          },
        });
        if (otherActive === 0) {
          throw new ConflictError('A published product cannot lose its last active variant.');
        }
      }

      const updated = await tx.productVariant.update({
        where: { id: variantId },
        data: { deletedAt: new Date(), isActive: false },
        select: variantSelect,
      });

      return toAdminProductVariant(updated as unknown as AdminProductVariantRow);
    });
  }

  async getVariantById(variantId: string): Promise<AdminProductVariant> {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      select: variantSelect,
    });
    if (!variant) {
      throw new NotFoundError('Variant not found.');
    }
    return toAdminProductVariant(variant as unknown as AdminProductVariantRow);
  }

  /**
   * Transaction-scoped helper for category moves. Re-checks that every
   * active non-deleted variant still uses the category variant-defining
   * attributes and active values, and that no duplicate combinations exist.
   */
  async validateVariantOptionsInTx(
    tx: Prisma.TransactionClient,
    productId: string,
  ): Promise<void> {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true, type: true, categoryId: true, deletedAt: true },
    });
    if (!product || product.deletedAt) {
      throw new NotFoundError('Product not found.');
    }
    if (product.type !== 'VARIANT') {
      return;
    }

    const effective = await getEffectiveCategoryAttributes(tx, product.categoryId);
    const variantDefining = effective.filter(
      (entry) => entry.isVariantDefining && entry.attribute.type === 'SELECT' && entry.attribute.isActive,
    );
    const definingIds = new Set(variantDefining.map((entry) => entry.attributeId));

    const variants = await tx.productVariant.findMany({
      where: { productId, deletedAt: null },
      select: {
        id: true,
        optionSignature: true,
        optionValues: { select: { attributeId: true, attributeValueId: true } },
      },
    });

    const signatures: string[] = [];
    for (const variant of variants) {
      const attributeIds = new Set(variant.optionValues.map((value) => value.attributeId));
      if (
        attributeIds.size !== definingIds.size ||
        ![...definingIds].every((id) => attributeIds.has(id))
      ) {
        throw new UnprocessableError('Variant option attributes do not match the category variant-defining attributes.');
      }

      for (const optionValue of variant.optionValues) {
        const value = await tx.attributeValue.findUnique({
          where: { id: optionValue.attributeValueId },
          select: { attributeId: true, isActive: true },
        });
        if (
          !value ||
          !value.isActive ||
          value.attributeId !== optionValue.attributeId
        ) {
          throw new UnprocessableError('Variant option value is not an active value of its attribute.');
        }
      }

      signatures.push(variant.optionSignature);
    }

    if (new Set(signatures).size !== signatures.length) {
      throw new ConflictError('Duplicate variant option combination.');
    }
  }
}

async function validateOptionValuesInTx(
  tx: Prisma.TransactionClient,
  productId: string,
  optionValues: { attributeId: string; attributeValueId: string }[],
): Promise<void> {
  const product = await tx.product.findUnique({
    where: { id: productId },
    select: { id: true, type: true, categoryId: true, deletedAt: true },
  });
  if (!product || product.deletedAt) {
    throw new NotFoundError('Product not found.');
  }
  if (product.type !== 'VARIANT') {
    throw new ConflictError('Variants can only be created for a VARIANT product.');
  }

  const effective = await getEffectiveCategoryAttributes(tx, product.categoryId);
  const variantDefining = effective.filter(
    (entry) => entry.isVariantDefining && entry.attribute.type === 'SELECT' && entry.attribute.isActive,
  );
  const definingIds = new Set(variantDefining.map((entry) => entry.attributeId));

  const inputIds = optionValues.map((value) => value.attributeId);
  if (new Set(inputIds).size !== inputIds.length) {
    throw new UnprocessableError('Duplicate option attribute.');
  }
  if (
    inputIds.length !== definingIds.size ||
    !inputIds.every((id) => definingIds.has(id))
  ) {
    throw new UnprocessableError('Variant options must use all variant-defining attributes.');
  }

  for (const optionValue of optionValues) {
    const value = await tx.attributeValue.findUnique({
      where: { id: optionValue.attributeValueId },
      select: { attributeId: true, isActive: true },
    });
    if (!value || !value.isActive || value.attributeId !== optionValue.attributeId) {
      throw new UnprocessableError('Variant option value is not an active value of its attribute.');
    }
  }
}

function validatePrices(priceCents: number, salePriceCents: number | null | undefined): void {
  if (priceCents < MIN_PRICE_CENTS) {
    throw new UnprocessableError(`Price must be at least ${MIN_PRICE_CENTS} cents.`);
  }
  if (salePriceCents != null) {
    if (salePriceCents >= priceCents) {
      throw new UnprocessableError('Sale price must be lower than the price.');
    }
    if (effectivePriceCents(priceCents, salePriceCents) < MIN_PRICE_CENTS) {
      throw new UnprocessableError(`Effective price must be at least ${MIN_PRICE_CENTS} cents.`);
    }
  }
}
