export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: 'SIMPLE' | 'VARIANT';
  sku: string | null;
  priceCents: number | null;
  salePriceCents: number | null;
  inventoryQuantity: number | null;
  reservedQuantity: number | null;
  availableQuantity: number | null;
  lowStockThreshold: number | null;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  categoryId: string;
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  weightGrams: number | null;
};

export type AdminProductVariant = {
  id: string;
  productId: string;
  sku: string;
  name: string | null;
  priceCents: number;
  salePriceCents: number | null;
  inventoryQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED';
  isActive: boolean;
  sortOrder: number;
  optionValues: { attributeId: string; attributeValueId: string }[];
};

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
};

export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  imagePublicId: string | null;
  isActive: boolean;
  deletedAt: string | null;
  attributes?: {
    attributeId: string;
    isRequired: boolean;
    isVariantDefining: boolean;
    sortOrder: number;
    attribute: { id: string; name: string; slug: string; type: string; unit: string | null; isActive: boolean };
  }[];
};

export type AdminCollection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  imagePublicId: string | null;
  isActive: boolean;
  deletedAt: string | null;
  products?: { productId: string; sortOrder: number }[];
};

export type AdminAttribute = {
  id: string;
  name: string;
  slug: string;
  type: 'SELECT' | 'SPECIFICATION';
  unit: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type AdminAttributeValue = {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
};
