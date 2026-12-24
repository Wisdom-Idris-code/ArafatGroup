import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import type { PublicCategoryTreeNode } from '../mappers/category.js';
import { CategoryService } from './categoryService.js';

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  imagePublicId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type AttributeRow = {
  id: string;
  name: string;
  slug: string;
  type: 'SELECT' | 'SPECIFICATION';
  unit: string | null;
  isActive: boolean;
};

type AssignmentRow = {
  categoryId: string;
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
};

type ProductRow = {
  id: string;
  categoryId: string;
  deletedAt: Date | null;
};

function categoryRow(id: string, overrides: Partial<CategoryRow> = {}): CategoryRow {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    name: `Category ${id}`,
    slug: `category-${id}`,
    description: null,
    parentId: null,
    sortOrder: 0,
    isActive: true,
    imagePublicId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
}

function attributeRow(id: string, overrides: Partial<AttributeRow> = {}): AttributeRow {
  return {
    id,
    name: `Attribute ${id}`,
    slug: `attribute-${id}`,
    type: 'SPECIFICATION',
    unit: null,
    isActive: true,
    ...overrides,
  };
}

function matchesWhere(
  row: Record<string, unknown>,
  where?: Record<string, unknown>,
): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    const value = row[key];
    if (expected === null) {
      if (value !== null) return false;
      continue;
    }
    if (typeof expected === 'object' && expected !== null) {
      const record = expected as { in?: unknown[] };
      if (record.in) {
        if (!record.in.includes(value)) return false;
        continue;
      }
    }
    if (value !== expected) return false;
  }
  return true;
}

function projectRow(
  row: Record<string, unknown>,
  select?: Record<string, unknown>,
): Record<string, unknown> {
  if (!select) return { ...row };
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(select)) {
    if (select[key]) result[key] = row[key];
  }
  return result;
}

function createFakePrisma(
  seed: Partial<{
    categories: CategoryRow[];
    attributes: AttributeRow[];
    assignments: AssignmentRow[];
    products: ProductRow[];
  }> = {},
) {
  const categories = [...(seed.categories ?? [])];
  const attributes = [...(seed.attributes ?? [])];
  const assignments = [...(seed.assignments ?? [])];
  const products = [...(seed.products ?? [])];
  const events: string[] = [];
  const lockCalls: Array<{ sql: string; values: unknown[] }> = [];
  const transactions: number[] = [];
  let categoryCounter = 0;

  const sortCategories = (rows: CategoryRow[]) =>
    [...rows].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      return fn(client);
    },
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      events.push('lock');
      lockCalls.push({ sql: strings.join('?'), values });
      return [{ pg_advisory_xact_lock: null }];
    },
    category: {
      findMany: async (args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {}) => {
        events.push('category.findMany');
        return sortCategories(categories.filter((row) => matchesWhere(row, args.where))).map(
          (row) => projectRow(row, args.select),
        );
      },
      findUnique: async (args: { where: { id: string }; select?: Record<string, unknown> }) => {
        events.push('category.findUnique');
        const row = categories.find((category) => category.id === args.where.id);
        return row ? projectRow(row, args.select) : null;
      },
      findFirst: async (args: { where?: Record<string, unknown>; select?: Record<string, unknown> }) => {
        events.push('category.findFirst');
        const row = categories.find((category) => matchesWhere(category, args.where));
        return row ? projectRow(row, args.select) : null;
      },
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('category.count');
        return categories.filter((category) => matchesWhere(category, args.where)).length;
      },
      create: async (args: {
        data: {
          name: string;
          slug: string;
          description?: string | null;
          parentId?: string | null;
          sortOrder?: number;
          isActive?: boolean;
          imagePublicId?: string | null;
        };
        select?: Record<string, unknown>;
      }) => {
        events.push('category.create');
        categoryCounter += 1;
        const now = new Date(`2026-02-01T00:00:${String(categoryCounter).padStart(2, '0')}.000Z`);
        const row: CategoryRow = {
          id: `new-cat-${categoryCounter}`,
          name: args.data.name,
          slug: args.data.slug,
          description: args.data.description ?? null,
          parentId: args.data.parentId ?? null,
          sortOrder: args.data.sortOrder ?? 0,
          isActive: args.data.isActive ?? true,
          imagePublicId: args.data.imagePublicId ?? null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        categories.push(row);
        return projectRow(row, args.select);
      },
      update: async (args: {
        where: { id: string };
        data: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        events.push('category.update');
        const row = categories.find((category) => category.id === args.where.id);
        if (!row) throw new Error('Fake category row is missing.');
        Object.assign(row, args.data, { updatedAt: new Date('2026-03-01T00:00:00.000Z') });
        return projectRow(row, args.select);
      },
    },
    categoryAttribute: {
      findMany: async (args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {}) => {
        events.push('categoryAttribute.findMany');
        return assignments
          .filter((assignment) => matchesWhere(assignment, args.where))
          .map((assignment) => {
            const row: Record<string, unknown> = { ...assignment };
            if (args.select?.attribute) {
              const attribute = attributes.find((item) => item.id === assignment.attributeId);
              if (attribute) row.attribute = { ...attribute };
            }
            return row;
          });
      },
      deleteMany: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('categoryAttribute.deleteMany');
        const before = assignments.length;
        const remaining = assignments.filter((assignment) => !matchesWhere(assignment, args.where));
        assignments.splice(0, assignments.length, ...remaining);
        return { count: before - assignments.length };
      },
      createMany: async (args: { data: AssignmentRow[] }) => {
        events.push('categoryAttribute.createMany');
        for (const item of args.data) {
          assignments.push({ ...item });
        }
        return { count: args.data.length };
      },
    },
    attribute: {
      findMany: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('attribute.findMany');
        return attributes
          .filter((attribute) => matchesWhere(attribute, args.where))
          .map((attribute) => ({ id: attribute.id, isActive: attribute.isActive }));
      },
    },
    product: {
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('product.count');
        return products.filter((product) => matchesWhere(product, args.where)).length;
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    state: { categories, attributes, assignments, products },
    events,
    lockCalls,
    transactions,
  };
}

