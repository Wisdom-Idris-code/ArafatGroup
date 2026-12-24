import type { EffectiveCategoryAttribute } from '../services/internal/categoryAttributes.js';

export type CategoryAttributeType = 'SELECT' | 'SPECIFICATION';

/** Public category fields. Soft-delete and active flags are never public. */
export type PublicCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  imagePublicId: string | null;
};

export type PublicCategoryTreeNode = PublicCategory & {
  children: PublicCategoryTreeNode[];
};

export type PublicCategoryAttribute = {
  attributeId: string;
  name: string;
  slug: string;
  type: CategoryAttributeType;
  unit: string | null;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
};

export type PublicCategoryDetail = PublicCategory & {
  attributes: PublicCategoryAttribute[];
};

/** Admin category fields. Includes active and soft-delete state. */
export type AdminCategory = PublicCategory & {
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type AdminCategoryAttribute = {
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
  attribute: {
    id: string;
    name: string;
    slug: string;
    type: CategoryAttributeType;
    unit: string | null;
    isActive: boolean;
  };
};

type CategoryAssignmentRow = {
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
  attribute: {
    id: string;
    name: string;
    slug: string;
    type: CategoryAttributeType;
    unit: string | null;
    isActive: boolean;
  };
};

export function toPublicCategory(row: PublicCategory): PublicCategory {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    imagePublicId: row.imagePublicId,
  };
}

export function toAdminCategory(row: AdminCategory): AdminCategory {
  return {
    ...toPublicCategory(row),
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/** Builds a nested tree from an ordered flat list. A node without an active parent becomes a root. */
export function buildCategoryTree(
  categories: ReadonlyArray<PublicCategory>,
): PublicCategoryTreeNode[] {
  const nodes = new Map<string, PublicCategoryTreeNode>();
  for (const category of categories) {
    nodes.set(category.id, { ...toPublicCategory(category), children: [] });
  }

  const roots: PublicCategoryTreeNode[] = [];
  for (const category of categories) {
    const node = nodes.get(category.id);
    if (!node) continue;
    const parent = category.parentId === null ? undefined : nodes.get(category.parentId);
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

/** Keeps only active attributes for a public response. */
export function toPublicCategoryAttributes(
  effective: ReadonlyArray<EffectiveCategoryAttribute>,
): PublicCategoryAttribute[] {
  return effective
    .filter((entry) => entry.attribute.isActive)
    .map((entry) => ({
      attributeId: entry.attributeId,
      name: entry.attribute.name,
      slug: entry.attribute.slug,
      type: entry.attribute.type,
      unit: entry.attribute.unit,
      isRequired: entry.isRequired,
      isVariantDefining: entry.isVariantDefining,
      sortOrder: entry.sortOrder,
    }));
}

export function toAdminCategoryAttribute(row: CategoryAssignmentRow): AdminCategoryAttribute {
  return {
    attributeId: row.attributeId,
    isRequired: row.isRequired,
    isVariantDefining: row.isVariantDefining,
    sortOrder: row.sortOrder,
    attribute: {
      id: row.attribute.id,
      name: row.attribute.name,
      slug: row.attribute.slug,
      type: row.attribute.type,
      unit: row.attribute.unit,
      isActive: row.attribute.isActive,
    },
  };
}
