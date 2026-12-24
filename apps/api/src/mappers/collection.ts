/** Public collection fields. Soft-delete and active flags are never public. */
export type PublicCollection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  imagePublicId: string | null;
};

/** Admin collection fields. Includes active and soft-delete state. */
export type AdminCollection = PublicCollection & {
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

/** One product membership in a collection with its display order. */
export type AdminCollectionProduct = {
  productId: string;
  sortOrder: number;
};

export type AdminCollectionDetail = AdminCollection & {
  products: AdminCollectionProduct[];
};

export function toPublicCollection(row: PublicCollection): PublicCollection {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sortOrder: row.sortOrder,
    imagePublicId: row.imagePublicId,
  };
}

export function toAdminCollection(row: AdminCollection): AdminCollection {
  return {
    ...toPublicCollection(row),
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export function toAdminCollectionProduct(
  row: AdminCollectionProduct,
): AdminCollectionProduct {
  return {
    productId: row.productId,
    sortOrder: row.sortOrder,
  };
}
