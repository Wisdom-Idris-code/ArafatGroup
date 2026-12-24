import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import type { CategoryService } from './categoryService.js';

// Integration and concurrency tests for CategoryService.
// They run only when TEST_DATABASE_URL points to a disposable PostgreSQL
// database. They never use live Supabase URLs. Every test row uses a unique
// slug prefix and is removed in the test cleanup.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) {
    await sharedClient.$disconnect();
  }
});

async function getIntegration(): Promise<{ client: PrismaClient; service: CategoryService }> {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const serviceModule = await import('./categoryService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return { client, service: new serviceModule.CategoryService(client) };
}

function uniquePrefix(): string {
  return `p5-step5-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanup(client: PrismaClient, prefix: string): Promise<void> {
  const categories = await client.category.findMany({
    where: { slug: { startsWith: prefix } },
    select: { id: true, parentId: true },
  });
  const byId = new Map(categories.map((category) => [category.id, category]));
  const depthOf = (id: string): number => {
    let depth = 0;
    let current: string | null = id;
    const seen = new Set<string>();
    while (current !== null && !seen.has(current)) {
      seen.add(current);
      depth += 1;
      current = byId.get(current)?.parentId ?? null;
    }
    return depth;
  };
  const ordered = [...categories].sort((a, b) => depthOf(b.id) - depthOf(a.id));
  for (const category of ordered) {
    await client.category.delete({ where: { id: category.id } }).catch(() => undefined);
  }
  await client.attribute.deleteMany({ where: { slug: { startsWith: prefix } } });
}

function isCycle(rows: ReadonlyArray<{ id: string; parentId: string | null }>): boolean {
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const row of rows) {
    const seen = new Set<string>();
    let current: string | null = row.id;
    while (current !== null) {
      if (seen.has(current)) return true;
      seen.add(current);
      current = byId.get(current)?.parentId ?? null;
    }
  }
  return false;
}

function maxDepth(rows: ReadonlyArray<{ id: string; parentId: string | null }>): number {
  const byId = new Map(rows.map((row) => [row.id, row]));
  let max = 0;
  for (const row of rows) {
    let depth = 0;
    let current: string | null = row.id;
    const seen = new Set<string>();
    while (current !== null && !seen.has(current)) {
      seen.add(current);
      depth += 1;
      current = byId.get(current)?.parentId ?? null;
    }
    max = Math.max(max, depth);
  }
  return max;
}

test(
  'CategoryService enforces depth, cycles and soft-delete safeguards on the disposable database',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const attribute = await client.attribute.create({
        data: {
          name: 'Step 5 test attribute',
          slug: `${prefix}-attribute`,
          type: 'SPECIFICATION',
        },
      });

      const root = await service.createCategory({ name: 'Root', slug: `${prefix}-root` });
      const child = await service.createCategory({
        name: 'Child',
        slug: `${prefix}-child`,
        parentId: root.id,
      });
      const grandchild = await service.createCategory({
        name: 'Grandchild',
        slug: `${prefix}-grandchild`,
        parentId: child.id,
      });

      assert.equal(child.parentId, root.id);
      assert.equal(grandchild.parentId, child.id);

      // Level 4 is rejected and writes nothing.
      await assert.rejects(
        service.createCategory({
          name: 'Level 4',
          slug: `${prefix}-level-4`,
          parentId: grandchild.id,
        }),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'Category hierarchy cannot exceed 3 levels.',
      );
      assert.equal(await client.category.count({ where: { slug: `${prefix}-level-4` } }), 0);

      // A move under a descendant is rejected.
      await assert.rejects(
        service.updateCategory(root.id, { parentId: grandchild.id }),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'Category hierarchy cannot contain a cycle.',
      );
      const rootAfterReject = await client.category.findUnique({ where: { id: root.id } });
      assert.equal(rootAfterReject?.parentId, null);

      // Attribute replacement writes in one transaction.
      const saved = await service.replaceCategoryAttributes(grandchild.id, [
        { attributeId: attribute.id, isRequired: true, sortOrder: 2 },
      ]);
      assert.equal(saved.length, 1);
      assert.equal(saved[0]?.attributeId, attribute.id);
      assert.equal(saved[0]?.isRequired, true);

      // Soft delete is blocked by a non-deleted child.
      await assert.rejects(
        service.softDeleteCategory(root.id),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'Category has non-deleted child categories.',
      );
      assert.equal(await client.category.count({ where: { id: root.id, deletedAt: null } }), 1);

      // Soft delete of a leaf removes assignments and sets deletedAt and isActive.
      const deleted = await service.softDeleteCategory(grandchild.id);
      assert.equal(deleted.isActive, false);
      assert.ok(deleted.deletedAt instanceof Date);
      assert.equal(await client.categoryAttribute.count({ where: { categoryId: grandchild.id } }), 0);

      await assert.rejects(
        service.getPublicCategoryBySlug(`${prefix}-grandchild`),
        (error: unknown) => error instanceof NotFoundError,
      );
      await assert.rejects(
        service.updateCategory(grandchild.id, { name: 'Changed' }),
        (error: unknown) =>
          error instanceof ConflictError && error.message === 'A deleted category cannot be updated.',
      );
    } finally {
      await cleanup(client, prefix);
    }
  },
);

test(
  'simultaneous parent changes cannot commit a cycle',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const first = await service.createCategory({ name: 'First', slug: `${prefix}-first` });
      const second = await service.createCategory({ name: 'Second', slug: `${prefix}-second` });

      const results = await Promise.allSettled([
        service.updateCategory(first.id, { parentId: second.id }),
        service.updateCategory(second.id, { parentId: first.id }),
      ]);

      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const rejected = results.filter((result) => result.status === 'rejected');
      assert.equal(fulfilled.length, 1);
      assert.equal(rejected.length, 1);

      const rejection = rejected[0];
      assert.ok(rejection && rejection.status === 'rejected');
      assert.ok(rejection.reason instanceof ConflictError);

      const rows = await client.category.findMany({
        where: { slug: { startsWith: prefix } },
        select: { id: true, parentId: true },
      });
      assert.equal(isCycle(rows), false);
      assert.ok(maxDepth(rows) <= 3);
    } finally {
      await cleanup(client, prefix);
    }
  },
);

test(
  'simultaneous create-with-parent and parent move never exceed depth 3 or create a cycle',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const root = await service.createCategory({ name: 'Root', slug: `${prefix}-root` });
      const child = await service.createCategory({
        name: 'Child',
        slug: `${prefix}-child`,
        parentId: root.id,
      });
      const grandchild = await service.createCategory({
        name: 'Grandchild',
        slug: `${prefix}-grandchild`,
        parentId: child.id,
      });

      const results = await Promise.allSettled([
        service.createCategory({
          name: 'New child',
          slug: `${prefix}-new-child`,
          parentId: grandchild.id,
        }),
        service.updateCategory(grandchild.id, { parentId: null }),
      ]);

      const move = results[1];
      assert.ok(move && move.status === 'fulfilled');

      const create = results[0];
      assert.ok(create);
      if (create.status === 'rejected') {
        assert.ok(create.reason instanceof ConflictError);
      }

      const rows = await client.category.findMany({
        where: { slug: { startsWith: prefix } },
        select: { id: true, parentId: true },
      });
      assert.equal(isCycle(rows), false);
      assert.ok(maxDepth(rows) <= 3);
    } finally {
      await cleanup(client, prefix);
    }
  },
);
