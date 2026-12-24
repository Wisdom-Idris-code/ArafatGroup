import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  categoryAttributeListSchema,
  categorySlugSchema,
  cloudinaryPublicIdSchema,
  createCategorySchema,
  publicCategoryListQuerySchema,
  replaceCategoryAttributesSchema,
  updateCategorySchema,
} from './category.js';

test('category slug schema accepts lowercase hyphenated slugs only', () => {
  assert.equal(categorySlugSchema.parse('living-room'), 'living-room');
  assert.equal(categorySlugSchema.parse('a1'), 'a1');
  assert.equal(categorySlugSchema.safeParse('Living Room').success, false);
  assert.equal(categorySlugSchema.safeParse('a--b').success, false);
  assert.equal(categorySlugSchema.safeParse('-a').success, false);
  assert.equal(categorySlugSchema.safeParse('').success, false);
  assert.equal(categorySlugSchema.safeParse('a'.repeat(121)).success, false);
});

test('cloudinary public id schema rejects empty and overlong values', () => {
  assert.equal(cloudinaryPublicIdSchema.parse('folder/image'), 'folder/image');
  assert.equal(cloudinaryPublicIdSchema.safeParse('').success, false);
  assert.equal(cloudinaryPublicIdSchema.safeParse('a'.repeat(513)).success, false);
});

test('create category schema accepts a full valid payload', () => {
  const parsed = createCategorySchema.parse({
    name: '  Living Room  ',
    slug: 'living-room',
    description: 'Sofas and chairs',
    parentId: 'parent-1',
    sortOrder: 2,
    isActive: true,
    imagePublicId: 'catalogue/living-room',
    attributes: [
      { attributeId: 'a1', isRequired: true, isVariantDefining: false, sortOrder: 1 },
      { attributeId: 'a2' },
    ],
  });

  assert.equal(parsed.name, 'Living Room');
  assert.equal(parsed.attributes?.length, 2);
});

test('create category schema rejects empty names, unknown keys and duplicate attributes', () => {
  assert.equal(createCategorySchema.safeParse({ name: '   ' }).success, false);

  const unknown = createCategorySchema.safeParse({ name: 'Sofas', extra: true });
  assert.equal(unknown.success, false);

  const duplicate = createCategorySchema.safeParse({
    name: 'Sofas',
    attributes: [{ attributeId: 'a1' }, { attributeId: 'a1' }],
  });
  assert.equal(duplicate.success, false);
  if (!duplicate.success) {
    assert.ok(duplicate.error.issues.some((issue) => issue.path.join('.') === 'attributes.1.attributeId'));
  }

  assert.equal(
    createCategorySchema.safeParse({ name: 'Sofas', attributes: [{ attributeId: '', extra: 1 }] }).success,
    false,
  );
});

test('update category schema rejects an empty body and accepts nullable fields', () => {
  assert.equal(updateCategorySchema.safeParse({}).success, false);
  assert.equal(updateCategorySchema.safeParse({ unknown: true }).success, false);

  const parsed = updateCategorySchema.parse({
    parentId: null,
    description: null,
    imagePublicId: null,
    isActive: false,
  });
  assert.equal(parsed.parentId, null);
  assert.equal(parsed.description, null);
  assert.equal(parsed.imagePublicId, null);
  assert.equal(parsed.isActive, false);
});

test('replace category attributes schema requires the attributes array and allows an empty list', () => {
  assert.equal(replaceCategoryAttributesSchema.safeParse({}).success, false);
  assert.deepEqual(replaceCategoryAttributesSchema.parse({ attributes: [] }), { attributes: [] });
  assert.equal(
    replaceCategoryAttributesSchema.safeParse({
      attributes: [{ attributeId: 'a1', isVariantDefining: true }],
      extra: true,
    }).success,
    false,
  );
});

test('attribute list schema rejects duplicate attribute identifiers', () => {
  const result = categoryAttributeListSchema.safeParse([
    { attributeId: 'a1' },
    { attributeId: 'a1' },
  ]);
  assert.equal(result.success, false);
});

test('public category list query parses tree as a boolean and rejects unknown values', () => {
  assert.deepEqual(publicCategoryListQuerySchema.parse({}), { tree: false });
  assert.deepEqual(publicCategoryListQuerySchema.parse({ tree: 'true' }), { tree: true });
  assert.deepEqual(publicCategoryListQuerySchema.parse({ tree: 'false' }), { tree: false });
  assert.equal(publicCategoryListQuerySchema.safeParse({ tree: 'yes' }).success, false);
  assert.equal(publicCategoryListQuerySchema.safeParse({ extra: '1' }).success, false);
});
