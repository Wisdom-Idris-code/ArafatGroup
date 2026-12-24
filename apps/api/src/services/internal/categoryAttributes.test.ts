import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '../../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { getEffectiveCategoryAttributes } from './categoryAttributes.js';

type FakeCategory = { id: string; parentId: string | null };

type FakeAssignment = {
  categoryId: string;
  attributeId: string;
  isRequired: boolean;
  isVariantDefining: boolean;
  sortOrder: number;
  attribute: {
    id: string;
    name: string;
    slug: string;
    type: 'SELECT' | 'SPECIFICATION';
    unit: string | null;
    isActive: boolean;
  };
};

function attribute(id: string, overrides: Partial<FakeAssignment['attribute']> = {}) {
  return {
    id,
    name: `Attribute ${id}`,
    slug: `attribute-${id}`,
    type: 'SPECIFICATION' as const,
    unit: null,
    isActive: true,
    ...overrides,
  };
}

function createFakeTx(categories: FakeCategory[], assignments: FakeAssignment[]) {
  const calls = {
    findUnique: [] as string[],
    findMany: [] as unknown[],
  };

  const tx = {
    category: {
      findUnique: async (args: { where: { id: string } }) => {
        calls.findUnique.push(args.where.id);
        return categories.find((category) => category.id === args.where.id) ?? null;
      },
    },
    categoryAttribute: {
      findMany: async (args: { where: { categoryId: { in: string[] } } }) => {
        calls.findMany.push(args);
        return assignments.filter((assignment) =>
          args.where.categoryId.in.includes(assignment.categoryId),
        );
      },
    },
  };

  return { tx: tx as unknown as Prisma.TransactionClient, calls };
}

test('effective attributes are the union along the path and the deepest assignment wins', async () => {
  const { tx, calls } = createFakeTx(
    [
      { id: 'root', parentId: null },
      { id: 'mid', parentId: 'root' },
      { id: 'leaf', parentId: 'mid' },
    ],
    [
      {
        categoryId: 'root',
        attributeId: 'a1',
        isRequired: true,
        isVariantDefining: false,
        sortOrder: 1,
        attribute: attribute('a1', { type: 'SELECT' }),
      },
      {
        categoryId: 'root',
        attributeId: 'a2',
        isRequired: false,
        isVariantDefining: false,
        sortOrder: 2,
        attribute: attribute('a2', { isActive: false }),
      },
      {
        categoryId: 'mid',
        attributeId: 'a1',
        isRequired: false,
        isVariantDefining: true,
        sortOrder: 10,
        attribute: attribute('a1', { type: 'SELECT' }),
      },
      {
        categoryId: 'mid',
        attributeId: 'a3',
        isRequired: true,
        isVariantDefining: false,
        sortOrder: 5,
        attribute: attribute('a3'),
      },
    ],
  );

  const result = await getEffectiveCategoryAttributes(tx, 'leaf');

  // Walk order is deepest first: leaf, mid, root.
  assert.deepEqual(calls.findUnique, ['leaf', 'mid', 'root']);
  assert.equal(calls.findMany.length, 1);
  assert.deepEqual((calls.findMany[0] as { where: { categoryId: { in: string[] } } }).where.categoryId.in, [
    'leaf',
    'mid',
    'root',
  ]);

  // a1 appears once. The mid assignment controls its flags.
  assert.deepEqual(
    result.map((entry) => ({
      attributeId: entry.attributeId,
      isRequired: entry.isRequired,
      isVariantDefining: entry.isVariantDefining,
      sortOrder: entry.sortOrder,
      isActive: entry.attribute.isActive,
      type: entry.attribute.type,
    })),
    [
      { attributeId: 'a2', isRequired: false, isVariantDefining: false, sortOrder: 2, isActive: false, type: 'SPECIFICATION' },
      { attributeId: 'a3', isRequired: true, isVariantDefining: false, sortOrder: 5, isActive: true, type: 'SPECIFICATION' },
      { attributeId: 'a1', isRequired: false, isVariantDefining: true, sortOrder: 10, isActive: true, type: 'SELECT' },
    ],
  );
  assert.equal(result[2]?.attribute.name, 'Attribute a1');
});

test('effective attributes sort equal sortOrder values by attributeId', async () => {
  const { tx } = createFakeTx(
    [{ id: 'root', parentId: null }],
    [
      {
        categoryId: 'root',
        attributeId: 'z',
        isRequired: false,
        isVariantDefining: false,
        sortOrder: 1,
        attribute: attribute('z'),
      },
      {
        categoryId: 'root',
        attributeId: 'a',
        isRequired: false,
        isVariantDefining: false,
        sortOrder: 1,
        attribute: attribute('a'),
      },
    ],
  );

  const result = await getEffectiveCategoryAttributes(tx, 'root');
  assert.deepEqual(result.map((entry) => entry.attributeId), ['a', 'z']);
});

test('a category with no assignments has an empty effective set', async () => {
  const { tx } = createFakeTx([{ id: 'root', parentId: null }], []);
  const result = await getEffectiveCategoryAttributes(tx, 'root');
  assert.deepEqual(result, []);
});

test('a missing category throws NotFoundError and reads no assignments', async () => {
  const { tx, calls } = createFakeTx([], []);

  await assert.rejects(
    getEffectiveCategoryAttributes(tx, 'missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category not found.',
  );
  assert.equal(calls.findMany.length, 0);
});

test('a missing parent throws NotFoundError', async () => {
  const { tx, calls } = createFakeTx([{ id: 'leaf', parentId: 'missing-parent' }], []);

  await assert.rejects(
    getEffectiveCategoryAttributes(tx, 'leaf'),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Category parent not found.',
  );
  assert.deepEqual(calls.findUnique, ['leaf', 'missing-parent']);
  assert.equal(calls.findMany.length, 0);
});

test('a cycle in the stored hierarchy throws ConflictError', async () => {
  const { tx, calls } = createFakeTx(
    [
      { id: 'a', parentId: 'b' },
      { id: 'b', parentId: 'a' },
    ],
    [],
  );

  await assert.rejects(
    getEffectiveCategoryAttributes(tx, 'a'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy contains a cycle.',
  );
  assert.deepEqual(calls.findUnique, ['a', 'b']);
  assert.equal(calls.findMany.length, 0);
});
