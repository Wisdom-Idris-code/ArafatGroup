import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  collectionSlugSchema,
  createCollectionSchema,
  replaceCollectionProductsSchema,
  updateCollectionProductOrderSchema,
  updateCollectionSchema,
} from './collection.js';

test('collectionSlugSchema accepts lowercase hyphenated slugs and rejects invalid ones', () => {
  assert.equal(collectionSlugSchema.parse(' living-room '), 'living-room');
  for (const bad of ['', 'Living Room', 'living_room', '-living', 'living-']) {
    assert.equal(collectionSlugSchema.safeParse(bad).success, false, bad);
  }
});

test('createCollectionSchema trims the name and rejects unknown keys', () => {
  const parsed = createCollectionSchema.parse({
    name: '  Featured Pieces  ',
    description: 'Curated pieces.',
    sortOrder: 2,
    isActive: false,
  });
  assert.deepEqual(parsed, {
    name: 'Featured Pieces',
    description: 'Curated pieces.',
    sortOrder: 2,
    isActive: false,
  });

  assert.equal(createCollectionSchema.safeParse({ name: 'Okay', extra: 1 }).success, false);
  assert.equal(createCollectionSchema.safeParse({ name: '' }).success, false);
  assert.equal(createCollectionSchema.safeParse({ name: 'Okay', sortOrder: -1 }).success, false);
});

test('updateCollectionSchema allows nullable fields and rejects an empty patch', () => {
  const parsed = updateCollectionSchema.parse({
    description: null,
    imagePublicId: null,
    isActive: true,
  });
  assert.deepEqual(parsed, { description: null, imagePublicId: null, isActive: true });

  assert.equal(updateCollectionSchema.safeParse({}).success, false);
  assert.equal(updateCollectionSchema.safeParse({ unknown: true }).success, false);
  assert.equal(updateCollectionSchema.safeParse({ slug: 'Bad Slug' }).success, false);
});

test('replaceCollectionProductsSchema validates the full set and rejects duplicate products', () => {
  const parsed = replaceCollectionProductsSchema.parse({
    products: [
      { productId: 'p1', sortOrder: 2 },
      { productId: 'p2' },
    ],
  });
  assert.equal(parsed.products.length, 2);

  const duplicate = replaceCollectionProductsSchema.safeParse({
    products: [{ productId: 'p1' }, { productId: 'p1', sortOrder: 1 }],
  });
  assert.equal(duplicate.success, false);
  if (!duplicate.success) {
    assert.ok(duplicate.error.issues.some((issue) => issue.path.join('.') === 'products.1.productId'));
  }

  assert.equal(
    replaceCollectionProductsSchema.safeParse({ products: [{ productId: 'p1', extra: 1 }] }).success,
    false,
  );
  assert.equal(replaceCollectionProductsSchema.safeParse({}).success, false);
});

test('updateCollectionProductOrderSchema requires a non-negative integer sort order', () => {
  assert.deepEqual(updateCollectionProductOrderSchema.parse({ sortOrder: 0 }), { sortOrder: 0 });
  assert.equal(updateCollectionProductOrderSchema.safeParse({ sortOrder: -1 }).success, false);
  assert.equal(updateCollectionProductOrderSchema.safeParse({ sortOrder: 1.5 }).success, false);
  assert.equal(updateCollectionProductOrderSchema.safeParse({}).success, false);
  assert.equal(updateCollectionProductOrderSchema.safeParse({ sortOrder: 1, extra: true }).success, false);
});
