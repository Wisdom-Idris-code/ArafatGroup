import type { AttributeType, Prisma } from '../../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';

export type EffectiveCategoryAttribute = {
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
  attribute: {
    id: string;
    name: string;
    slug: string;
    type: AttributeType;
    unit: string | null;
    isActive: boolean;
  };
};

/**
 * Returns the effective attribute set for a category: the union of the
 * assignments on the category and all its ancestors. When an attribute is
 * assigned more than once, the deepest assignment controls its flags.
 * The helper reads through tx and never opens a transaction.
 */
export async function getEffectiveCategoryAttributes(
  tx: Prisma.TransactionClient,
  categoryId: string,
): Promise<EffectiveCategoryAttribute[]> {
  const path: string[] = [];
  const visited = new Set<string>();
  let currentId: string | null = categoryId;

  // Walk from the category up to the root. path[0] is the deepest category.
  while (currentId !== null) {
    if (visited.has(currentId)) {
      throw new ConflictError('Category hierarchy contains a cycle.');
    }
    visited.add(currentId);

    const category: { id: string; parentId: string | null } | null =
      await tx.category.findUnique({
        where: { id: currentId },
        select: { id: true, parentId: true },
      });
    if (!category) {
      throw new NotFoundError(
        currentId === categoryId ? 'Category not found.' : 'Category parent not found.',
      );
    }

    path.push(category.id);
    currentId = category.parentId;
  }

  const assignments = await tx.categoryAttribute.findMany({
    where: { categoryId: { in: path } },
    select: {
      categoryId: true,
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
    },
  });

  const effective = new Map<string, EffectiveCategoryAttribute>();
  for (const pathCategoryId of path) {
    for (const assignment of assignments) {
      if (assignment.categoryId !== pathCategoryId) continue;
      if (effective.has(assignment.attributeId)) continue;
      effective.set(assignment.attributeId, {
        attributeId: assignment.attributeId,
        isRequired: assignment.isRequired,
        isVariantDefining: assignment.isVariantDefining,
        sortOrder: assignment.sortOrder,
        attribute: assignment.attribute,
      });
    }
  }

  return [...effective.values()].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.attributeId.localeCompare(b.attributeId),
  );
}
