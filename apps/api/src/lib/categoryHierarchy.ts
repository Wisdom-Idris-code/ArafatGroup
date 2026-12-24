import { ConflictError, NotFoundError } from './errors.js';

/** Maximum number of category levels, counted from the root (level 1) to a leaf (level 3). */
export const MAX_CATEGORY_DEPTH = 3;

export type HierarchyNode = {
  id: string;
  parentId: string | null;
};

function toNodeMap(nodes: ReadonlyArray<HierarchyNode>): Map<string, HierarchyNode> {
  return new Map(nodes.map((node) => [node.id, node]));
}

/** Returns the number of edges from a node to its deepest descendant. A leaf has height 0. */
function subtreeHeightOf(nodes: ReadonlyArray<HierarchyNode>, id: string): number {
  const childrenByParent = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.parentId === null) continue;
    const children = childrenByParent.get(node.parentId) ?? [];
    children.push(node.id);
    childrenByParent.set(node.parentId, children);
  }

  const visiting = new Set<string>();
  const walk = (currentId: string): number => {
    if (visiting.has(currentId)) {
      throw new ConflictError('Category hierarchy contains a cycle.');
    }
    visiting.add(currentId);
    let height = 0;
    for (const childId of childrenByParent.get(currentId) ?? []) {
      height = Math.max(height, 1 + walk(childId));
    }
    visiting.delete(currentId);
    return height;
  };

  return walk(id);
}

/**
 * Validates one parent assignment against the approved hierarchy rules.
 * nodes holds every non-deleted category. categoryId is null for a new
 * category, and the moved category id for an update.
 * The call throws ConflictError for a cycle or for a tree deeper than 3 levels,
 * and NotFoundError when the parent is not in nodes.
 */
export function assertParentAssignmentValid(
  nodes: ReadonlyArray<HierarchyNode>,
  categoryId: string | null,
  newParentId: string | null,
): void {
  if (newParentId !== null && newParentId === categoryId) {
    throw new ConflictError('Category hierarchy cannot contain a cycle.');
  }

  const nodesById = toNodeMap(nodes);
  let depth = 1;

  if (newParentId !== null) {
    const seen = new Set<string>();
    let currentId: string | null = newParentId;
    let parentDepth = 0;

    while (currentId !== null) {
      if (currentId === categoryId) {
        throw new ConflictError('Category hierarchy cannot contain a cycle.');
      }
      if (seen.has(currentId)) {
        throw new ConflictError('Category hierarchy contains a cycle.');
      }
      seen.add(currentId);
      const node = nodesById.get(currentId);
      if (!node) {
        throw new NotFoundError('Category parent not found.');
      }
      parentDepth += 1;
      currentId = node.parentId;
    }

    depth = parentDepth + 1;
  }

  const height = categoryId === null ? 0 : subtreeHeightOf(nodes, categoryId);
  if (depth + height > MAX_CATEGORY_DEPTH) {
    throw new ConflictError('Category hierarchy cannot exceed 3 levels.');
  }
}
