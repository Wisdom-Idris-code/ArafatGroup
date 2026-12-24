import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { slugify } from '../lib/slug.js';
import { effectivePriceCents } from '../lib/catalogue.js';
import { allocateSku } from './internal/skuRegistry.js';
import { getEffectiveCategoryAttributes } from './internal/categoryAttributes.js';
import { writeOpeningStockInTx } from './internal/inventoryRows.js';
import { toAdminProduct, type AdminProduct, type AdminProductRow } from '../mappers/product.js';
import { ProductVariantService } from './productVariantService.js';
import { ProductImageService } from './productImageService.js';

export type CreateProductInput = {
  name: string;
  slug?: string;
  shortDescription?: string | null;
  description?: string | null;
  type: 'SIMPLE' | 'VARIANT';
  sku?: string;
  priceCents?: number;
  salePriceCents?: number | null;
  inventoryQuantity?: number;
  lowStockThreshold?: number;
  availabilityMode?: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  widthMm?: number | null;
  heightMm?: number | null;
  depthMm?: number | null;
  weightGrams?: number | null;
  categoryId: string;
  attributes?: { attributeId: string; value: string }[];
  productImages?: {
    cloudinaryPublicId: string;
    alt?: string;
    width?: number;
    height?: number;
    format?: string;
    sortOrder?: number;
    isPrimary?: boolean;
  }[];
  variantImages?: {
    variantIndex: number;
    cloudinaryPublicId: string;
    alt?: string;
    width?: number;
    height?: number;
    format?: string;
    sortOrder?: number;
    isPrimary?: boolean;
  }[];
  variants?: {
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
  }[];
  collectionIds?: string[];
};

export type UpdateProductInput = {
  type?: 'SIMPLE' | 'VARIANT';
  categoryId?: string;
  name?: string;
  slug?: string;
  shortDescription?: string | null;
  description?: string | null;
  sku?: string;
  priceCents?: number;
  salePriceCents?: number | null;
  availabilityMode?: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  lowStockThreshold?: number;
  widthMm?: number | null;
  heightMm?: number | null;
  depthMm?: number | null;
  weightGrams?: number | null;
};

const productSelect = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  description: true,
  type: true,
  sku: true,
  skuOwnerType: true,
  priceCents: true,
  salePriceCents: true,
  inventoryQuantity: true,
  reservedQuantity: true,
  lowStockThreshold: true,
  availabilityMode: true,
  status: true,
  isFeatured: true,
  publishedAt: true,
  widthMm: true,
  heightMm: true,
  depthMm: true,
  weightGrams: true,
  categoryId: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.ProductSelect;

const MIN_PRICE_CENTS = 500 * 100;

/**
 * ProductService: orchestration layer for product create and scalar update.
 * Each public method owns one transaction.
 */
export class ProductService {
  private readonly variantService: ProductVariantService;
  private readonly imageService: ProductImageService;

  constructor(private readonly prisma: PrismaClient) {
    this.variantService = new ProductVariantService(prisma);
    this.imageService = new ProductImageService(prisma);
  }

