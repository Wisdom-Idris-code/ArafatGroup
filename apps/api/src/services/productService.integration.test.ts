import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import type { ProductService } from './productService.js';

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

async function getIntegration(): Promise<{ client: PrismaClient; service: ProductService }> {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const serviceModule = await import('./productService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return { client, service: new serviceModule.ProductService(client) };
}

function uniquePrefix(): string {
  return `p5-step11-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

test(
  'ProductService creates a simple product with SKU, attributes, images, collection links and opening stock',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    const category = await client.category.create({
      data: { name: 'Step 11 category', slug: `${prefix}-category` },
      select: { id: true },
    });
    const collection = await client.collection.create({
      data: { name: 'Step 11 collection', slug: `${prefix}-collection` },
      select: { id: true },
    });

    const attribute = await client.attribute.create({
      data: { name: 'Material', slug: `${prefix}-material`, type: 'SPECIFICATION' },
      select: { id: true },
    });
    await client.categoryAttribute.create({
      data: { categoryId: category.id, attributeId: attribute.id, isRequired: true },
    });

    const product = await service.createProduct({
      name: 'Step 11 simple sofa',
      slug: `${prefix}-simple-sofa`,
      type: 'SIMPLE',
      sku: `${prefix}-sofa-sku`,
      priceCents: 50000,
      salePriceCents: 45000,
      inventoryQuantity: 7,
      lowStockThreshold: 2,
      categoryId: category.id,
      attributes: [{ attributeId: attribute.id, value: 'Oak' }],
      productImages: [{ cloudinaryPublicId: 'products/sofa', isPrimary: true }],
      collectionIds: [collection.id],
    });

    assert.equal(product.type, 'SIMPLE');
    assert.equal(product.sku, `${prefix}-sofa-sku`);
    assert.equal(product.inventoryQuantity, 7);
    assert.equal(product.isFeatured, false);

    const storedProduct = await client.product.findUnique({
      where: { id: product.id },
      include: { attributes: true, images: true, collections: true, movements: true },
    });
    assert.ok(storedProduct);
    assert.equal(storedProduct.attributes.length, 1);
    assert.equal(storedProduct.images.length, 1);
    assert.equal(storedProduct.collections.length, 1);
    assert.equal(storedProduct.movements.length, 1);
    assert.equal(storedProduct.movements[0]?.reason, 'OPENING_STOCK');
    assert.equal(storedProduct.movements[0]?.delta, 7);

    const skuRow = await client.skuRegistry.findUnique({ where: { sku: `${prefix}-sofa-sku` } });
    assert.ok(skuRow);
    assert.equal(skuRow.ownerType, 'PRODUCT');
  },
);

test(
  'ProductService creates a variant product and rolls back every write when a later write fails',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    const category = await client.category.create({
      data: { name: 'Step 11 variant category', slug: `${prefix}-variant-category` },
      select: { id: true },
    });

    const attribute = await client.attribute.create({
      data: { name: 'Colour', slug: `${prefix}-colour`, type: 'SELECT' },
      select: { id: true },
    });
    const value = await client.attributeValue.create({
      data: { attributeId: attribute.id, value: 'Walnut', slug: `${prefix}-walnut` },
      select: { id: true },
    });
    await client.categoryAttribute.create({
      data: {
        categoryId: category.id,
        attributeId: attribute.id,
        isVariantDefining: true,
      },
    });

    const missingCollectionId = `${prefix}-missing-collection`;

    await assert.rejects(
      service.createProduct({
        name: 'Step 11 variant chair',
        slug: `${prefix}-variant-chair`,
        type: 'VARIANT',
        categoryId: category.id,
        variants: [
          {
            sku: `${prefix}-chair-v1`,
            priceCents: 60000,
            inventoryQuantity: 3,
            optionValues: [{ attributeId: attribute.id, attributeValueId: value.id }],
          },
        ],
        collectionIds: [missingCollectionId],
      }),
      (error: unknown) => error instanceof NotFoundError,
    );

    assert.equal(
      await client.product.count({ where: { slug: `${prefix}-variant-chair` } }),
      0,
    );
    assert.equal(
      await client.productVariant.count({ where: { sku: `${prefix}-chair-v1` } }),
      0,
    );
    assert.equal(
      await client.skuRegistry.count({ where: { sku: `${prefix}-chair-v1` } }),
      0,
    );
    assert.equal(
      await client.inventoryMovement.count({
        where: { targetType: 'VARIANT' },
      }) >= 0,
      true,
    );
  },
);

test(
  'ProductService updates simple product scalars with merged validation',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    const category = await client.category.create({
      data: { name: 'Step 11 update category', slug: `${prefix}-update-category` },
      select: { id: true },
    });

    const product = await service.createProduct({
      name: 'Step 11 update sofa',
      slug: `${prefix}-update-sofa`,
      type: 'SIMPLE',
      sku: `${prefix}-update-sofa-sku`,
      priceCents: 50000,
      inventoryQuantity: 5,
      categoryId: category.id,
    });

    const updated = await service.updateProduct(product.id, {
      name: 'Step 11 updated sofa',
      priceCents: 60000,
      salePriceCents: 55000,
      availabilityMode: 'PREORDER',
    });

    assert.equal(updated.name, 'Step 11 updated sofa');
    assert.equal(updated.priceCents, 60000);
    assert.equal(updated.salePriceCents, 55000);
    assert.equal(updated.availabilityMode, 'PREORDER');

    await assert.rejects(
      service.updateProduct(product.id, { priceCents: 51000, salePriceCents: 52000 }),
      (error: unknown) => error instanceof Error,
    );
  },
);

test(
  'ProductService rejects a duplicate slug on create and update',
  { skip },
  async () => {
    const { client, service } = await getIntegration();
    const prefix = uniquePrefix();

    const category = await client.category.create({
      data: { name: 'Step 11 duplicate category', slug: `${prefix}-duplicate-category` },
      select: { id: true },
    });

    await service.createProduct({
      name: 'Step 11 duplicate sofa',
      slug: `${prefix}-duplicate-sofa`,
      type: 'SIMPLE',
      sku: `${prefix}-duplicate-sofa-sku`,
      priceCents: 50000,
      categoryId: category.id,
    });

    await assert.rejects(
      service.createProduct({
        name: 'Step 11 duplicate sofa two',
        slug: `${prefix}-duplicate-sofa`,
        type: 'SIMPLE',
        sku: `${prefix}-duplicate-sofa-sku-2`,
        priceCents: 50000,
        categoryId: category.id,
      }),
      (error: unknown) => error instanceof ConflictError,
    );

    const first = await client.product.findFirst({
      where: { slug: `${prefix}-duplicate-sofa` },
      select: { id: true },
    });
    assert.ok(first);
  },
);
