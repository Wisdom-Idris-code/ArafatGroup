import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import type { CollectionService } from './collectionService.js';

// Integration tests for CollectionService membership transactions.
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

async function getIntegration(): Promise<{ client: PrismaClient; service: CollectionService }> {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const serviceModule = await import('./collectionService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return { client, service: new serviceModule.CollectionService(client) };
}

function uniquePrefix(): string {
  return `p5-step7-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanup(client: PrismaClient, prefix: string): Promise<void> {
  const collections = await client.collection.findMany({
    where: { slug: { startsWith: prefix } },
    select: { id: true },
  });
  const collectionIds = collections.map((collection) => collection.id);
  if (collectionIds.length > 0) {
    await client.productCollection.deleteMany({
      where: { collectionId: { in: collectionIds } },
    });
  }
  const products = await client.product.findMany({
    where: { slug: { startsWith: prefix } },
    select: { id: true },
  });
  const productIds = products.map((product) => product.id);
  if (productIds.length > 0) {
    await client.productCollection.deleteMany({
      where: { productId: { in: productIds } },
    });
    await client.product.deleteMany({ where: { id: { in: productIds } } });
  }
  await client.category.deleteMany({ where: { slug: { startsWith: prefix } } });
  await client.collection.deleteMany({ where: { slug: { startsWith: prefix } } });
}

test(
  'CollectionService keeps membership writes transactional on the disposable database',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    try {
      const category = await client.category.create({
        data: { name: 'Step 7 category', slug: `${prefix}-category` },
        select: { id: true },
      });
      const createProduct = (suffix: string) =>
        client.product.create({
          data: {
            name: `Step 7 product ${suffix}`,
            slug: `${prefix}-product-${suffix}`,
            type: 'VARIANT',
            categoryId: category.id,
          },
          select: { id: true },
        });
      const p1 = await createProduct('one');
      const p2 = await createProduct('two');

      const collection = await service.createCollection({
        name: 'Step 7 collection',
        slug: `${prefix}-collection`,
        sortOrder: 1,
      });
      assert.equal(collection.slug, `${prefix}-collection`);

      await assert.rejects(
        service.createCollection({ name: 'Duplicate', slug: `${prefix}-collection` }),
        (error: unknown) =>
          error instanceof ConflictError &&
          error.message === 'A collection with this slug already exists.',
      );

      // Replace the full set: upsert both products with their display order.
      const first = await service.replaceCollectionProducts(collection.id, [
        { productId: p1.id, sortOrder: 20 },
        { productId: p2.id, sortOrder: 10 },
      ]);
      assert.deepEqual(first, [
        { productId: p2.id, sortOrder: 10 },
        { productId: p1.id, sortOrder: 20 },
      ]);

      // Replace again with a smaller set: p1 is removed, p2 keeps a new order.
      const second = await service.replaceCollectionProducts(collection.id, [
        { productId: p2.id, sortOrder: 5 },
      ]);
      assert.deepEqual(second, [{ productId: p2.id, sortOrder: 5 }]);
      assert.equal(
        await client.productCollection.count({ where: { collectionId: collection.id } }),
        1,
      );

      // Update the display order of one product.
      const reordered = await service.updateCollectionProductOrder(collection.id, p2.id, 0);
      assert.deepEqual(reordered, { productId: p2.id, sortOrder: 0 });

      // Add p1 back and remove only that link.
      await service.replaceCollectionProducts(collection.id, [
        { productId: p1.id, sortOrder: 1 },
        { productId: p2.id, sortOrder: 0 },
      ]);
      const removed = await service.removeCollectionProduct(collection.id, p1.id);
      assert.equal(removed.productId, p1.id);
      assert.equal(
        await client.productCollection.count({
          where: { collectionId: collection.id, productId: p1.id },
        }),
        0,
      );
      assert.equal(
        await client.productCollection.count({
          where: { collectionId: collection.id, productId: p2.id },
        }),
        1,
      );
      assert.ok(await client.product.findUnique({ where: { id: p1.id } }));

      // Missing and soft-deleted products are rejected before any link write.
      await assert.rejects(
        service.replaceCollectionProducts(collection.id, [{ productId: 'missing-product' }]),
        (error: unknown) =>
          error instanceof NotFoundError && error.message === 'Product not found: missing-product.',
      );
      await client.product.update({
        where: { id: p1.id },
        data: { deletedAt: new Date() },
      });
      await assert.rejects(
        service.replaceCollectionProducts(collection.id, [{ productId: p1.id }]),
        (error: unknown) =>
          error instanceof ConflictError && error.message === `Product is deleted: ${p1.id}.`,
      );
      assert.equal(
        await client.productCollection.count({ where: { collectionId: collection.id } }),
        1,
      );
      await assert.rejects(
        client.$transaction((tx) => service.validateMembersInTx(tx, [p1.id])),
        (error: unknown) => error instanceof ConflictError,
      );
      await client.product.update({
        where: { id: p1.id },
        data: { deletedAt: null },
      });

      // Soft delete removes links, sets deletedAt and isActive false, and keeps products.
      const deleted = await service.softDeleteCollection(collection.id);
      assert.equal(deleted.isActive, false);
      assert.ok(deleted.deletedAt instanceof Date);
      assert.equal(
        await client.productCollection.count({ where: { collectionId: collection.id } }),
        0,
      );
      assert.ok(await client.product.findUnique({ where: { id: p1.id } }));
      assert.ok(await client.product.findUnique({ where: { id: p2.id } }));
      await assert.rejects(
        service.getPublicCollectionBySlug(`${prefix}-collection`),
        (error: unknown) =>
          error instanceof NotFoundError && error.message === 'Collection not found.',
      );
    } finally {
      await cleanup(client, prefix);
    }
  },
);