  async createProduct(input: CreateProductInput): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true, isActive: true, deletedAt: true },
      });
      if (!category || category.deletedAt) {
        throw new NotFoundError('Category not found.');
      }

      const slug = input.slug ?? slugify(input.name);
      if (!slug) {
        throw new UnprocessableError('Product name must contain at least one letter or number.');
      }

      const existingSlug = await tx.product.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (existingSlug) {
        throw new ConflictError('A product with this slug already exists.');
      }

      if (input.type === 'SIMPLE') {
        if (!input.sku) {
          throw new UnprocessableError('SKU is required for a simple product.');
        }
        if (input.priceCents == null) {
          throw new UnprocessableError('Price is required for a simple product.');
        }
        validatePrices(input.priceCents, input.salePriceCents);
      } else {
        if (!input.variants || input.variants.length === 0) {
          throw new UnprocessableError('A variant product must have at least one variant.');
        }
      }

      if (input.type === 'SIMPLE') {
        await allocateSku(tx, input.sku as string, 'PRODUCT');
      }

      const product = await tx.product.create({
        data: {
          name: input.name,
          slug,
          shortDescription: input.shortDescription ?? null,
          description: input.description ?? null,
          type: input.type,
          sku: input.type === 'SIMPLE' ? (input.sku as string) : null,
          skuOwnerType: input.type === 'SIMPLE' ? 'PRODUCT' : null,
          priceCents: input.type === 'SIMPLE' ? (input.priceCents as number) : null,
          salePriceCents: input.type === 'SIMPLE' ? (input.salePriceCents ?? null) : null,
          inventoryQuantity: input.type === 'SIMPLE' ? (input.inventoryQuantity ?? 0) : null,
          reservedQuantity: input.type === 'SIMPLE' ? 0 : null,
          lowStockThreshold: input.type === 'SIMPLE' ? (input.lowStockThreshold ?? 0) : null,
          availabilityMode: input.availabilityMode ?? 'AUTO',
          status: 'DRAFT',
          isFeatured: false,
          widthMm: input.widthMm ?? null,
          heightMm: input.heightMm ?? null,
          depthMm: input.depthMm ?? null,
          weightGrams: input.weightGrams ?? null,
          categoryId: input.categoryId,
        },
        select: productSelect,
      });

      let createdVariants: { id: string; inventoryQuantity: number }[] = [];
      if (input.type === 'VARIANT') {
        const rows = await this.variantService.createVariantRowsInTx(
          tx,
          product.id,
          'VARIANT',
          (input.variants ?? []).map((variant) => ({
            sku: variant.sku,
            name: variant.name,
            priceCents: variant.priceCents,
            salePriceCents: variant.salePriceCents,
            inventoryQuantity: variant.inventoryQuantity,
            lowStockThreshold: variant.lowStockThreshold,
            availabilityMode: variant.availabilityMode,
            sortOrder: variant.sortOrder,
            isActive: variant.isActive,
            optionValues: variant.optionValues,
          })),
        );
        createdVariants = rows.map((row) => ({
          id: row.id,
          inventoryQuantity: row.inventoryQuantity,
        }));
      }

      if (input.attributes && input.attributes.length > 0) {
        const effective = await getEffectiveCategoryAttributes(tx, input.categoryId);
        const effectiveMap = new Map(effective.map((entry) => [entry.attributeId, entry]));
        for (const attribute of input.attributes) {
          const entry = effectiveMap.get(attribute.attributeId);
          if (!entry || !entry.attribute.isActive || entry.attribute.type !== 'SPECIFICATION') {
            throw new UnprocessableError('Attribute is not in the effective category attribute set.');
          }
        }
        await tx.productAttribute.createMany({
          data: input.attributes.map((attribute) => ({
            productId: product.id,
            attributeId: attribute.attributeId,
            attributeType: 'SPECIFICATION',
            value: attribute.value,
          })),
        });
      }

      const productImages = input.productImages ?? [];
      const variantImages = (input.variantImages ?? []).map((image) => {
        if (image.variantIndex < 0 || image.variantIndex >= createdVariants.length) {
          throw new UnprocessableError('Variant image references an unknown variant.');
        }
        const variant = createdVariants[image.variantIndex];
        if (!variant) {
          throw new UnprocessableError('Variant image references an unknown variant.');
        }
        return {
          variantId: variant.id,
          cloudinaryPublicId: image.cloudinaryPublicId,
          alt: image.alt,
          width: image.width,
          height: image.height,
          format: image.format,
          sortOrder: image.sortOrder,
          isPrimary: image.isPrimary,
        };
      });

      await this.imageService.createImagesInTx(tx, product.id, productImages, variantImages);

      if (input.collectionIds && input.collectionIds.length > 0) {
        const collections = await tx.collection.findMany({
          where: { id: { in: input.collectionIds } },
          select: { id: true, deletedAt: true },
        });
        const byId = new Map(collections.map((row) => [row.id, row]));
        for (const collectionId of input.collectionIds) {
          const collection = byId.get(collectionId);
          if (!collection) {
            throw new NotFoundError('Collection not found.');
          }
          if (collection.deletedAt) {
            throw new ConflictError('Collection is deleted.');
          }
        }
        await tx.productCollection.createMany({
          data: input.collectionIds.map((collectionId) => ({
            productId: product.id,
            collectionId,
            sortOrder: 0,
          })),
        });
      }

      if (input.type === 'SIMPLE') {
        await writeOpeningStockInTx(
          tx,
          { targetType: 'SIMPLE', productId: product.id },
          input.inventoryQuantity ?? 0,
        );
      } else {
        for (const variant of createdVariants) {
          await writeOpeningStockInTx(
            tx,
            { targetType: 'VARIANT', variantId: variant.id },
            variant.inventoryQuantity,
          );
        }
      }

      return toAdminProduct(product as unknown as AdminProductRow);
    });
  }

  async listAdminProducts(query: {
    page?: number;
    limit?: number;
    q?: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    type?: 'SIMPLE' | 'VARIANT';
    categoryId?: string;
    isFeatured?: boolean;
  }): Promise<{ items: AdminProduct[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 24));

    const where: Prisma.ProductWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.isFeatured !== undefined) where.isFeatured = query.isFeatured;
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { slug: { contains: query.q, mode: 'insensitive' } },
        { sku: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: productSelect,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: rows.map((row) => toAdminProduct(row as unknown as AdminProductRow)),
      total,
      page,
      limit,
    };
  }

  async getProductById(productId: string): Promise<AdminProduct> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: productSelect,
    });
    if (!product || product.deletedAt) {
      throw new NotFoundError('Product not found.');
    }
    return toAdminProduct(product as unknown as AdminProductRow);
  }

  async changeProductStatus(productId: string, status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: productSelect,
      });
      if (!existing || existing.deletedAt) {
        throw new NotFoundError('Product not found.');
      }

      if (status === 'PUBLISHED') {
        await assertCanPublish(tx, existing.id);
      }

      const isFeatured = status === 'PUBLISHED' ? existing.isFeatured : false;
      const publishedAt =
        status === 'PUBLISHED'
          ? existing.publishedAt ?? new Date()
          : existing.publishedAt;

      const updated = await tx.product.update({
        where: { id: productId },
        data: { status, isFeatured, publishedAt },
        select: productSelect,
      });

      return toAdminProduct(updated as unknown as AdminProductRow);
    });
  }

  async setProductFeatured(productId: string, isFeatured: boolean): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: productSelect,
      });
      if (!existing || existing.deletedAt) {
        throw new NotFoundError('Product not found.');
      }
      if (isFeatured && existing.status !== 'PUBLISHED') {
        throw new UnprocessableError('Only published products can be featured.');
      }

      const updated = await tx.product.update({
        where: { id: productId },
        data: { isFeatured },
        select: productSelect,
      });
      return toAdminProduct(updated as unknown as AdminProductRow);
    });
  }

  async moveProductCategory(productId: string, categoryId: string): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: productSelect,
      });
      if (!existing || existing.deletedAt) {
        throw new NotFoundError('Product not found.');
      }

      const category = await tx.category.findUnique({
        where: { id: categoryId },
        select: { id: true, isActive: true, deletedAt: true },
      });
      if (!category || category.deletedAt || !category.isActive) {
        throw new NotFoundError('Category not found.');
      }

      const effective = await getEffectiveCategoryAttributes(tx, categoryId);
      const attributes = await tx.productAttribute.findMany({
        where: { productId },
        select: { attributeId: true },
      });
      for (const attribute of attributes) {
        const entry = effective.find((item) => item.attributeId === attribute.attributeId);
        if (!entry || !entry.attribute.isActive || entry.attribute.type !== 'SPECIFICATION') {
          throw new UnprocessableError('Product attributes are not valid in the new category.');
        }
      }

      if (existing.type === 'VARIANT') {
        await this.variantService.validateVariantOptionsInTx(tx, productId);
      }

      const updated = await tx.product.update({
        where: { id: productId },
        data: { categoryId },
        select: productSelect,
      });
      return toAdminProduct(updated as unknown as AdminProductRow);
    });
  }

  async softDeleteProduct(productId: string): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: productSelect,
      });
      if (!existing || existing.deletedAt) {
        throw new NotFoundError('Product not found.');
      }

      if (existing.type === 'SIMPLE' && (existing.reservedQuantity ?? 0) > 0) {
        throw new ConflictError('Product has reserved stock.');
      }
      if (existing.type === 'VARIANT') {
        const reserved = await tx.productVariant.aggregate({
          where: { productId, deletedAt: null },
          _sum: { reservedQuantity: true },
        });
        if ((reserved._sum.reservedQuantity ?? 0) > 0) {
          throw new ConflictError('Product has reserved stock.');
        }
      }

      const updated = await tx.product.update({
        where: { id: productId },
        data: { deletedAt: new Date(), status: 'ARCHIVED', isFeatured: false },
        select: productSelect,
      });
      return toAdminProduct(updated as unknown as AdminProductRow);
    });
  }

  async updateProduct(productId: string, input: UpdateProductInput): Promise<AdminProduct> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: productSelect,
      });
      if (!existing || existing.deletedAt) {
        throw new NotFoundError('Product not found.');
      }

      if (input.type !== undefined && input.type !== existing.type) {
        throw new ConflictError('Product type cannot be changed.');
      }

      let nextCategoryId = existing.categoryId;
      if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
        const category = await tx.category.findUnique({
          where: { id: input.categoryId },
          select: { id: true, isActive: true, deletedAt: true },
        });
        if (!category || category.deletedAt || !category.isActive) {
          throw new NotFoundError('Category not found.');
        }
        const attributes = await tx.productAttribute.findMany({
          where: { productId },
          select: { attributeId: true },
        });
        const effective = await getEffectiveCategoryAttributes(tx, input.categoryId);
        for (const attribute of attributes) {
          const entry = effective.find((item) => item.attributeId === attribute.attributeId);
          if (!entry || !entry.attribute.isActive || entry.attribute.type !== 'SPECIFICATION') {
            throw new UnprocessableError('Product attributes are not valid in the new category.');
          }
        }
        if (existing.type === 'VARIANT') {
          await this.variantService.validateVariantOptionsInTx(tx, productId);
        }
        nextCategoryId = input.categoryId;
      }

      if (input.sku !== undefined && input.sku !== existing.sku) {
        if (existing.type !== 'SIMPLE') {
          throw new ConflictError('A variant product does not have a product-level SKU.');
        }
        await allocateSku(tx, input.sku, 'PRODUCT');
      }

      if (existing.type === 'SIMPLE') {
        const priceCents = input.priceCents ?? existing.priceCents ?? 0;
        const salePriceCents =
          input.salePriceCents === undefined ? existing.salePriceCents : input.salePriceCents;
        validatePrices(priceCents, salePriceCents);
      } else {
        if (input.priceCents !== undefined || input.salePriceCents !== undefined || input.sku !== undefined || input.lowStockThreshold !== undefined) {
          throw new ConflictError('A variant product does not accept product-level commercial stock fields.');
        }
      }

      if (input.slug !== undefined && input.slug !== existing.slug) {
        const duplicate = await tx.product.findUnique({
          where: { slug: input.slug },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictError('A product with this slug already exists.');
        }
      }

      const updated = await tx.product.update({
        where: { id: productId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
          ...(input.salePriceCents !== undefined ? { salePriceCents: input.salePriceCents } : {}),
          ...(input.availabilityMode !== undefined ? { availabilityMode: input.availabilityMode } : {}),
          ...(input.lowStockThreshold !== undefined ? { lowStockThreshold: input.lowStockThreshold } : {}),
          ...(input.widthMm !== undefined ? { widthMm: input.widthMm } : {}),
          ...(input.heightMm !== undefined ? { heightMm: input.heightMm } : {}),
          ...(input.depthMm !== undefined ? { depthMm: input.depthMm } : {}),
          ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
          ...(nextCategoryId !== existing.categoryId ? { categoryId: nextCategoryId } : {}),
        },
        select: productSelect,
      });

      return toAdminProduct(updated as unknown as AdminProductRow);
    });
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

