import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { AttributeService } from './attributeService.js';

type AttributeType = 'SELECT' | 'SPECIFICATION';

type AttributeRow = {
  id: string;
  name: string;
  slug: string;
  type: AttributeType;
  unit: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type ValueRow = {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
};

type ReferenceRow = {
  attributeId: string;
};

function attributeRow(id: string, overrides: Partial<AttributeRow> = {}): AttributeRow {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    name: `Attribute ${id}`,
    slug: `attribute-${id}`,
    type: 'SPECIFICATION',
    unit: null,
    sortOrder: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function valueRow(id: string, attributeId: string, overrides: Partial<ValueRow> = {}): ValueRow {
  return {
    id,
    attributeId,
    value: `Value ${id}`,
    slug: `value-${id}`,
    sortOrder: 0,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function matchesWhere(
  row: Record<string, unknown>,
  where?: Record<string, unknown>,
): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    if (row[key] !== expected) return false;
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
    attributes: AttributeRow[];
    values: ValueRow[];
    productAttributes: ReferenceRow[];
    variantOptionValues: ReferenceRow[];
    categoryAssignments: ReferenceRow[];
  }> = {},
) {
  const attributes = [...(seed.attributes ?? [])];
  const values = [...(seed.values ?? [])];
  const productAttributes = [...(seed.productAttributes ?? [])];
  const variantOptionValues = [...(seed.variantOptionValues ?? [])];
  const categoryAssignments = [...(seed.categoryAssignments ?? [])];
  const events: string[] = [];
  const transactions: number[] = [];
  let attributeCounter = 0;
  let valueCounter = 0;

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      return fn(client);
    },
    attribute: {
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('attribute.findMany');
        return [...attributes]
          .filter((row) => matchesWhere(row, args.where))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
          .map((row) => projectRow(row, args.select));
      },
      findUnique: async (args: {
        where: { id?: string; slug?: string };
        select?: Record<string, unknown>;
      }) => {
        events.push('attribute.findUnique');
        const row = attributes.find(
          (attribute) =>
            (args.where.id !== undefined && attribute.id === args.where.id) ||
            (args.where.slug !== undefined && attribute.slug === args.where.slug),
        );
        return row ? projectRow(row, args.select) : null;
      },
      create: async (args: {
        data: {
          name: string;
          slug: string;
          type: AttributeType;
          unit?: string | null;
          sortOrder?: number;
          isActive?: boolean;
        };
        select?: Record<string, unknown>;
      }) => {
        events.push('attribute.create');
        attributeCounter += 1;
        const now = new Date(`2026-02-01T00:00:${String(attributeCounter).padStart(2, '0')}.000Z`);
        const row: AttributeRow = {
          id: `new-attr-${attributeCounter}`,
          name: args.data.name,
          slug: args.data.slug,
          type: args.data.type,
          unit: args.data.unit ?? null,
          sortOrder: args.data.sortOrder ?? 0,
          isActive: args.data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        };
        attributes.push(row);
        return projectRow(row, args.select);
      },
      update: async (args: {
        where: { id: string };
        data: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        events.push('attribute.update');
        const row = attributes.find((attribute) => attribute.id === args.where.id);
        if (!row) throw new Error('Fake attribute row is missing.');
        Object.assign(row, args.data, { updatedAt: new Date('2026-03-01T00:00:00.000Z') });
        return projectRow(row, args.select);
      },
    },
    attributeValue: {
      findMany: async (
        args: { where?: Record<string, unknown>; select?: Record<string, unknown> } = {},
      ) => {
        events.push('attributeValue.findMany');
        return values
          .filter((row) => matchesWhere(row, args.where))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
          .map((row) => projectRow(row, args.select));
      },
      findUnique: async (args: {
        where: { id?: string; attributeId_slug?: { attributeId: string; slug: string } };
        select?: Record<string, unknown>;
      }) => {
        events.push('attributeValue.findUnique');
        const row = values.find((value) => {
          if (args.where.id !== undefined) return value.id === args.where.id;
          if (args.where.attributeId_slug !== undefined) {
            return (
              value.attributeId === args.where.attributeId_slug.attributeId &&
              value.slug === args.where.attributeId_slug.slug
            );
          }
          return false;
        });
        return row ? projectRow(row, args.select) : null;
      },
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('attributeValue.count');
        return values.filter((row) => matchesWhere(row, args.where)).length;
      },
      create: async (args: {
        data: {
          attributeId: string;
          value: string;
          slug: string;
          sortOrder?: number;
          isActive?: boolean;
        };
        select?: Record<string, unknown>;
      }) => {
        events.push('attributeValue.create');
        valueCounter += 1;
        const row: ValueRow = {
          id: `new-value-${valueCounter}`,
          attributeId: args.data.attributeId,
          value: args.data.value,
          slug: args.data.slug,
          sortOrder: args.data.sortOrder ?? 0,
          isActive: args.data.isActive ?? true,
          createdAt: new Date(`2026-02-02T00:00:${String(valueCounter).padStart(2, '0')}.000Z`),
        };
        values.push(row);
        return projectRow(row, args.select);
      },
      update: async (args: {
        where: { id: string };
        data: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        events.push('attributeValue.update');
        const row = values.find((value) => value.id === args.where.id);
        if (!row) throw new Error('Fake attribute value row is missing.');
        Object.assign(row, args.data);
        return projectRow(row, args.select);
      },
    },
    productAttribute: {
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('productAttribute.count');
        return productAttributes.filter((row) => matchesWhere(row, args.where)).length;
      },
    },
    variantOptionValue: {
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('variantOptionValue.count');
        return variantOptionValues.filter((row) => matchesWhere(row, args.where)).length;
      },
    },
    categoryAttribute: {
      count: async (args: { where?: Record<string, unknown> } = {}) => {
        events.push('categoryAttribute.count');
        return categoryAssignments.filter((row) => matchesWhere(row, args.where)).length;
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    state: {
      attributes,
      values,
      productAttributes,
      variantOptionValues,
      categoryAssignments,
    },
    events,
    transactions,
  };
}

