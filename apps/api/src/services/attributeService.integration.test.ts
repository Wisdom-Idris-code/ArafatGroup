import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, UnprocessableError } from '../lib/errors.js';
import type { AttributeService } from './attributeService.js';

// Integration tests for AttributeService.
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

async function getIntegration(): Promise<{ client: PrismaClient; service: AttributeService }> {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const serviceModule = await import('./attributeService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return { client, service: new serviceModule.AttributeService(client) };
}

function uniquePrefix(): string {
  return `p5-step6-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanup(client: PrismaClient, prefix: string): Promise<void> {
  const attributes = await client.attribute.findMany({
    where: { slug: { startsWith: prefix } },
    select: { id: true },
  });
  const ids = attributes.map((attribute) => attribute.id);
  if (ids.length > 0) {
    await client.attributeValue.deleteMany({ where: { attributeId: { in: ids } } });
    await client.attribute.deleteMany({ where: { id: { in: ids } } });
  }
}

test(
  'AttributeService creates SELECT attributes with values and keeps values on SELECT attributes only',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const colour = await service.createAttribute({
        name: 'Step 6 colour',
        slug: `${prefix}-colour`,
        type: 'SELECT',
      });
      const material = await service.createAttribute({
        name: 'Step 6 material',
        slug: `${prefix}-material`,
        type: 'SPECIFICATION',
        unit: 'kg',
      });

      const walnut = await service.createAttributeValue(colour.id, {
        value: 'Walnut',
        slug: `${prefix}-walnut`,
        sortOrder: 2,
      });
      const oak = await service.createAttributeValue(colour.id, {
        value: 'Oak',
        slug: `${prefix}-oak`,
        sortOrder: 1,
      });

      assert.equal(walnut.attributeId, colour.id);
      assert.equal(oak.sortOrder, 1);

      // Duplicate value slug within the same attribute returns 409 and writes nothing.
      await assert.rejects(
        service.createAttributeValue(colour.id, { value: 'Walnut', slug: `${prefix}-walnut` }),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'An attribute value with this slug already exists.',
      );
      assert.equal(await client.attributeValue.count({ where: { attributeId: colour.id } }), 2);

      // Values exist only for SELECT attributes.
      await assert.rejects(
        service.createAttributeValue(material.id, { value: 'Teak' }),
        (error: unknown) =>
          error instanceof UnprocessableError &&
          error.message === 'Only a SELECT attribute can have values.',
      );
      await assert.rejects(
        service.updateAttributeValue(material.id, walnut.id, { value: 'Teak' }),
        (error: unknown) =>
          error instanceof UnprocessableError &&
          error.message === 'Only a SELECT attribute can have values.',
      );

      // Value updates and ownership checks.
      const updated = await service.updateAttributeValue(colour.id, oak.id, {
        value: 'Natural Oak',
        sortOrder: 5,
        isActive: false,
      });
      assert.equal(updated.value, 'Natural Oak');
      assert.equal(updated.isActive, false);

      await assert.rejects(
        service.updateAttributeValue(colour.id, 'missing-value', { value: 'X' }),
        (error: unknown) => error instanceof Error && error.name === 'NotFoundError',
      );

      // Detail and list reads return stored values and filters.
      const detail = await service.getAttributeById(colour.id);
      assert.deepEqual(
        detail.values.map((value) => value.id),
        [walnut.id, oak.id],
      );

      const selectAttributes = await service.listAttributes({ type: 'SELECT', isActive: true });
      assert.ok(selectAttributes.some((attribute) => attribute.id === colour.id));
      assert.ok(selectAttributes.every((attribute) => attribute.type === 'SELECT'));
    } finally {
      await cleanup(client, prefix);
    }
  },
);

test(
  'AttributeService blocks a type change after first use and allows it before',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const unused = await service.createAttribute({
        name: 'Step 6 unused',
        slug: `${prefix}-unused`,
        type: 'SPECIFICATION',
      });
      const converted = await service.updateAttribute(unused.id, { type: 'SELECT' });
      assert.equal(converted.type, 'SELECT');

      const used = await service.createAttribute({
        name: 'Step 6 used',
        slug: `${prefix}-used`,
        type: 'SELECT',
      });
      await service.createAttributeValue(used.id, { value: 'Red', slug: `${prefix}-red` });

      await assert.rejects(
        service.updateAttribute(used.id, { type: 'SPECIFICATION' }),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'Attribute type cannot change after first use.',
      );
      const stored = await client.attribute.findUnique({ where: { id: used.id } });
      assert.equal(stored?.type, 'SELECT');

      // A patch that keeps the same type is allowed.
      const renamed = await service.updateAttribute(used.id, {
        type: 'SELECT',
        name: 'Step 6 used renamed',
      });
      assert.equal(renamed.name, 'Step 6 used renamed');
    } finally {
      await cleanup(client, prefix);
    }
  },
);
