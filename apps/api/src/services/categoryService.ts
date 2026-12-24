import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import {
  assertParentAssignmentValid,
  type HierarchyNode,
} from '../lib/categoryHierarchy.js';
import { slugify } from '../lib/slug.js';
import {
  buildCategoryTree,
  toAdminCategory,
  toAdminCategoryAttribute,
  toPublicCategory,
  toPublicCategoryAttributes,
  type AdminCategory,
  type AdminCategoryAttribute,
  type PublicCategory,
  type PublicCategoryDetail,
  type PublicCategoryTreeNode,
} from '../mappers/category.js';
import { getEffectiveCategoryAttributes } from './internal/categoryAttributes.js';
import { acquireCategoryHierarchyLock } from './internal/locks.js';

export type CategoryAttributeAssignmentInput = {
  attributeId: string;
  isRequired?: boolean;
  isVariantDefining?: boolean;
  sortOrder?: number;
};

export type NormalizedCategoryAttributeAssignment = {
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
};

export type CreateCategoryInput = {
  name: string;
  slug?: string;
  description?: string;
  parentId?: string;
  sortOrder?: number;
  isActive?: boolean;
  imagePublicId?: string;
  attributes?: CategoryAttributeAssignmentInput[];
};

export type UpdateCategoryInput = {
  name?: string;
  slug?: string;
  description?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  imagePublicId?: string | null;
};

const publicCategorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  parentId: true,
  sortOrder: true,
  imagePublicId: true,
} satisfies Prisma.CategorySelect;

const adminCategorySelect = {
  ...publicCategorySelect,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.CategorySelect;

const categoryAssignmentSelect = {
  attributeId: true,
  isRequired: true,
  isVariantDefining: true,
  sortOrder: true,
  attribute: {
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
      unit: true,
      isActive: true,
    },
  },
} satisfies Prisma.CategoryAttributeSelect;

/**
 * Category service: category writes, hierarchy safeguards, attribute assignment
 * replacement and public/admin reads. Each write method owns one transaction.
 * Read-only methods run directly through Prisma without a transaction.
 */