test('createAttribute derives the slug and applies defaults in one transaction', async () => {
  const fake = createFakePrisma();
  const service = new AttributeService(fake.prisma);

  const created = await service.createAttribute({ name: 'Room Finish', type: 'SELECT' });

  assert.equal(created.slug, 'room-finish');
  assert.equal(created.type, 'SELECT');
  assert.equal(created.unit, null);
  assert.equal(created.sortOrder, 0);
  assert.equal(created.isActive, true);
  assert.equal(fake.transactions.length, 1);
  assert.equal(fake.state.attributes.length, 1);
});

test('createAttribute rejects an empty slug result and a duplicate slug', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('a1', { slug: 'material' })],
  });
  const service = new AttributeService(fake.prisma);

  await assert.rejects(
    service.createAttribute({ name: '!!!', type: 'SPECIFICATION' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Attribute name must contain at least one letter or number.',
  );
  await assert.rejects(
    service.createAttribute({ name: 'Material', slug: 'material', type: 'SPECIFICATION' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'An attribute with this slug already exists.',
  );
  assert.equal(fake.events.includes('attribute.create'), false);
  assert.equal(fake.state.attributes.length, 1);
});

test('updateAttribute allows a type change before first use', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('a1', { type: 'SPECIFICATION' })],
  });
  const service = new AttributeService(fake.prisma);

  const updated = await service.updateAttribute('a1', { type: 'SELECT', unit: 'cm' });

  assert.equal(updated.type, 'SELECT');
  assert.equal(updated.unit, 'cm');
  assert.equal(fake.transactions.length, 1);
  assert.equal(fake.state.attributes[0]?.type, 'SELECT');
});