test('createCategory with no parent skips the hierarchy lock and applies defaults', async () => {
  const fake = createFakePrisma();
  const service = new CategoryService(fake.prisma);

  const created = await service.createCategory({ name: 'Living Room' });

  assert.equal(created.slug, 'living-room');
  assert.equal(created.parentId, null);
  assert.equal(created.sortOrder, 0);
  assert.equal(created.isActive, true);
  assert.equal(created.imagePublicId, null);
  assert.equal(fake.lockCalls.length, 0);
  assert.equal(fake.transactions.length, 1);
  assert.equal(fake.state.categories.length, 1);
});

test('createCategory with a parent takes the lock before the hierarchy read', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('root')],
  });
  const service = new CategoryService(fake.prisma);

  const created = await service.createCategory({ name: 'Sofas', parentId: 'root' });

  assert.equal(created.parentId, 'root');
  assert.equal(fake.lockCalls.length, 1);
  assert.ok(fake.lockCalls[0]?.values.includes(740500001));

  const lockIndex = fake.events.indexOf('lock');
  const hierarchyReadIndex = fake.events.indexOf('category.findMany');
  assert.ok(lockIndex >= 0);
  assert.ok(hierarchyReadIndex > lockIndex);
  assert.equal(fake.transactions.length, 1);
});

test('createCategory accepts level 3 and rejects level 4 with 409', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root'),
      categoryRow('child', { parentId: 'root' }),
      categoryRow('grandchild', { parentId: 'child' }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  const level3 = await service.createCategory({ name: 'Level 3', parentId: 'child' });
  assert.equal(level3.parentId, 'child');

  await assert.rejects(
    service.createCategory({ name: 'Level 4', parentId: 'grandchild' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Category hierarchy cannot exceed 3 levels.',
  );
  assert.equal(fake.state.categories.length, 4);
  assert.equal(fake.events.filter((event) => event === 'category.create').length, 1);
});

test('createCategory rejects a missing or deleted parent', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('deleted-parent', { deletedAt: new Date('2026-01-02T00:00:00.000Z') })],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.createCategory({ name: 'Orphan', parentId: 'missing' }),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Parent category not found.',
  );
  await assert.rejects(
    service.createCategory({ name: 'Orphan', parentId: 'deleted-parent' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Parent category is deleted.',
  );
  assert.equal(fake.events.includes('category.create'), false);
  assert.equal(fake.state.categories.length, 1);
});

test('createCategory rejects an empty slug after name normalisation', async () => {
  const fake = createFakePrisma();
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.createCategory({ name: '!!!' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Category name must contain at least one letter or number.',
  );
  assert.equal(fake.state.categories.length, 0);
});

test('createCategory validates attributes and writes assignments in the same transaction', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('a1'), attributeRow('a2', { isActive: false })],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.createCategory({ name: 'Sofas', attributes: [{ attributeId: 'a1' }, { attributeId: 'a2' }] }),
    (error: unknown) => error instanceof UnprocessableError && error.message === 'Attribute is inactive: a2.',
  );
  await assert.rejects(
    service.createCategory({ name: 'Sofas', attributes: [{ attributeId: 'missing' }] }),
    (error: unknown) =>
      error instanceof UnprocessableError && error.message === 'Attribute does not exist: missing.',
  );
  assert.equal(fake.events.includes('category.create'), false);

  const created = await service.createCategory({
    name: 'Sofas',
    attributes: [{ attributeId: 'a1', isRequired: true }],
  });

  assert.equal(fake.state.assignments.length, 1);
  assert.deepEqual(fake.state.assignments[0], {
    categoryId: created.id,
    attributeId: 'a1',
    isRequired: true,
    isVariantDefining: false,
    sortOrder: 0,
  });
});