export class CategoryService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPublicCategories(
    options: { tree?: boolean } = {},
  ): Promise<PublicCategory[] | PublicCategoryTreeNode[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: publicCategorySelect,
    });
    const categories = rows.map(toPublicCategory);
    if (options.tree) {
      return buildCategoryTree(categories);
    }
    return categories;
  }

  async getPublicCategoryBySlug(slug: string): Promise<PublicCategoryDetail> {
    const row = await this.prisma.category.findFirst({
      where: { slug, isActive: true, deletedAt: null },
      select: publicCategorySelect,
    });
    if (!row) {
      throw new NotFoundError('Category not found.');
    }
    const effective = await getEffectiveCategoryAttributes(
      this.prisma as unknown as Prisma.TransactionClient,
      row.id,
    );
    return {
      ...toPublicCategory(row),
      attributes: toPublicCategoryAttributes(effective),
    };
  }

  async listAdminCategories(
    options: { includeDeleted?: boolean } = {},
  ): Promise<AdminCategory[]> {
    const rows = await this.prisma.category.findMany({
      where: options.includeDeleted ? {} : { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: adminCategorySelect,
    });
    return rows.map(toAdminCategory);
  }

  async getAdminCategoryById(
    id: string,
  ): Promise<AdminCategory & { attributes: AdminCategoryAttribute[] }> {
    const row = await this.prisma.category.findUnique({
      where: { id },
      select: adminCategorySelect,
    });
    if (!row) {
      throw new NotFoundError('Category not found.');
    }
    const assignments = await this.prisma.categoryAttribute.findMany({
      where: { categoryId: id },
      orderBy: [{ sortOrder: 'asc' }, { attributeId: 'asc' }],
      select: categoryAssignmentSelect,
    });
    return {
      ...toAdminCategory(row),
      attributes: assignments.map(toAdminCategoryAttribute),
    };
  }

  async createCategory(input: CreateCategoryInput): Promise<AdminCategory> {
    const parentId = input.parentId ?? null;
    const assignments = normalizeAssignments(input.attributes ?? []);
    const slug = input.slug ?? slugify(input.name);
    if (!slug) {
      throw new UnprocessableError('Category name must contain at least one letter or number.');
    }

    return this.prisma.$transaction(async (tx) => {
      if (parentId !== null) {
        // The lock is taken before any hierarchy read. Release is at commit or rollback.
        await acquireCategoryHierarchyLock(tx);
        await assertParentExistsInTx(tx, parentId);
        const nodes = await readHierarchyNodesInTx(tx);
        assertParentAssignmentValid(nodes, null, parentId);
      }

      if (assignments.length > 0) {
        await assertAttributesActiveInTx(tx, assignments);
      }

      const created = await tx.category.create({
        data: {
          name: input.name,
          slug,
          description: input.description ?? null,
          parentId,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
          imagePublicId: input.imagePublicId ?? null,
        },
        select: adminCategorySelect,
      });

      if (assignments.length > 0) {
        await writeAssignmentsInTx(tx, created.id, assignments);
      }

      return toAdminCategory(created);
    });
  }

  async updateCategory(id: string, patch: UpdateCategoryInput): Promise<AdminCategory> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.category.findUnique({
        where: { id },
        select: { id: true, parentId: true, deletedAt: true },
      });
      if (!current) {
        throw new NotFoundError('Category not found.');
      }
      if (current.deletedAt) {
        throw new ConflictError('A deleted category cannot be updated.');
      }

      const parentProvided = patch.parentId !== undefined;
      const requestedParentId = parentProvided ? (patch.parentId ?? null) : null;
      let parentChanged = parentProvided && requestedParentId !== current.parentId;

      if (parentChanged) {
        // A parent change takes the hierarchy lock before the hierarchy read.
        await acquireCategoryHierarchyLock(tx);
        const lockedCurrent = await tx.category.findUnique({
          where: { id },
          select: { id: true, parentId: true, deletedAt: true },
        });
        if (!lockedCurrent) {
          throw new NotFoundError('Category not found.');
        }
        if (lockedCurrent.deletedAt) {
          throw new ConflictError('A deleted category cannot be updated.');
        }

        parentChanged = requestedParentId !== lockedCurrent.parentId;
        if (parentChanged) {
          if (requestedParentId !== null) {
            await assertParentExistsInTx(tx, requestedParentId);
          }
          const nodes = await readHierarchyNodesInTx(tx);
          assertParentAssignmentValid(nodes, id, requestedParentId);
        }
      }

      const data: Prisma.CategoryUncheckedUpdateInput = {};
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.slug !== undefined) data.slug = patch.slug;
      if (patch.description !== undefined) data.description = patch.description;
      if (parentChanged) data.parentId = requestedParentId;
      if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
      if (patch.isActive !== undefined) data.isActive = patch.isActive;
      if (patch.imagePublicId !== undefined) data.imagePublicId = patch.imagePublicId;

      const updated = await tx.category.update({
        where: { id },
        data,
        select: adminCategorySelect,
      });
      return toAdminCategory(updated);
    });
  }

  async softDeleteCategory(id: string): Promise<AdminCategory> {
    return this.prisma.$transaction(async (tx) => {
      // The hierarchy lock stops a concurrent create-with-parent from attaching
      // a child after the child check.
      await acquireCategoryHierarchyLock(tx);

      const current = await tx.category.findUnique({
        where: { id },
        select: { id: true, deletedAt: true },
      });
      if (!current) {
        throw new NotFoundError('Category not found.');
      }
      if (current.deletedAt) {
        throw new ConflictError('Category is already deleted.');
      }

      const childCount = await tx.category.count({
        where: { parentId: id, deletedAt: null },
      });
      if (childCount > 0) {
        throw new ConflictError('Category has non-deleted child categories.');
      }

      const productCount = await tx.product.count({
        where: { categoryId: id, deletedAt: null },
      });
      if (productCount > 0) {
        throw new ConflictError('Category has non-deleted products.');
      }

      await tx.categoryAttribute.deleteMany({ where: { categoryId: id } });
      const updated = await tx.category.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
        select: adminCategorySelect,
      });
      return toAdminCategory(updated);
    });
  }

  async replaceCategoryAttributes(
    categoryId: string,
    attributes: CategoryAttributeAssignmentInput[],
  ): Promise<AdminCategoryAttribute[]> {
    const assignments = normalizeAssignments(attributes);

    return this.prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id: categoryId },
        select: { id: true, deletedAt: true },
      });
      if (!category) {
        throw new NotFoundError('Category not found.');
      }
      if (category.deletedAt) {
        throw new ConflictError('A deleted category cannot be updated.');
      }

      if (assignments.length > 0) {
        await assertAttributesActiveInTx(tx, assignments);
      }
      await tx.categoryAttribute.deleteMany({ where: { categoryId } });
      if (assignments.length > 0) {
        await writeAssignmentsInTx(tx, categoryId, assignments);
      }

      const saved = await tx.categoryAttribute.findMany({
        where: { categoryId },
        orderBy: [{ sortOrder: 'asc' }, { attributeId: 'asc' }],
        select: categoryAssignmentSelect,
      });
      return saved.map(toAdminCategoryAttribute);
    });
  }
}

