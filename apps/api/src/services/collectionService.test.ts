import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { CollectionService } from './collectionService.js';

type CollectionRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  imagePublicId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type MemberRow = {
  productId: string;
  collectionId: string;
  sortOrder: number;
};

type ProductRow = {
  id: string;
  deletedAt: Date | null;
};

function collectionRow(id: string, overrides: Partial<CollectionRow> = {}): CollectionRow {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    name: `Collection ${id}`,
    slug: `collection-${id}`,
    description: null,
    sortOrder: 0,
    isActive: true,
    imagePublicId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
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
      const record = expected as { in?: unknown[]; notIn?: unknown[] };
      if (record.in) {
        if (!record.in.includes(value)) return false;
        continue;
      }
      if (record.notIn) {
        if (record.notIn.includes(value)) return false;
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
    collections: CollectionRow[];
    members: MemberRow[];
    products: ProductRow[];
  }> = {},
) {
  const collections = [...(seed.collections ?? [])];
  const members = [...(seed.members ?? [])];
  const products = [...(seed.products ?? [])];
  const events: string[] = [];
  const transactions: number[] = [];
  let collectionCounter = 0;

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      return fn(client);
    },
    collection: {
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('collection.findMany');
        return collections
          .filter((row) => matchesWhere(row, args.where))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
          .map((row) => projectRow(row, args.select));
      },
      findFirst: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('collection.findFirst');
        const row = collections.find((collection) => matchesWhere(collection, args.where));
        return row ? projectRow(row, args.select) : null;
      },
      findUnique: async (args: {
        where: { id?: string; slug?: string };
        select?: Record<string, unknown>;
      }) => {
        events.push('collection.findUnique');
        const row = collections.find(
          (collection) =>
            (args.where.id !== undefined && collection.id === args.where.id) ||
            (args.where.slug !== undefined && collection.slug === args.where.slug),
        );
        return row ? projectRow(row, args.select) : null;
      },
      create: async (args: {
        data: {
          name: string;
          slug: string;
          description?: string | null;
          sortOrder?: number;
          isActive?: boolean;
          imagePublicId?: string | null;
        };
        select?: Record<string, unknown>;
      }) => {
        events.push('collection.create');
        collectionCounter += 1;
        const now = new Date(`2026-02-01T00:00:${String(collectionCounter).padStart(2, '0')}.000Z`);
        const row: CollectionRow = {
          id: `new-col-${collectionCounter}`,
          name: args.data.name,
          slug: args.data.slug,
          description: args.data.description ?? null,
          sortOrder: args.data.sortOrder ?? 0,
          isActive: args.data.isActive ?? true,
          imagePublicId: args.data.imagePublicId ?? null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        collections.push(row);
        return projectRow(row, args.select);
      },
      update: async (args: {
        where: { id: string };
        data: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        events.push('collection.update');
        const row = collections.find((collection) => collection.id === args.where.id);
        if (!row) throw new Error('Fake collection row is missing.');
        Object.assign(row, args.data, { updatedAt: new Date('2026-03-01T00:00:00.000Z') });
        return projectRow(row, args.select);
      },
    },
    productCollection: {
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('productCollection.findMany');
        return members
          .filter((row) => matchesWhere(row, args.where))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.productId.localeCompare(b.productId))
          .map((row) => projectRow(row, args.select));
      },
      findUnique: async (args: {
        where: { productId_collectionId: { productId: string; collectionId: string } };
        select?: Record<string, unknown>;
      }) => {
        events.push('productCollection.findUnique');
        const key = args.where.productId_collectionId;
        const row = members.find(
          (member) =>
            member.productId === key.productId && member.collectionId === key.collectionId,
        );
        return row ? projectRow(row, args.select) : null;
      },
      upsert: async (args: {
        where: { productId_collectionId: { productId: string; collectionId: string } };
        create: MemberRow;
        update: { sortOrder: number };
        select?: Record<string, unknown>;
      }) => {
        events.push('productCollection.upsert');
        const key = args.where.productId_collectionId;
        let row = members.find(
          (member) =>
            member.productId === key.productId && member.collectionId === key.collectionId,
        );
        if (row) {
          row.sortOrder = args.update.sortOrder;
        } else {
          row = { ...args.create };
          members.push(row);
        }
        return projectRow(row, args.select);
      },
      update: async (args: {
        where: { productId_collectionId: { productId: string; collectionId: string } };
        data: { sortOrder: number };
        select?: Record<string, unknown>;
      }) => {
        events.push('productCollection.update');
        const key = args.where.productId_collectionId;
        const row = members.find(
          (member) =>
            member.productId === key.productId && member.collectionId === key.collectionId,
        );
        if (!row) throw new Error('Fake product collection row is missing.');
        Object.assign(row, args.data);
        return projectRow(row, args.select);
      },
      delete: async (args: {
        where: { productId_collectionId: { productId: string; collectionId: string } };
      }) => {
        events.push('productCollection.delete');
        const key = args.where.productId_collectionId;
        const index = members.findIndex(
          (member) =>
            member.productId === key.productId && member.collectionId === key.collectionId,
        );
        if (index < 0) throw new Error('Fake product collection row is missing.');
        const [removed] = members.splice(index, 1);
        return removed ? { ...removed } : null;
      },
      deleteMany: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('productCollection.deleteMany');
        let count = 0;
        for (let index = members.length - 1; index >= 0; index -= 1) {
          const member = members[index];
          if (member && matchesWhere(member, args.where)) {
            members.splice(index, 1);
            count += 1;
          }
        }
        return { count };
      },
    },
    product: {
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('product.findMany');
        return products
          .filter((row) => matchesWhere(row, args.where))
          .map((row) => projectRow(row, args.select));
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    state: { collections, members, products },
    events,
    transactions,
  };
}