test('updateCategory without a parent change does not take the lock', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('cat-1')],
  });
  const service = new CategoryService(fake.prisma);

  const updated = await service.updateCategory('cat-1', {
    name: 'New name',
    sortOrder: 4,
    description: null,
    imagePublicId: null,
  });

  assert.equal(updated.name, 'New name');
  assert.equal(updated.sortOrder, 4);
  assert.equal(fake.lockCalls.length, 0);
  assert.equal(fake.transactions.length, 1);
});

test('updateCategory can set the same parent without taking the lock', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('root'), categoryRow('child', { parentId: 'root' })],
  });
  const service = new CategoryService(fake.prisma);

  const updated = await service.updateCategory('child', { parentId: 'root', sortOrder: 2 });

  assert.equal(updated.parentId, 'root');
  assert.equal(fake.lockCalls.length, 0);
});

test('updateCategory rejects a cycle with 409 and writes nothing', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root'),
      categoryRow('child', { parentId: 'root' }),
      categoryRow('grandchild', { parentId: 'child' }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.updateCategory('root', { parentId: 'grandchild' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Category hierarchy cannot contain a cycle.',
  );
  await assert.rejects(
    service.updateCategory('root', { parentId: 'root' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Category hierarchy cannot contain a cycle.',
  );
  assert.equal(fake.events.includes('category.update'), false);
  assert.equal(fake.state.categories.find((category) => category.id === 'root')?.parentId, null);
});

test('updateCategory rejects a parent change that would deepen its subtree past 3 levels', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root'),
      categoryRow('child', { parentId: 'root' }),
      categoryRow('grandchild', { parentId: 'child' }),
      categoryRow('other-root'),
      categoryRow('other-child', { parentId: 'other-root' }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.updateCategory('child', { parentId: 'other-child' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Category hierarchy cannot exceed 3 levels.',
  );
  assert.equal(fake.state.categories.find((category) => category.id === 'child')?.parentId, 'root');

  const moved = await service.updateCategory('child', { parentId: 'other-root' });
  assert.equal(moved.parentId, 'other-root');
  assert.equal(fake.lockCalls.length, 2);
});

test('updateCategory can clear the parent and reject missing or deleted parents', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root'),
      categoryRow('child', { parentId: 'root' }),
      categoryRow('deleted-parent', { deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  const cleared = await service.updateCategory('child', { parentId: null });
  assert.equal(cleared.parentId, null);
  assert.equal(fake.lockCalls.length, 1);

  await assert.rejects(
    service.updateCategory('child', { parentId: 'missing' }),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Parent category not found.',
  );
  await assert.rejects(
    service.updateCategory('child', { parentId: 'deleted-parent' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Parent category is deleted.',
  );
});

test('updateCategory rejects a missing or deleted category', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('deleted', { deletedAt: new Date('2026-01-02T00:00:00.000Z') })],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.updateCategory('missing', { name: 'Name' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
  await assert.rejects(
    service.updateCategory('deleted', { parentId: 'root' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'A deleted category cannot be updated.',
  );
  assert.equal(fake.lockCalls.length, 0);
});

test('softDeleteCategory returns 409 for non-deleted children and products', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('parent'),
      categoryRow('child', { parentId: 'parent' }),
      categoryRow('with-product'),
    ],
    products: [{ id: 'prod-1', categoryId: 'with-product', deletedAt: null }],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.softDeleteCategory('parent'),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'Category has non-deleted child categories.',
  );
  await assert.rejects(
    service.softDeleteCategory('with-product'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category has non-deleted products.',
  );

  assert.equal(fake.events.includes('categoryAttribute.deleteMany'), false);
  assert.equal(fake.events.includes('category.update'), false);
  assert.equal(fake.state.categories.every((category) => category.deletedAt === null), true);
});

test('softDeleteCategory removes attribute assignments and sets deletedAt and isActive', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root'),
      categoryRow('cat-1', { parentId: 'root' }),
      categoryRow('deleted-child', { parentId: 'cat-1', deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
    attributes: [attributeRow('a1')],
    assignments: [
      { categoryId: 'cat-1', attributeId: 'a1', isRequired: false, isVariantDefining: false, sortOrder: 0 },
      { categoryId: 'root', attributeId: 'a1', isRequired: false, isVariantDefining: false, sortOrder: 0 },
    ],
  });
  const service = new CategoryService(fake.prisma);

  const deleted = await service.softDeleteCategory('cat-1');

  assert.equal(fake.transactions.length, 1);
  assert.equal(fake.lockCalls.length, 1);
  assert.equal(deleted.isActive, false);
  assert.ok(deleted.deletedAt instanceof Date);
  assert.deepEqual(
    fake.state.assignments.map((assignment) => assignment.categoryId),
    ['root'],
  );
  const row = fake.state.categories.find((category) => category.id === 'cat-1');
  assert.equal(row?.isActive, false);
  assert.ok(row?.deletedAt instanceof Date);
});

test('softDeleteCategory rejects a missing or already deleted category', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('deleted', { deletedAt: new Date('2026-01-02T00:00:00.000Z') })],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.softDeleteCategory('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
  await assert.rejects(
    service.softDeleteCategory('deleted'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category is already deleted.',
  );
});

test('replaceCategoryAttributes checks attributes before deleting the old set', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('cat-1')],
    attributes: [attributeRow('a1'), attributeRow('a2', { isActive: false })],
    assignments: [
      { categoryId: 'cat-1', attributeId: 'a1', isRequired: false, isVariantDefining: false, sortOrder: 0 },
    ],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.replaceCategoryAttributes('cat-1', [{ attributeId: 'a2' }]),
    (error: unknown) => error instanceof UnprocessableError && error.message === 'Attribute is inactive: a2.',
  );
  await assert.rejects(
    service.replaceCategoryAttributes('cat-1', [{ attributeId: 'a1' }, { attributeId: 'a1' }]),
    (error: unknown) =>
      error instanceof UnprocessableError && error.message === 'Each attribute can be assigned only once.',
  );
  assert.equal(fake.events.includes('categoryAttribute.deleteMany'), false);
  assert.equal(fake.state.assignments.length, 1);

  const saved = await service.replaceCategoryAttributes('cat-1', [
    { attributeId: 'a1', isRequired: true, isVariantDefining: true, sortOrder: 3 },
  ]);
  // The inactive-attribute call opened a transaction and rolled back. The duplicate call failed before it.
  assert.equal(fake.transactions.length, 2);
  assert.equal(saved.length, 1);
  assert.equal(saved[0]?.attributeId, 'a1');
  assert.equal(saved[0]?.isRequired, true);
  assert.equal(saved[0]?.isVariantDefining, true);
  assert.equal(saved[0]?.sortOrder, 3);
  assert.equal(saved[0]?.attribute.id, 'a1');
});

test('replaceCategoryAttributes rejects missing and deleted categories', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('deleted', { deletedAt: new Date('2026-01-02T00:00:00.000Z') })],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.replaceCategoryAttributes('missing', []),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
  await assert.rejects(
    service.replaceCategoryAttributes('deleted', []),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'A deleted category cannot be updated.',
  );
});

test('public category list returns only active non-deleted categories and can build a tree', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root', { sortOrder: 0 }),
      categoryRow('child', { parentId: 'root', sortOrder: 1 }),
      categoryRow('inactive', { isActive: false, sortOrder: 2 }),
      categoryRow('deleted', { deletedAt: new Date('2026-01-02T00:00:00.000Z'), sortOrder: 3 }),
      categoryRow('child-of-inactive', { parentId: 'inactive', sortOrder: 4 }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  const flat = await service.listPublicCategories();
  assert.deepEqual(
    flat.map((category) => category.id),
    ['root', 'child', 'child-of-inactive'],
  );
  assert.equal('isActive' in (flat[0] as object), false);

  const tree = (await service.listPublicCategories({ tree: true })) as PublicCategoryTreeNode[];
  assert.equal(tree.length, 2);
  assert.equal(tree[0]?.id, 'root');
  assert.deepEqual(
    tree[0]?.children.map((category) => category.id),
    ['child'],
  );
  assert.equal(tree[1]?.id, 'child-of-inactive');
  assert.equal(fake.transactions.length, 0);
});

test('public category detail uses the effective attribute set and hides inactive attributes', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('root', { slug: 'root' }),
      categoryRow('child', { slug: 'child', parentId: 'root' }),
    ],
    attributes: [
      attributeRow('a1', { type: 'SELECT' }),
      attributeRow('a2', { isActive: false }),
    ],
    assignments: [
      { categoryId: 'root', attributeId: 'a1', isRequired: true, isVariantDefining: false, sortOrder: 1 },
      { categoryId: 'child', attributeId: 'a1', isRequired: false, isVariantDefining: true, sortOrder: 5 },
      { categoryId: 'root', attributeId: 'a2', isRequired: false, isVariantDefining: false, sortOrder: 2 },
    ],
  });
  const service = new CategoryService(fake.prisma);

  const detail = await service.getPublicCategoryBySlug('child');

  assert.equal(detail.id, 'child');
  assert.equal(detail.attributes.length, 1);
  assert.deepEqual(detail.attributes[0], {
    attributeId: 'a1',
    name: 'Attribute a1',
    slug: 'attribute-a1',
    type: 'SELECT',
    unit: null,
    isRequired: false,
    isVariantDefining: true,
    sortOrder: 5,
  });
  assert.equal(fake.transactions.length, 0);

  await assert.rejects(
    service.getPublicCategoryBySlug('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
});

