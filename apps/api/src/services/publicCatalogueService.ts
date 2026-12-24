import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import type { AvailabilityMode } from '@arafat/shared';
import { NotFoundError } from '../lib/errors.js';
import { effectivePriceCents, priceRangesOverlap, deriveProductAvailability } from '../lib/catalogue.js';
import {
  toPublicProductDetail,
  toPublicProductListItem,
  type PublicProductRow,
} from '../mappers/publicProduct.js';

export type PublicProductListQuery = {
  page?: number;
  limit?: number;
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'featured';
  category?: string;
  collection?: string;
  q?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  availability?: string[];
  isFeatured?: boolean;
};

export type PublicProductListResult = {
  items: ReturnType<typeof toPublicProductListItem>[];
  total: number;
  page: number;
  limit: number;
};

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: {
    select: {
      cloudinaryPublicId: true,
      alt: true,
      width: true,
      height: true,
      format: true,
      sortOrder: true,
      isPrimary: true,
      variantId: true,
    },
  },
  variants: {
    where: { deletedAt: null },
    select: {
      id: true,
      sku: true,
      name: true,
      priceCents: true,
      salePriceCents: true,
      inventoryQuantity: true,
      reservedQuantity: true,
      lowStockThreshold: true,
      availabilityMode: true,
      isActive: true,
      sortOrder: true,
      optionValues: { select: { attributeId: true, attributeValueId: true } },
    },
  },
  attributes: { select: { attributeId: true, value: true } },
} satisfies Prisma.ProductInclude;

export class PublicCatalogueService {
  constructor(private readonly prisma: PrismaClient) {}

  async listProducts(query: PublicProductListQuery): Promise<PublicProductListResult> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 24));
    const sort = query.sort ?? 'newest';

    const categoryIds = query.category
      ? await this.getCategoryDescendantIds(query.category)
      : null;

    const products = await this.prisma.product.findMany({
      where: {
        status: 'PUBLISHED',
        deletedAt: null,
        category: { isActive: true, deletedAt: null },
      },
      include: productInclude,
    });

    const filtered = products
      .map((product) => product as unknown as PublicProductRow)
      .filter((product) => {
        if (categoryIds && !categoryIds.includes(product.category.id)) return false;

        if (query.collection) {
          // Collection membership is checked through a separate query.
        }

        if (query.q) {
          const term = query.q.toLowerCase();
          const haystack = [product.name, product.shortDescription, product.description]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(term)) return false;
        }

        const activeVariants = product.variants.filter((variant) => variant.isActive);
        const priceRange =
          product.type === 'SIMPLE'
            ? product.priceCents == null
              ? null
              : { minCents: effectivePriceCents(product.priceCents, product.salePriceCents), maxCents: effectivePriceCents(product.priceCents, product.salePriceCents) }
            : activeVariants.length === 0
              ? null
              : {
                  minCents: Math.min(...activeVariants.map((variant) => effectivePriceCents(variant.priceCents, variant.salePriceCents))),
                  maxCents: Math.max(...activeVariants.map((variant) => effectivePriceCents(variant.priceCents, variant.salePriceCents))),
                };

        if (product.type === 'VARIANT' && activeVariants.length === 0) return false;
        if (!priceRangesOverlap(priceRange, { minCents: query.minPriceCents, maxCents: query.maxPriceCents })) {
          return false;
        }

        const availability =
          product.type === 'SIMPLE'
            ? (null as unknown as string)
            : null;
        void availability;

        if (query.availability && query.availability.length > 0) {
          const derived =
            product.type === 'SIMPLE'
              ? deriveAvailabilitySimple(product)
              : deriveAvailabilityVariant(activeVariants);
          if (!query.availability.includes(derived)) return false;
        }

        if (query.isFeatured === true && !product.isFeatured) return false;
        if (query.isFeatured === false && product.isFeatured) return false;

        return true;
      });

    // Collection filter.
    let collectionFiltered = filtered;
    if (query.collection) {
      const links = await this.prisma.productCollection.findMany({
        where: { collectionId: query.collection },
        select: { productId: true },
      });
      const ids = new Set(links.map((link) => link.productId));
      collectionFiltered = filtered.filter((product) => ids.has(product.id));
    }

    collectionFiltered.sort((a, b) => {
      const aRange = computeRange(a);
      const bRange = computeRange(b);
      switch (sort) {
        case 'price-asc':
          return (aRange?.minCents ?? Number.MAX_SAFE_INTEGER) - (bRange?.minCents ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id);
        case 'price-desc':
          return (bRange?.maxCents ?? 0) - (aRange?.maxCents ?? 0) || a.id.localeCompare(b.id);
        case 'featured':
          return Number(b.isFeatured) - Number(a.isFeatured) || b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
        case 'newest':
        default:
          return b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
      }
    });

    const total = collectionFiltered.length;
    const start = (page - 1) * limit;
    const items = collectionFiltered.slice(start, start + limit).map(toPublicProductListItem);

    return { items, total, page, limit };
  }

  async getProductBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        slug,
        status: 'PUBLISHED',
        deletedAt: null,
        category: { isActive: true, deletedAt: null },
      },
      include: productInclude,
    });
    if (!product) {
      throw new NotFoundError('Product not found.');
    }
    const row = product as unknown as PublicProductRow;
    const activeVariants = row.variants.filter((variant) => variant.isActive);
    if (row.type === 'VARIANT' && activeVariants.length === 0) {
      throw new NotFoundError('Product not found.');
    }
    return toPublicProductDetail(row);
  }

  async listFeatured(limit = 8): Promise<ReturnType<typeof toPublicProductListItem>[]> {
    const result = await this.listProducts({ isFeatured: true, limit, page: 1, sort: 'newest' });
    return result.items;
  }

  private async getCategoryDescendantIds(rootSlugOrId: string): Promise<string[]> {
    // Accept either an id or a slug.
    const root = await this.prisma.category.findFirst({
      where: { OR: [{ id: rootSlugOrId }, { slug: rootSlugOrId }] },
      select: { id: true },
    });
    if (!root) return [];
    const all = await this.prisma.category.findMany({
      where: { deletedAt: null, isActive: true },
      select: { id: true, parentId: true },
    });
    const childrenByParent = new Map<string, string[]>();
    for (const category of all) {
      if (category.parentId) {
        const list = childrenByParent.get(category.parentId) ?? [];
        list.push(category.id);
        childrenByParent.set(category.parentId, list);
      }
    }
    const result: string[] = [];
    const stack = [root.id];
    while (stack.length > 0) {
      const id = stack.pop() as string;
      result.push(id);
      const children = childrenByParent.get(id) ?? [];
      stack.push(...children);
    }
    return result;
  }
}