test('updateAttribute rejects a type change after first use in every reference table', async () => {
  const cases: Array<{
    label: string;
    seed: Parameters<typeof createFakePrisma>[0];
  }> = [
    { label: 'value', seed: { values: [valueRow('v1', 'a1')] } },
    { label: 'product attribute', seed: { productAttributes: [{ attributeId: 'a1' }] } },
    { label: 'variant option value', seed: { variantOptionValues: [{ attributeId: 'a1' }] } },
    { label: 'category assignment', seed: { categoryAssignments: [{ attributeId: 'a1' }] } },
  ];

  for (const { label, seed } of cases) {
    const fake = createFakePrisma({
      attributes: [attributeRow('a1', { type: 'SELECT' })],
      ...seed,
    });
    const service = new AttributeService(fake.prisma);

    await assert.rejects(
      service.updateAttribute('a1', { type: 'SPECIFICATION' }),
      (error: unknown) =>
        error instanceof ConflictError &&
        error.message === 'Attribute type cannot change after first use.',
      label,
    );
    assert.equal(fake.events.includes('attribute.update'), false, label);
    assert.equal(fake.state.attributes[0]?.type, 'SELECT', label);
  }
});

test('updateAttribute allows a patch that keeps the same type when the attribute is used', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('a1', { type: 'SELECT' })],
    values: [valueRow('v1', 'a1')],
  });
  const service = new AttributeService(fake.prisma);

  const updated = await service.updateAttribute('a1', {
    type: 'SELECT',
    name: 'Updated name',
    unit: null,
    sortOrder: 3,
    isActive: false,
  });

  assert.equal(updated.type, 'SELECT');
  assert.equal(updated.name, 'Updated name');
  assert.equal(updated.unit, null);
  assert.equal(updated.sortOrder, 3);
  assert.equal(updated.isActive, false);
  assert.equal(fake.events.includes('attributeValue.count'), false);
});