test('public category detail excludes inactive and deleted categories', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('inactive', { slug: 'inactive', isActive: false }),
      categoryRow('deleted', { slug: 'deleted', deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  await assert.rejects(
    service.getPublicCategoryBySlug('inactive'),
    (error: unknown) => error instanceof NotFoundError,
  );
  await assert.rejects(
    service.getPublicCategoryBySlug('deleted'),
    (error: unknown) => error instanceof NotFoundError,
  );
});

test('admin list includes inactive categories and deleted categories only when requested', async () => {
  const fake = createFakePrisma({
    categories: [
      categoryRow('active'),
      categoryRow('inactive', { isActive: false }),
      categoryRow('deleted', { deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CategoryService(fake.prisma);

  const defaultList = await service.listAdminCategories();
  assert.deepEqual(
    defaultList.map((category) => category.id),
    ['active', 'inactive'],
  );

  const allList = await service.listAdminCategories({ includeDeleted: true });
  assert.deepEqual(
    allList.map((category) => category.id),
    ['active', 'deleted', 'inactive'],
  );
  assert.equal(fake.transactions.length, 0);
});

test('admin category detail returns its own attribute assignments', async () => {
  const fake = createFakePrisma({
    categories: [categoryRow('cat-1')],
    attributes: [attributeRow('a1', { type: 'SELECT', unit: 'cm' })],
    assignments: [
      { categoryId: 'cat-1', attributeId: 'a1', isRequired: true, isVariantDefining: true, sortOrder: 1 },
    ],
  });
  const service = new CategoryService(fake.prisma);

  const detail = await service.getAdminCategoryById('cat-1');

  assert.equal(detail.id, 'cat-1');
  assert.equal(detail.attributes.length, 1);
  assert.deepEqual(detail.attributes[0], {
    attributeId: 'a1',
    isRequired: true,
    isVariantDefining: true,
    sortOrder: 1,
    attribute: {
      id: 'a1',
      name: 'Attribute a1',
      slug: 'attribute-a1',
      type: 'SELECT',
      unit: 'cm',
      isActive: true,
    },
  });

  await assert.rejects(
    service.getAdminCategoryById('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
});
