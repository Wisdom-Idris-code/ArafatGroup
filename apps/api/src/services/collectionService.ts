import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { slugify } from '../lib/slug.js';
import {
  toAdminCollection,
  toAdminCollectionProduct,
  toPublicCollection,
  type AdminCollection,
  type AdminCollectionDetail,
  type AdminCollectionProduct,
  type PublicCollection,
} from '../mappers/collection.js';

export type CreateCollectionInput = {
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
  imagePublicId?: string;
};

export type UpdateCollectionInput = {
  name?: string;
  slug?: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  imagePublicId?: string | null;
};

export type ListCollectionsOptions = {
  includeDeleted?: boolean;
};

export type CollectionProductInput = {
  productId: string;
  sortOrder?: number;
};

const publicCollectionSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  sortOrder: true,
  imagePublicId: true,
} satisfies Prisma.CollectionSelect;

const adminCollectionSelect = {
  ...publicCollectionSelect,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.CollectionSelect;

const adminCollectionProductSelect = {
  productId: true,
  sortOrder: true,
} satisfies Prisma.ProductCollectionSelect;

/**
 * Collection service: collection writes, soft delete, product membership
 * with display order and public/admin reads. Each write method owns one
 * transaction. Read-only methods run directly through Prisma without a
 * transaction. Collection routes are admin routes except the public read
 * routes; admin routes are added in Step 14.
 */
export class CollectionService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPublicCollections(): Promise<PublicCollection[]> {
    const rows = await this.prisma.collection.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: publicCollectionSelect,
    });
    return rows.map(toPublicCollection);
  }

  async getPublicCollectionBySlug(slug: string): Promise<PublicCollection> {
    const row = await this.prisma.collection.findFirst({
      where: { slug, isActive: true, deletedAt: null },
      select: publicCollectionSelect,
    });
    if (!row) {
      throw new NotFoundError('Collection not found.');
    }
    return toPublicCollection(row);
  }

  async listCollections(
    options: ListCollectionsOptions = {},
  ): Promise<AdminCollection[]> {
    const rows = await this.prisma.collection.findMany({
      where: options.includeDeleted ? {} : { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: adminCollectionSelect,
    });
    return rows.map(toAdminCollection);
  }

  async getCollectionById(id: string): Promise<AdminCollectionDetail> {
    const row = await this.prisma.collection.findUnique({
      where: { id },
      select: adminCollectionSelect,
    });
    if (!row) {
      throw new NotFoundError('Collection not found.');
    }
    const members = await this.prisma.productCollection.findMany({
      where: { collectionId: id },
      orderBy: [{ sortOrder: 'asc' }, { productId: 'asc' }],
      select: adminCollectionProductSelect,
    });
    return {
      ...toAdminCollection(row),
      products: members.map(toAdminCollectionProduct),
    };
  }

  async createCollection(input: CreateCollectionInput): Promise<AdminCollection> {
    const slug = input.slug ?? slugify(input.name);
    if (!slug) {
      throw new UnprocessableError('Collection name must contain at least one letter or number.');
    }

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.collection.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError('A collection with this slug already exists.');
      }

      const created = await tx.collection.create({
        data: {
          name: input.name,
          slug,
          description: input.description ?? null,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
          imagePublicId: input.imagePublicId ?? null,
        },
        select: adminCollectionSelect,
      });
      return toAdminCollection(created);
    });
  }

  async updateCollection(
    id: string,
    patch: UpdateCollectionInput,
  ): Promise<AdminCollection> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.collection.findUnique({
        where: { id },
        select: { id: true, slug: true, deletedAt: true },
      });
      if (!current) {
        throw new NotFoundError('Collection not found.');
      }
      if (current.deletedAt) {
        throw new ConflictError('A deleted collection cannot be updated.');
      }

      if (patch.slug !== undefined && patch.slug !== current.slug) {
        const duplicate = await tx.collection.findUnique({
          where: { slug: patch.slug },
          select: { id: true },
        });
        if (duplicate && duplicate.id !== id) {
          throw new ConflictError('A collection with this slug already exists.');
        }
      }

      const data: Prisma.CollectionUpdateInput = {};
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.slug !== undefined) data.slug = patch.slug;
      if (patch.description !== undefined) data.description = patch.description;
      if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
      if (patch.isActive !== undefined) data.isActive = patch.isActive;
      if (patch.imagePublicId !== undefined) data.imagePublicId = patch.imagePublicId;

      const updated = await tx.collection.update({
        where: { id },
        data,
        select: adminCollectionSelect,
      });
      return toAdminCollection(updated);
    });
  }

  async softDeleteCollection(id: string): Promise<AdminCollection> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.collection.findUnique({
        where: { id },
        select: { id: true, deletedAt: true },
      });
      if (!current) {
        throw new NotFoundError('Collection not found.');
      }
      if (current.deletedAt) {
        throw new ConflictError('Collection is already deleted.');
      }

      await tx.productCollection.deleteMany({ where: { collectionId: id } });
      const updated = await tx.collection.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
        select: adminCollectionSelect,
      });
      return toAdminCollection(updated);
    });
  }

  /**
   * Replaces the full membership set in one transaction: removes links not in
   * the new set, upserts the rest with their display order and checks that
   * every product exists and is not soft-deleted.
   */
  async replaceCollectionProducts(
    collectionId: string,
    products: ReadonlyArray<CollectionProductInput>,
  ): Promise<AdminCollectionProduct[]> {
    const items = normalizeMembers(products);

    return this.prisma.$transaction(async (tx) => {
      await assertCollectionWritableInTx(tx, collectionId);
      await this.validateMembersInTx(
        tx,
        items.map((item) => item.productId),
      );

      const productIds = items.map((item) => item.productId);
      await tx.productCollection.deleteMany({
        where: {
          collectionId,
          ...(productIds.length > 0 ? { productId: { notIn: productIds } } : {}),
        },
      });

      for (const item of items) {
        await tx.productCollection.upsert({
          where: {
            productId_collectionId: {
              productId: item.productId,
              collectionId,
            },
          },
          create: {
            productId: item.productId,
            collectionId,
            sortOrder: item.sortOrder,
          },
          update: { sortOrder: item.sortOrder },
        });
      }

      const saved = await tx.productCollection.findMany({
        where: { collectionId },
        orderBy: [{ sortOrder: 'asc' }, { productId: 'asc' }],
        select: adminCollectionProductSelect,
      });
      return saved.map(toAdminCollectionProduct);
    });
  }

  async updateCollectionProductOrder(
    collectionId: string,
    productId: string,
    sortOrder: number,
  ): Promise<AdminCollectionProduct> {
    return this.prisma.$transaction(async (tx) => {
      await assertCollectionWritableInTx(tx, collectionId);

      const existing = await tx.productCollection.findUnique({
        where: {
          productId_collectionId: { productId, collectionId },
        },
        select: { productId: true },
      });
      if (!existing) {
        throw new NotFoundError('Product is not in this collection.');
      }

      const updated = await tx.productCollection.update({
        where: {
          productId_collectionId: { productId, collectionId },
        },
        data: { sortOrder },
        select: adminCollectionProductSelect,
      });
      return toAdminCollectionProduct(updated);
    });
  }

  /**
   * Removes one product from one collection. The product row and its links to
   * other collections are not changed.
   */
  async removeCollectionProduct(
    collectionId: string,
    productId: string,
  ): Promise<AdminCollectionProduct> {
    return this.prisma.$transaction(async (tx) => {
      await assertCollectionWritableInTx(tx, collectionId);

      const existing = await tx.productCollection.findUnique({
        where: {
          productId_collectionId: { productId, collectionId },
        },
        select: adminCollectionProductSelect,
      });
      if (!existing) {
        throw new NotFoundError('Product is not in this collection.');
      }

      await tx.productCollection.delete({
        where: {
          productId_collectionId: { productId, collectionId },
        },
      });
      return toAdminCollectionProduct(existing);
    });
  }

  /**
   * Tx-scoped helper called by ProductService during product creation. It
   * checks that every listed product exists and is not soft-deleted. It never
   * opens a transaction.
   */
  async validateMembersInTx(
    tx: Prisma.TransactionClient,
    productIds: ReadonlyArray<string>,
  ): Promise<void> {
    if (productIds.length === 0) return;

    const rows = await tx.product.findMany({
      where: { id: { in: [...productIds] } },
      select: { id: true, deletedAt: true },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));

    for (const id of productIds) {
      const row = byId.get(id);
      if (!row) {
        throw new NotFoundError(`Product not found: ${id}.`);
      }
      if (row.deletedAt) {
        throw new ConflictError(`Product is deleted: ${id}.`);
      }
    }
  }
}

function normalizeMembers(
  products: ReadonlyArray<CollectionProductInput>,
): Array<{ productId: string; sortOrder: number }> {
  const seen = new Set<string>();
  return products.map((product) => {
    if (seen.has(product.productId)) {
      throw new UnprocessableError('Each product can be in a collection only once.');
    }
    seen.add(product.productId);
    return {
      productId: product.productId,
      sortOrder: product.sortOrder ?? 0,
    };
  });
}

async function assertCollectionWritableInTx(
  tx: Prisma.TransactionClient,
  collectionId: string,
): Promise<void> {
  const collection = await tx.collection.findUnique({
    where: { id: collectionId },
    select: { id: true, deletedAt: true },
  });
  if (!collection) {
    throw new NotFoundError('Collection not found.');
  }
  if (collection.deletedAt) {
    throw new ConflictError('A deleted collection cannot be updated.');
  }
}