test('listPublicCollections returns active non-deleted collections in display order without a transaction', async () => {
  const fake = createFakePrisma({
    collections: [
      collectionRow('c1', { sortOrder: 2, imagePublicId: 'img-1' }),
      collectionRow('c2', { sortOrder: 1 }),
      collectionRow('c3', { isActive: false }),
      collectionRow('c4', { deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CollectionService(fake.prisma);

  const result = await service.listPublicCollections();

  assert.deepEqual(
    result.map((collection) => collection.id),
    ['c2', 'c1'],
  );
  assert.deepEqual(Object.keys(result[0] ?? {}).sort(), [
    'description',
    'id',
    'imagePublicId',
    'name',
    'slug',
    'sortOrder',
  ]);
  assert.equal(fake.transactions.length, 0);
});

test('getPublicCollectionBySlug returns public fields and rejects missing, inactive or deleted collections', async () => {
  const fake = createFakePrisma({
    collections: [
      collectionRow('c1', { slug: 'living-room', description: 'Living pieces.' }),
      collectionRow('c2', { slug: 'inactive', isActive: false }),
      collectionRow('c3', { slug: 'deleted', deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CollectionService(fake.prisma);

  const detail = await service.getPublicCollectionBySlug('living-room');
  assert.equal(detail.id, 'c1');
  assert.equal(detail.description, 'Living pieces.');

  for (const slug of ['missing', 'inactive', 'deleted']) {
    await assert.rejects(
      service.getPublicCollectionBySlug(slug),
      (error: unknown) =>
        error instanceof NotFoundError && error.message === 'Collection not found.',
      slug,
    );
  }
  assert.equal(fake.transactions.length, 0);
});

test('createCollection derives the slug and applies defaults in one transaction', async () => {
  const fake = createFakePrisma();
  const service = new CollectionService(fake.prisma);

  const created = await service.createCollection({ name: 'Living Room' });

  assert.equal(created.slug, 'living-room');
  assert.equal(created.description, null);
  assert.equal(created.sortOrder, 0);
  assert.equal(created.isActive, true);
  assert.equal(created.imagePublicId, null);
  assert.equal(fake.transactions.length, 1);
  assert.equal(fake.state.collections.length, 1);
});

test('createCollection rejects an empty slug result and a duplicate slug', async () => {
  const fake = createFakePrisma({
    collections: [collectionRow('c1', { slug: 'featured' })],
  });
  const service = new CollectionService(fake.prisma);

  await assert.rejects(
    service.createCollection({ name: '!!!' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Collection name must contain at least one letter or number.',
  );
  await assert.rejects(
    service.createCollection({ name: 'Featured', slug: 'featured' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'A collection with this slug already exists.',
  );
  assert.equal(fake.events.includes('collection.create'), false);
  assert.equal(fake.state.collections.length, 1);
});

test('updateCollection updates fields and rejects missing, deleted or duplicate slug collections', async () => {
  const fake = createFakePrisma({
    collections: [
      collectionRow('c1', { slug: 'one' }),
      collectionRow('c2', { slug: 'two' }),
      collectionRow('c3', { slug: 'gone', deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
  });
  const service = new CollectionService(fake.prisma);

  const updated = await service.updateCollection('c1', {
    name: 'Updated',
    slug: 'one-new',
    description: null,
    sortOrder: 4,
    isActive: false,
    imagePublicId: null,
  });
  assert.equal(updated.name, 'Updated');
  assert.equal(updated.slug, 'one-new');
  assert.equal(updated.sortOrder, 4);
  assert.equal(updated.isActive, false);

  await assert.rejects(
    service.updateCollection('missing', { name: 'Name' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Collection not found.',
  );
  await assert.rejects(
    service.updateCollection('c3', { name: 'Name' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'A deleted collection cannot be updated.',
  );
  await assert.rejects(
    service.updateCollection('c1', { slug: 'two' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'A collection with this slug already exists.',
  );

  const sameSlug = await service.updateCollection('c1', { slug: 'one-new', sortOrder: 1 });
  assert.equal(sameSlug.sortOrder, 1);
});

test('softDeleteCollection removes links, sets deletedAt and isActive false, and rejects repeat deletes', async () => {
  const fake = createFakePrisma({
    collections: [
      collectionRow('c1'),
      collectionRow('c2', { deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
    members: [
      { productId: 'p1', collectionId: 'c1', sortOrder: 0 },
      { productId: 'p2', collectionId: 'c1', sortOrder: 1 },
    ],
  });
  const service = new CollectionService(fake.prisma);

  const deleted = await softDelete(service, 'c1');
  assert.equal(deleted.isActive, false);
  assert.ok(deleted.deletedAt instanceof Date);
  assert.equal(fake.state.members.length, 0);
  assert.equal(fake.transactions.length, 1);

  await assert.rejects(
    service.softDeleteCollection('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Collection not found.',
  );
  await assert.rejects(
    service.softDeleteCollection('c2'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Collection is already deleted.',
  );
});

async function softDelete(service: CollectionService, id: string) {
  return service.softDeleteCollection(id);
}

test('replaceCollectionProducts removes old links, upserts the new set with display order and validates products', async () => {
  const fake = createFakePrisma({
    collections: [collectionRow('c1')],
    members: [
      { productId: 'p1', collectionId: 'c1', sortOrder: 0 },
      { productId: 'p3', collectionId: 'c1', sortOrder: 1 },
    ],
    products: [
      { id: 'p1', deletedAt: null },
      { id: 'p2', deletedAt: null },
      { id: 'p3', deletedAt: null },
      { id: 'p4', deletedAt: new Date('2026-01-02T00:00:00.000Z') },
    ],
  });
  const service = new CollectionService(fake.prisma);

  const saved = await service.replaceCollectionProducts('c1', [
    { productId: 'p1', sortOrder: 5 },
    { productId: 'p2', sortOrder: 1 },
  ]);

  assert.deepEqual(saved, [
    { productId: 'p2', sortOrder: 1 },
    { productId: 'p1', sortOrder: 5 },
  ]);
  assert.deepEqual(fake.state.members, [
    { productId: 'p1', collectionId: 'c1', sortOrder: 5 },
    { productId: 'p2', collectionId: 'c1', sortOrder: 1 },
  ]);
  assert.equal(fake.transactions.length, 1);

  const snapshot = fake.state.members.map((member) => ({ ...member }));

  await assert.rejects(
    service.replaceCollectionProducts('c1', [{ productId: 'p1' }, { productId: 'p1' }]),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Each product can be in a collection only once.',
  );
  await assert.rejects(
    service.replaceCollectionProducts('c1', [{ productId: 'nope' }]),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Product not found: nope.',
  );
  await assert.rejects(
    service.replaceCollectionProducts('c1', [{ productId: 'p4' }]),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Product is deleted: p4.',
  );
  assert.deepEqual(fake.state.members, snapshot);
});

test('updateCollectionProductOrder updates one display order and rejects missing collection or link', async () => {
  const fake = createFakePrisma({
    collections: [
      collectionRow('c1'),
      collectionRow('c2', { deletedAt: new Date('2026-01-02T00:00:00.000Z') }),
    ],
    members: [
      { productId: 'p1', collectionId: 'c1', sortOrder: 0 },
      { productId: 'p2', collectionId: 'c1', sortOrder: 1 },
    ],
    products: [
      { id: 'p1', deletedAt: null },
      { id: 'p2', deletedAt: null },
    ],
  });
  const service = new CollectionService(fake.prisma);

  const updated = await service.updateCollectionProductOrder('c1', 'p1', 7);
  assert.deepEqual(updated, { productId: 'p1', sortOrder: 7 });
  assert.equal(
    fake.state.members.find((member) => member.productId === 'p2')?.sortOrder,
    1,
  );

  await assert.rejects(
    service.updateCollectionProductOrder('missing', 'p1', 1),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Collection not found.',
  );
  await assert.rejects(
    service.updateCollectionProductOrder('c2', 'p1', 1),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'A deleted collection cannot be updated.',
  );
  await assert.rejects(
    service.updateCollectionProductOrder('c1', 'p3', 1),
    (error: unknown) =>
      error instanceof NotFoundError &&
      error.message === 'Product is not in this collection.',
  );
});

test('removeCollectionProduct removes only the selected link and keeps other collections', async () => {
  const fake = createFakePrisma({
    collections: [collectionRow('c1'), collectionRow('c2')],
    members: [
      { productId: 'p1', collectionId: 'c1', sortOrder: 0 },
      { productId: 'p2', collectionId: 'c1', sortOrder: 1 },
      { productId: 'p1', collectionId: 'c2', sortOrder: 0 },
    ],
    products: [
      { id: 'p1', deletedAt: null },
      { id: 'p2', deletedAt: null },
    ],
  });
  const service = new CollectionService(fake.prisma);

  const removed = await service.removeCollectionProduct('c1', 'p1');
  assert.deepEqual(removed, { productId: 'p1', sortOrder: 0 });
  assert.equal(
    fake.state.members.some(
      (member) => member.productId === 'p1' && member.collectionId === 'c1',
    ),
    false,
  );
  assert.equal(
    fake.state.members.some(
      (member) => member.productId === 'p1' && member.collectionId === 'c2',
    ),
    true,
  );
  assert.equal(fake.state.products.length, 2);

  await assert.rejects(
    service.removeCollectionProduct('c1', 'p1'),
    (error: unknown) =>
      error instanceof NotFoundError &&
      error.message === 'Product is not in this collection.',
  );
});

test('validateMembersInTx checks products exist and are not soft-deleted without a transaction', async () => {
  const fake = createFakePrisma({
    products: [
      { id: 'p1', deletedAt: null },
      { id: 'p2', deletedAt: new Date('2026-01-02T00:00:00.000Z') },
    ],
  });
  const service = new CollectionService(fake.prisma);
  const tx = fake.prisma as unknown as Prisma.TransactionClient;

  await service.validateMembersInTx(tx, ['p1']);
  await service.validateMembersInTx(tx, []);

  await assert.rejects(
    service.validateMembersInTx(tx, ['p1', 'missing']),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Product not found: missing.',
  );
  await assert.rejects(
    service.validateMembersInTx(tx, ['p2']),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Product is deleted: p2.',
  );
  assert.equal(fake.transactions.length, 0);
});
