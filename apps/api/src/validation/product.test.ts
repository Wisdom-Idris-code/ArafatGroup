import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProductSchema, updateProductSchema } from './product.js';

test('createProductSchema accepts a simple product payload', () => {
  const result = createProductSchema.parse({
    name: 'Sofa',
    type: 'SIMPLE',
    sku: 'SOFA-1',
    priceCents: 50000,
    categoryId: 'cat-1',
  });
  assert.equal(result.type, 'SIMPLE');
  assert.equal(result.sku, 'SOFA-1');
});

test('createProductSchema requires sku and price for a simple product', () => {
  const missingSku = createProductSchema.safeParse({ name: 'Sofa', type: 'SIMPLE', priceCents: 50000, categoryId: 'cat-1' });
  assert.equal(missingSku.success, false);
  const missingPrice = createProductSchema.safeParse({ name: 'Sofa', type: 'SIMPLE', sku: 'SOFA-1', categoryId: 'cat-1' });
  assert.equal(missingPrice.success, false);
});

test('createProductSchema requires at least one variant for a variant product', () => {
  const result = createProductSchema.safeParse({
    name: 'Chair',
    type: 'VARIANT',
    categoryId: 'cat-1',
    variants: [],
  });
  assert.equal(result.success, false);
});

test('createProductSchema rejects product-level sku or price for a variant product', () => {
  const withSku = createProductSchema.safeParse({
    name: 'Chair',
    type: 'VARIANT',
    sku: 'CHAIR-1',
    categoryId: 'cat-1',
    variants: [
      {
        sku: 'CHAIR-V1',
        priceCents: 60000,
        optionValues: [{ attributeId: 'attr-1', attributeValueId: 'val-1' }],
      },
    ],
  });
  assert.equal(withSku.success, false);

  const withPrice = createProductSchema.safeParse({
    name: 'Chair',
    type: 'VARIANT',
    priceCents: 60000,
    categoryId: 'cat-1',
    variants: [
      {
        sku: 'CHAIR-V1',
        priceCents: 60000,
        optionValues: [{ attributeId: 'attr-1', attributeValueId: 'val-1' }],
      },
    ],
  });
  assert.equal(withPrice.success, false);
});

test('createProductSchema rejects unknown keys', () => {
  assert.equal(
    createProductSchema.safeParse({
      name: 'Sofa',
      type: 'SIMPLE',
      sku: 'SOFA-1',
      priceCents: 50000,
      categoryId: 'cat-1',
      reservedQuantity: 1,
    }).success,
    false,
  );
});

test('updateProductSchema requires at least one field and rejects unknown keys', () => {
  assert.equal(updateProductSchema.safeParse({}).success, false);
  assert.equal(updateProductSchema.safeParse({ reservedQuantity: 1 }).success, false);
  assert.equal(updateProductSchema.safeParse({ name: 'New name' }).success, true);
});
