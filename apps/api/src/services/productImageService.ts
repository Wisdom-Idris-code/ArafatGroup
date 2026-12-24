import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import {
  productImageSelect,
  toAdminProductImage,
  type AdminProductImage,
} from '../mappers/productImage.js';

export type CreateProductImageInput = {
  cloudinaryPublicId: string;
  alt?: string;
  width?: number;
  height?: number;
  format?: string;
  sortOrder?: number;
  isPrimary?: boolean;
};

export type CreateVariantImageInput = CreateProductImageInput;

export type UpdateProductImageInput = Partial<CreateProductImageInput>;

export type VariantImageInput = CreateVariantImageInput & { variantId: string };

/**
 * Product image service. Each public write method owns one transaction.
 * createImagesInTx is the transaction-scoped helper used by ProductService.
 * No Cloudinary delete call is ever made.
 */
export class ProductImageService {
  constructor(private readonly prisma: PrismaClient) {}

  async listImagesByProduct(productId: string): Promise<AdminProductImage[]> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }
    const rows = await this.prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: productImageSelect,
    });
    return rows.map(toAdminProductImage);
  }

  async addProductImage(
    productId: string,
    input: CreateProductImageInput,
  ): Promise<AdminProductImage> {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!product) {
        throw new NotFoundError('Product not found.');
      }

      if (input.isPrimary === true) {
        await tx.productImage.updateMany({
          where: { productId, variantId: null, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      const image = await tx.productImage.create({
        data: {
          productId,
          variantId: null,
          cloudinaryPublicId: input.cloudinaryPublicId,
          alt: input.alt ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          format: input.format ?? null,
          sortOrder: input.sortOrder ?? 0,
          isPrimary: input.isPrimary ?? false,
        },
        select: productImageSelect,
      });
      return toAdminProductImage(image);
    });
  }

  async addVariantImage(
    productId: string,
    variantId: string,
    input: CreateVariantImageInput,
  ): Promise<AdminProductImage> {
    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { id: true, productId: true },
      });
      if (!variant) {
        throw new NotFoundError('Variant not found.');
      }
      if (variant.productId !== productId) {
        throw new UnprocessableError('Variant does not belong to this product.');
      }

      if (input.isPrimary === true) {
        await tx.productImage.updateMany({
          where: { productId, variantId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      const image = await tx.productImage.create({
        data: {
          productId,
          variantId,
          cloudinaryPublicId: input.cloudinaryPublicId,
          alt: input.alt ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          format: input.format ?? null,
          sortOrder: input.sortOrder ?? 0,
          isPrimary: input.isPrimary ?? false,
        },
        select: productImageSelect,
      });
      return toAdminProductImage(image);
    });
  }

  async updateImage(
    imageId: string,
    input: UpdateProductImageInput,
  ): Promise<AdminProductImage> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productImage.findUnique({
        where: { id: imageId },
        select: { id: true, productId: true, variantId: true, isPrimary: true },
      });
      if (!existing) {
        throw new NotFoundError('Image not found.');
      }

      const product = await tx.product.findUnique({
        where: { id: existing.productId },
        select: { status: true },
      });
      if (!product) {
        throw new NotFoundError('Product not found.');
      }

      if (input.isPrimary === false && existing.isPrimary) {
        const otherPrimaries = await tx.productImage.count({
          where: {
            productId: existing.productId,
            variantId: existing.variantId,
            isPrimary: true,
            id: { not: existing.id },
          },
        });
        if (product.status === 'PUBLISHED' && otherPrimaries === 0) {
          throw new ConflictError('A published product cannot lose its last primary image.');
        }
      }

      if (input.isPrimary === true) {
        await tx.productImage.updateMany({
          where: {
            productId: existing.productId,
            variantId: existing.variantId,
            isPrimary: true,
            id: { not: existing.id },
          },
          data: { isPrimary: false },
        });
      }

      const updated = await tx.productImage.update({
        where: { id: existing.id },
        data: {
          ...(input.cloudinaryPublicId !== undefined
            ? { cloudinaryPublicId: input.cloudinaryPublicId }
            : {}),
          ...(input.alt !== undefined ? { alt: input.alt ?? null } : {}),
          ...(input.width !== undefined ? { width: input.width ?? null } : {}),
          ...(input.height !== undefined ? { height: input.height ?? null } : {}),
          ...(input.format !== undefined ? { format: input.format ?? null } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
        },
        select: productImageSelect,
      });
      return toAdminProductImage(updated);
    });
  }

  async removeImage(imageId: string): Promise<AdminProductImage> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productImage.findUnique({
        where: { id: imageId },
        select: productImageSelect,
      });
      if (!existing) {
        throw new NotFoundError('Image not found.');
      }

      const product = await tx.product.findUnique({
        where: { id: existing.productId },
        select: { status: true },
      });
      if (!product) {
        throw new NotFoundError('Product not found.');
      }

      if (existing.isPrimary && product.status === 'PUBLISHED') {
        const otherPrimaries = await tx.productImage.count({
          where: {
            productId: existing.productId,
            variantId: existing.variantId,
            isPrimary: true,
            id: { not: existing.id },
          },
        });
        if (otherPrimaries === 0) {
          throw new ConflictError('A published product cannot lose its last primary image.');
        }
      }

      await tx.productImage.delete({ where: { id: existing.id } });

      if (existing.isPrimary) {
        const next = await tx.productImage.findFirst({
          where: {
            productId: existing.productId,
            variantId: existing.variantId,
          },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
          select: { id: true },
        });
        if (next) {
          await tx.productImage.update({
            where: { id: next.id },
            data: { isPrimary: true },
          });
        }
      }

      return toAdminProductImage(existing);
    });
  }

  /**
   * Transaction-scoped helper for ProductService. Inserts product-level and
   * variant-level images. Ownership is checked for every image. Variant images
   * must belong to the product. Returns the inserted images.
   */
  async createImagesInTx(
    tx: Prisma.TransactionClient,
    productId: string,
    productImages: CreateProductImageInput[] = [],
    variantImages: VariantImageInput[] = [],
  ): Promise<AdminProductImage[]> {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }

    const inserted: AdminProductImage[] = [];

    for (const input of productImages) {
      if (input.isPrimary === true) {
        await tx.productImage.updateMany({
          where: { productId, variantId: null, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const image = await tx.productImage.create({
        data: {
          productId,
          variantId: null,
          cloudinaryPublicId: input.cloudinaryPublicId,
          alt: input.alt ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          format: input.format ?? null,
          sortOrder: input.sortOrder ?? 0,
          isPrimary: input.isPrimary ?? false,
        },
        select: productImageSelect,
      });
      inserted.push(toAdminProductImage(image));
    }

    for (const input of variantImages) {
      const variant = await tx.productVariant.findUnique({
        where: { id: input.variantId },
        select: { id: true, productId: true },
      });
      if (!variant) {
        throw new NotFoundError('Variant not found.');
      }
      if (variant.productId !== productId) {
        throw new UnprocessableError('Variant does not belong to this product.');
      }

      if (input.isPrimary === true) {
        await tx.productImage.updateMany({
          where: { productId, variantId: input.variantId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const image = await tx.productImage.create({
        data: {
          productId,
          variantId: input.variantId,
          cloudinaryPublicId: input.cloudinaryPublicId,
          alt: input.alt ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          format: input.format ?? null,
          sortOrder: input.sortOrder ?? 0,
          isPrimary: input.isPrimary ?? false,
        },
        select: productImageSelect,
      });
      inserted.push(toAdminProductImage(image));
    }

    return inserted;
  }
}
