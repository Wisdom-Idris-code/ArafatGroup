import type { DerivedAvailability, PublicStock } from '@arafat/shared';

export type PublicCategoryRef = {
  id: string;
  name: string;
  slug: string;
};

export type PublicProductImage = {
  cloudinaryPublicId: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

export type PublicProductVariant = {
  id: string;
  sku: string;
  name: string | null;
  priceCents: number;
  salePriceCents: number | null;
  effectivePriceCents: number;
  stock: PublicStock;
  availability: DerivedAvailability;
  isActive: boolean;
  sortOrder: number;
  optionValues: { attributeId: string; attributeValueId: string }[];
};

export type PublicPriceRange = {
  minCents: number;
  maxCents: number;
} | null;

export type PublicProductListItem = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  type: 'SIMPLE' | 'VARIANT';
  priceRange: PublicPriceRange;
  availability: DerivedAvailability;
  isFeatured: boolean;
  primaryImage: PublicProductImage | null;
  category: PublicCategoryRef;
  createdAt: string;
};

export type PublicProductDetail = PublicProductListItem & {
  description: string | null;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  attributes: { attributeId: string; value: string }[];
  updatedAt: string;
};

export type PublicProductListResult = {
  items: PublicProductListItem[];
  total: number;
  page: number;
  limit: number;
};
