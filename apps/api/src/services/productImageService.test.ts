import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { ProductImageService } from './productImageService.js';

type ImageRow = {
  id: string;
  productId: string;
  variantId: string | null;
  cloudinaryPublicId: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: Date;
};

function imageRow(overrides: Partial<ImageRow> = {}): ImageRow {
  return {
    id: 'img-1',
    productId: 'prod-1',
    variantId: null,
    cloudinaryPublicId: 'products/hero',
    alt: 'Hero',
    width: 1200,
    height: 900,
    format: 'jpg',
    sortOrder: 0,
    isPrimary: false,
    createdAt: new Date('2026-02-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createFakePrisma(options: {
  product?: { id: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' } | null;
  variant?: { id: string; productId: string } | null;
  image?: ImageRow | null;
  nextImage?: { id: string } | null;
  otherPrimaryCount?: number;
  createdImage?: ImageRow;
  updatedImage?: ImageRow;
  executeCounts?: number;
} = {}) {
  const events: string[] = [];
  const transactions: number[] = [];
  const updateManyCalls: unknown[] = [];
  const deleteCalls: unknown[] = [];
  const createdRows: unknown[] = [];

  const createdImage = options.createdImage ?? imageRow({ id: 'img-created' });
  const updatedImage = options.updatedImage ?? imageRow({ id: 'img-updated', isPrimary: true });

  const client = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      transactions.push(1);
      events.push('transaction');
      return fn(client);
    },
    product: {
      findUnique: async () => {
        events.push('product.findUnique');
        return options.product === undefined
          ? { id: 'prod-1', status: 'DRAFT' as const }
          : options.product;
      },
    },
    productVariant: {
      findUnique: async () => {
        events.push('productVariant.findUnique');
        return options.variant === undefined
          ? { id: 'var-1', productId: 'prod-1' }
          : options.variant;
      },
    },
    productImage: {
      findUnique: async () => {
        events.push('productImage.findUnique');
        return options.image === undefined ? imageRow() : options.image;
      },
      findFirst: async () => {
        events.push('productImage.findFirst');
        return options.nextImage === undefined ? null : options.nextImage;
      },
      count: async () => {
        events.push('productImage.count');
        return options.otherPrimaryCount ?? 0;
      },
      create: async (args: { data: unknown; select?: unknown }) => {
        events.push('productImage.create');
        createdRows.push(args.data);
        return createdImage;
      },
      update: async (_args: { where: { id: string }; data: unknown; select?: unknown }) => {
        events.push('productImage.update');
        return updatedImage;
      },
      updateMany: async (args: { where: unknown; data: unknown }) => {
        events.push('productImage.updateMany');
        updateManyCalls.push(args);
        return { count: options.executeCounts ?? 1 };
      },
      delete: async (args: { where: { id: string } }) => {
        events.push('productImage.delete');
        deleteCalls.push(args);
        return existingImage(args.where.id);
      },
    },
  };

  function existingImage(id: string): ImageRow {
    return imageRow({ id });
  }

  return {
    prisma: client as unknown as PrismaClient,
    events,
    transactions,
    updateManyCalls,
    deleteCalls,
    createdRows,
  };
}

test('addProductImage checks product ownership, clears primaries and inserts a product-level image', async () => {
  const fake = createFakePrisma({});
  const service = new ProductImageService(fake.prisma);

  const image = await service.addProductImage('prod-1', {
    cloudinaryPublicId: 'products/new',
    alt: 'New',
    sortOrder: 2,
    isPrimary: true,
  });

  assert.equal(image.id, 'img-created');
  assert.equal(fake.transactions.length, 1);
  assert.deepEqual(fake.updateManyCalls, [
    {
      where: { productId: 'prod-1', variantId: null, isPrimary: true },
      data: { isPrimary: false },
    },
  ]);
  assert.equal(fake.events.includes('productImage.create'), true);
});

test('addProductImage returns 404 for a missing product and does not write', async () => {
  const fake = createFakePrisma({ product: null });
  const service = new ProductImageService(fake.prisma);

  await assert.rejects(
    service.addProductImage('missing', { cloudinaryPublicId: 'products/x' }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Product not found.',
  );
  assert.equal(fake.events.includes('productImage.create'), false);
  assert.equal(fake.updateManyCalls.length, 0);
});

test('addVariantImage checks variant ownership and inserts a variant-level image', async () => {
  const fake = createFakePrisma({});
  const service = new ProductImageService(fake.prisma);

  const image = await service.addVariantImage('prod-1', 'var-1', {
    cloudinaryPublicId: 'variants/new',
    isPrimary: true,
  });

  assert.equal(image.id, 'img-created');
  assert.deepEqual(fake.updateManyCalls, [
    {
      where: { productId: 'prod-1', variantId: 'var-1', isPrimary: true },
      data: { isPrimary: false },
    },
  ]);
});

test('addVariantImage returns 404 for a missing variant and 422 when it belongs to another product', async () => {
  const missing = createFakePrisma({ variant: null });
  await assert.rejects(
    new ProductImageService(missing.prisma).addVariantImage('prod-1', 'missing', {
      cloudinaryPublicId: 'variants/x',
    }),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Variant not found.',
  );

  const wrongProduct = createFakePrisma({ variant: { id: 'var-1', productId: 'prod-2' } });
  await assert.rejects(
    new ProductImageService(wrongProduct.prisma).addVariantImage('prod-1', 'var-1', {
      cloudinaryPublicId: 'variants/x',
    }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Variant does not belong to this product.',
  );
  assert.equal(wrongProduct.events.includes('productImage.create'), false);
});

test('updateImage swaps the primary by clearing other primaries in the same scope', async () => {
  const fake = createFakePrisma({ image: imageRow({ isPrimary: false }) });
  const service = new ProductImageService(fake.prisma);

  const image = await service.updateImage('img-1', { isPrimary: true, alt: 'Updated' });

  assert.equal(image.id, 'img-updated');
  assert.deepEqual(fake.updateManyCalls, [
    {
      where: {
        productId: 'prod-1',
        variantId: null,
        isPrimary: true,
        id: { not: 'img-1' },
      },
      data: { isPrimary: false },
    },
  ]);
});

test('updateImage rejects clearing the last primary on a published product', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', status: 'PUBLISHED' },
    image: imageRow({ isPrimary: true }),
    otherPrimaryCount: 0,
  });
  const service = new ProductImageService(fake.prisma);

  await assert.rejects(
    service.updateImage('img-1', { isPrimary: false }),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'A published product cannot lose its last primary image.',
  );
  assert.equal(fake.events.includes('productImage.update'), false);
});