async function assertCanPublish(
  tx: Prisma.TransactionClient,
  productId: string,
): Promise<void> {
  const product = await tx.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      type: true,
      sku: true,
      priceCents: true,
      salePriceCents: true,
      inventoryQuantity: true,
      reservedQuantity: true,
      lowStockThreshold: true,
      status: true,
      deletedAt: true,
      categoryId: true,
      images: { select: { id: true, variantId: true, isPrimary: true } },
      attributes: { select: { attributeId: true } },
      variants: {
        where: { deletedAt: null, isActive: true },
        select: {
          id: true,
          sku: true,
          priceCents: true,
          salePriceCents: true,
          inventoryQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          optionSignature: true,
          optionValues: { select: { attributeId: true, attributeValueId: true } },
        },
      },
    },
  });

  if (!product || product.deletedAt) {
    throw new UnprocessableError('Product does not meet publication requirements.');
  }

  const category = await tx.category.findUnique({
    where: { id: product.categoryId },
    select: { id: true, isActive: true, deletedAt: true },
  });
  if (!category || category.deletedAt || !category.isActive) {
    throw new UnprocessableError('Product category is not active.');
  }

        const effective = await getEffectiveCategoryAttributes(tx, product.categoryId);


  if (product.type === 'SIMPLE') {
    if (!product.sku || product.priceCents == null) {
      throw new UnprocessableError('Product does not meet publication requirements.');
    }
    if (product.priceCents < MIN_PRICE_CENTS) {
      throw new UnprocessableError('Product does not meet publication requirements.');
    }
    if (product.salePriceCents != null) {
      if (product.salePriceCents >= product.priceCents) {
        throw new UnprocessableError('Product does not meet publication requirements.');
      }
      if (effectivePriceCents(product.priceCents, product.salePriceCents) < MIN_PRICE_CENTS) {
        throw new UnprocessableError('Product does not meet publication requirements.');
      }
    }
    const inventory = product.inventoryQuantity ?? 0;
    const reserved = product.reservedQuantity ?? 0;
    if (reserved > inventory || inventory < 0) {
      throw new UnprocessableError('Product does not meet publication requirements.');
    }
    const variantCount = await tx.productVariant.count({
      where: { productId: product.id, deletedAt: null },
    });
    if (variantCount !== 0) {
      throw new UnprocessableError('A simple product cannot have variants.');
    }
  } else {
    const activeVariants = product.variants;
    if (activeVariants.length === 0) {
      throw new UnprocessableError('A variant product needs at least one active variant.');
    }
    const signatures = activeVariants.map((variant) => variant.optionSignature);
    if (new Set(signatures).size !== signatures.length) {
      throw new UnprocessableError('Duplicate variant option combination.');
    }
    for (const variant of activeVariants) {
      if (!variant.sku || variant.priceCents < MIN_PRICE_CENTS) {
        throw new UnprocessableError('Product does not meet publication requirements.');
      }
      if (variant.salePriceCents != null) {
        if (variant.salePriceCents >= variant.priceCents) {
          throw new UnprocessableError('Product does not meet publication requirements.');
        }
        if (effectivePriceCents(variant.priceCents, variant.salePriceCents) < MIN_PRICE_CENTS) {
          throw new UnprocessableError('Product does not meet publication requirements.');
        }
      }
      if (variant.reservedQuantity > variant.inventoryQuantity) {
        throw new UnprocessableError('Product does not meet publication requirements.');
      }
      const attributeIds = new Set(variant.optionValues.map((value) => value.attributeId));
      const variantDefining = effective.filter(
        (entry) => entry.isVariantDefining && entry.attribute.type === 'SELECT' && entry.attribute.isActive,
      );
      const definingIds = new Set(variantDefining.map((entry) => entry.attributeId));
      if (attributeIds.size !== definingIds.size || ![...definingIds].every((id) => attributeIds.has(id))) {
        throw new UnprocessableError('Variant options do not match the category.');
      }
    }
  }

  for (const attribute of product.attributes) {
    const entry = effective.find((item) => item.attributeId === attribute.attributeId);
    if (!entry || !entry.attribute.isActive || entry.attribute.type !== 'SPECIFICATION') {
      throw new UnprocessableError('Product attributes are not valid.');
    }
  }

  const productImages = product.images.filter((image) => image.variantId === null);
  const primaries = productImages.filter((image) => image.isPrimary);
  if (productImages.length === 0 || primaries.length !== 1) {
    throw new UnprocessableError('A product needs exactly one primary product image.');
  }
}
