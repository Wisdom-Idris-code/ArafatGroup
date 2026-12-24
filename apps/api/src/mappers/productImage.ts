import type { Prisma } from '../../generated/prisma/client.js';

/** Admin product image shape returned by ProductImageService. */
export type AdminProductImage = {
  id: string;
  productId: string;
  variantId: string | null;
  cloudinaryPublicId: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: Date;
};

export type AdminProductImageRow = AdminProductImage;

export const productImageSelect = {
  id: true,
  productId: true,
  variantId: true,
  cloudinaryPublicId: true,
  alt: true,
  width: true,
  height: true,
  format: true,
  sortOrder: true,
  isPrimary: true,
  createdAt: true,
} satisfies Prisma.ProductImageSelect;

export function toAdminProductImage(row: AdminProductImageRow): AdminProductImage {
  return {
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    cloudinaryPublicId: row.cloudinaryPublicId,
    alt: row.alt,
    width: row.width,
    height: row.height,
    format: row.format,
    sortOrder: row.sortOrder,
    isPrimary: row.isPrimary,
    createdAt: row.createdAt,
  };
}