test('updateImage allows clearing the last primary on a draft product', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', status: 'DRAFT' },
    image: imageRow({ isPrimary: true }),
    otherPrimaryCount: 0,
  });
  const service = new ProductImageService(fake.prisma);

  const image = await service.updateImage('img-1', { isPrimary: false });
  assert.equal(image.id, 'img-updated');
});

test('removeImage promotes the next primary and returns the removed image', async () => {
  const fake = createFakePrisma({
    image: imageRow({ isPrimary: true }),
    nextImage: { id: 'img-2' },
  });
  const service = new ProductImageService(fake.prisma);

  const removed = await service.removeImage('img-1');

  assert.equal(removed.id, 'img-1');
  assert.equal(fake.deleteCalls.length, 1);
  assert.deepEqual(fake.deleteCalls, [{ where: { id: 'img-1' } }]);
  // Promotion update happens after delete.
  assert.equal(fake.events.filter((event) => event === 'productImage.update').length, 1);
});

test('removeImage does not promote when the removed image is not primary', async () => {
  const fake = createFakePrisma({
    image: imageRow({ isPrimary: false }),
    nextImage: { id: 'img-2' },
  });
  const service = new ProductImageService(fake.prisma);

  await service.removeImage('img-1');

  assert.equal(fake.events.filter((event) => event === 'productImage.update').length, 0);
});

test('removeImage rejects removing the last primary from a published product', async () => {
  const fake = createFakePrisma({
    product: { id: 'prod-1', status: 'PUBLISHED' },
    image: imageRow({ isPrimary: true }),
    otherPrimaryCount: 0,
  });
  const service = new ProductImageService(fake.prisma);

  await assert.rejects(
    service.removeImage('img-1'),
    (error: unknown) =>
      error instanceof ConflictError &&
      error.message === 'A published product cannot lose its last primary image.',
  );
  assert.equal(fake.deleteCalls.length, 0);
});

test('removeImage returns 404 for a missing image', async () => {
  const fake = createFakePrisma({ image: null });
  const service = new ProductImageService(fake.prisma);

  await assert.rejects(
    service.removeImage('missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Image not found.',
  );
  assert.equal(fake.deleteCalls.length, 0);
});

test('createImagesInTx validates ownership and inserts product and variant images', async () => {
  const fake = createFakePrisma({});
  const service = new ProductImageService(fake.prisma);

  const images = await service.createImagesInTx(
    fake.prisma as unknown as Parameters<typeof service.createImagesInTx>[0],
    'prod-1',
    [{ cloudinaryPublicId: 'products/p1', isPrimary: true }],
    [{ variantId: 'var-1', cloudinaryPublicId: 'variants/v1', sortOrder: 1 }],
  );

  assert.equal(images.length, 2);
  assert.equal(fake.events.filter((event) => event === 'productImage.create').length, 2);
  assert.equal(fake.updateManyCalls.length, 1);
});

test('createImagesInTx returns 404 for a missing product or variant', async () => {
  const missingProduct = createFakePrisma({ product: null });
  await assert.rejects(
    new ProductImageService(missingProduct.prisma).createImagesInTx(
      missingProduct.prisma as never,
      'missing',
      [{ cloudinaryPublicId: 'products/x' }],
      [],
    ),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Product not found.',
  );

  const missingVariant = createFakePrisma({ variant: null });
  await assert.rejects(
    new ProductImageService(missingVariant.prisma).createImagesInTx(
      missingVariant.prisma as never,
      'prod-1',
      [],
      [{ variantId: 'missing', cloudinaryPublicId: 'variants/x' }],
    ),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Variant not found.',
  );

  const wrongProduct = createFakePrisma({ variant: { id: 'var-1', productId: 'prod-2' } });
  await assert.rejects(
    new ProductImageService(wrongProduct.prisma).createImagesInTx(
      wrongProduct.prisma as never,
      'prod-1',
      [],
      [{ variantId: 'var-1', cloudinaryPublicId: 'variants/x' }],
    ),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Variant does not belong to this product.',
  );
});