function normalizeAssignments(
  assignments: ReadonlyArray<CategoryAttributeAssignmentInput>,
): NormalizedCategoryAttributeAssignment[] {
  const seen = new Set<string>();
  return assignments.map((assignment) => {
    if (seen.has(assignment.attributeId)) {
      throw new UnprocessableError('Each attribute can be assigned only once.');
    }
    seen.add(assignment.attributeId);
    return {
      attributeId: assignment.attributeId,
      isRequired: assignment.isRequired ?? false,
      isVariantDefining: assignment.isVariantDefining ?? false,
      sortOrder: assignment.sortOrder ?? 0,
    };
  });
}

async function assertParentExistsInTx(
  tx: Prisma.TransactionClient,
  parentId: string,
): Promise<void> {
  const parent = await tx.category.findUnique({
    where: { id: parentId },
    select: { id: true, deletedAt: true },
  });
  if (!parent) {
    throw new NotFoundError('Parent category not found.');
  }
  if (parent.deletedAt) {
    throw new ConflictError('Parent category is deleted.');
  }
}

async function readHierarchyNodesInTx(tx: Prisma.TransactionClient): Promise<HierarchyNode[]> {
  return tx.category.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true },
  });
}

async function assertAttributesActiveInTx(
  tx: Prisma.TransactionClient,
  assignments: ReadonlyArray<NormalizedCategoryAttributeAssignment>,
): Promise<void> {
  const ids = assignments.map((assignment) => assignment.attributeId);
  const rows = await tx.attribute.findMany({
    where: { id: { in: ids } },
    select: { id: true, isActive: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));

  for (const id of ids) {
    const row = byId.get(id);
    if (!row) {
      throw new UnprocessableError(`Attribute does not exist: ${id}.`);
    }
    if (!row.isActive) {
      throw new UnprocessableError(`Attribute is inactive: ${id}.`);
    }
  }
}

async function writeAssignmentsInTx(
  tx: Prisma.TransactionClient,
  categoryId: string,
  assignments: ReadonlyArray<NormalizedCategoryAttributeAssignment>,
): Promise<void> {
  await tx.categoryAttribute.createMany({
    data: assignments.map((assignment) => ({
      categoryId,
      attributeId: assignment.attributeId,
      isRequired: assignment.isRequired,
      isVariantDefining: assignment.isVariantDefining,
      sortOrder: assignment.sortOrder,
    })),
  });
}