test('updateAttribute rejects a missing attribute and a duplicate slug', async () => {
  const fake = createFakePrisma({
    attributes: [
      attributeRow('a1', { slug: 'material' }),
      attributeRow('a2', { slug: 'colour' }),
    ],
  });
  const service = new AttributeService(fake.prisma);

  await assert.rejects(
    service.updateAttribute('missing', { name: 'Name' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Attribute not found.',
  );
  await assert.rejects(
    service.updateAttribute('a1', { slug: 'colour' }),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'An attribute with this slug already exists.',
  );
  assert.equal(fake.events.includes('attribute.update'), false);

  const sameSlug = await service.updateAttribute('a1', { slug: 'material', sortOrder: 2 });
  assert.equal(sameSlug.slug, 'material');
});

test('createAttributeValue requires a SELECT attribute and writes values with defaults', async () => {
  const fake = createFakePrisma({
    attributes: [
      attributeRow('select-1', { type: 'SELECT' }),
      attributeRow('spec-1', { type: 'SPECIFICATION' }),
    ],
  });
  const service = new AttributeService(fake.prisma);

  await assert.rejects(
    service.createAttributeValue('missing', { value: 'Walnut' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Attribute not found.',
  );
  await assert.rejects(
    service.createAttributeValue('spec-1', { value: 'Walnut' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Only a SELECT attribute can have values.',
  );
  await assert.rejects(
    service.createAttributeValue('select-1', { value: '!!!' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Attribute value must contain at least one letter or number.',
  );
  assert.equal(fake.events.includes('attributeValue.create'), false);

  const created = await service.createAttributeValue('select-1', { value: ' Dark Walnut ' });

  assert.equal(created.attributeId, 'select-1');
  assert.equal(created.value, ' Dark Walnut ');
  assert.equal(created.slug, 'dark-walnut');
  assert.equal(created.sortOrder, 0);
  assert.equal(created.isActive, true);
  assert.equal(fake.state.values.length, 1);
});

test('createAttributeValue rejects a duplicate slug within the same attribute', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('select-1', { type: 'SELECT' })],
    values: [valueRow('v1', 'select-1', { slug: 'walnut' })],
  });
  const service = new AttributeService(fake.prisma);

  await assert.rejects(
    service.createAttributeValue('select-1', { value: 'Walnut', slug: 'walnut' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'An attribute value with this slug already exists.',
  );
  assert.equal(fake.events.includes('attributeValue.create'), false);
  assert.equal(fake.state.values.length, 1);
});

test('updateAttributeValue updates fields and checks ownership and duplicates', async () => {
  const fake = createFakePrisma({
    attributes: [
      attributeRow('select-1', { type: 'SELECT' }),
      attributeRow('select-2', { type: 'SELECT' }),
      attributeRow('spec-1', { type: 'SPECIFICATION' }),
    ],
    values: [
      valueRow('v1', 'select-1', { slug: 'walnut' }),
      valueRow('v2', 'select-1', { slug: 'oak' }),
      valueRow('v3', 'select-2', { slug: 'pine' }),
    ],
  });
  const service = new AttributeService(fake.prisma);

  await assert.rejects(
    service.updateAttributeValue('missing', 'v1', { value: 'Oak' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Attribute not found.',
  );
  await assert.rejects(
    service.updateAttributeValue('spec-1', 'v1', { value: 'Oak' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Only a SELECT attribute can have values.',
  );
  await assert.rejects(
    service.updateAttributeValue('select-1', 'v3', { value: 'Oak' }),
    (error: unknown) =>
      error instanceof NotFoundError && error.message === 'Attribute value not found.',
  );
  await assert.rejects(
    service.updateAttributeValue('select-1', 'v1', { slug: 'oak' }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'An attribute value with this slug already exists.',
  );
  assert.equal(fake.events.includes('attributeValue.update'), false);

  const updated = await service.updateAttributeValue('select-1', 'v1', {
    value: 'Natural Walnut',
    slug: 'natural-walnut',
    sortOrder: 4,
    isActive: false,
  });

  assert.equal(updated.value, 'Natural Walnut');
  assert.equal(updated.slug, 'natural-walnut');
  assert.equal(updated.sortOrder, 4);
  assert.equal(updated.isActive, false);
  assert.equal(fake.transactions.length, 5);
});

test('listAttributes filters by type and active status without a transaction', async () => {
  const fake = createFakePrisma({
    attributes: [
      attributeRow('a1', { type: 'SELECT', isActive: true, sortOrder: 2 }),
      attributeRow('a2', { type: 'SELECT', isActive: false, sortOrder: 1 }),
      attributeRow('a3', { type: 'SPECIFICATION', isActive: true, sortOrder: 3 }),
    ],
  });
  const service = new AttributeService(fake.prisma);

  const all = await service.listAttributes();
  assert.deepEqual(
    all.map((attribute) => attribute.id),
    ['a2', 'a1', 'a3'],
  );

  const activeSelect = await service.listAttributes({ type: 'SELECT', isActive: true });
  assert.deepEqual(
    activeSelect.map((attribute) => attribute.id),
    ['a1'],
  );

  const inactive = await service.listAttributes({ isActive: false });
  assert.deepEqual(
    inactive.map((attribute) => attribute.id),
    ['a2'],
  );
  assert.equal(fake.transactions.length, 0);
});

test('getAttributeById returns the attribute and its ordered values', async () => {
  const fake = createFakePrisma({
    attributes: [attributeRow('select-1', { type: 'SELECT', unit: 'cm' })],
    values: [
      valueRow('v1', 'select-1', { sortOrder: 2 }),
      valueRow('v2', 'select-1', { sortOrder: 1 }),
    ],
  });
  const service = new AttributeService(fake.prisma);

  const detail = await service.getAttributeById('select-1');

  assert.equal(detail.id, 'select-1');
  assert.equal(detail.type, 'SELECT');
  assert.equal(detail.unit, 'cm');
  assert.deepEqual(
    detail.values.map((value) => value.id),
    ['v2', 'v1'],
  );
  assert.equal(fake.transactions.length, 0);

  await assert.rejects(
    service.getAttributeById('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Attribute not found.',
  );
});