function deriveAvailabilitySimple(product: PublicProductRow): string {
  return deriveAvailabilityFromStock(
    product.inventoryQuantity ?? 0,
    product.reservedQuantity ?? 0,
    product.lowStockThreshold ?? 0,
    product.availabilityMode,
  );
}

function deriveAvailabilityVariant(variants: PublicProductRow['variants']): string {
  const availabilities = variants.map((variant) =>
    deriveAvailabilityFromStock(
      variant.inventoryQuantity,
      variant.reservedQuantity,
      variant.lowStockThreshold,
      variant.availabilityMode,
    ),
  );
  // reuse deriveProductAvailability
  return deriveProductAvailability(availabilities as any);
}

function deriveAvailabilityFromStock(
  inventoryQuantity: number,
  reservedQuantity: number,
  lowStockThreshold: number,
  availabilityMode: AvailabilityMode,
): string {
  if (availabilityMode === 'DISCONTINUED') return 'DISCONTINUED';
  if (availabilityMode === 'PREORDER') return 'PREORDER';
  const available = Math.max(0, inventoryQuantity - reservedQuantity);
  if (available <= 0) return 'OUT_OF_STOCK';
  if (available <= lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function computeRange(product: PublicProductRow) {
  if (product.type === 'SIMPLE') {
    if (product.priceCents == null) return null;
    const effective = effectivePriceCents(product.priceCents, product.salePriceCents);
    return { minCents: effective, maxCents: effective };
  }
  const active = product.variants.filter((variant) => variant.isActive);
  if (active.length === 0) return null;
  const prices = active.map((variant) => effectivePriceCents(variant.priceCents, variant.salePriceCents));
  return { minCents: Math.min(...prices), maxCents: Math.max(...prices) };
}
