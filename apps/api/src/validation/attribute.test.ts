import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adminAttributeListQuerySchema,
  attributeSlugSchema,
  attributeTypeSchema,
  createAttributeSchema,
  createAttributeValueSchema,
  updateAttributeSchema,
  updateAttributeValueSchema,
} from './attribute.js';

test('attribute type schema accepts SELECT and SPECIFICATION only', () => {
  assert.equal(attributeTypeSchema.parse('SELECT'), 'SELECT');
  assert.equal(attributeTypeSchema.parse('SPECIFICATION'), 'SPECIFICATION');
  assert.equal(attributeTypeSchema.safeParse('TEXT').success, false);
  assert.equal(attributeTypeSchema.safeParse('select').success, false);
});

test('attribute slug schema accepts lowercase hyphenated slugs only', () => {
  assert.equal(attributeSlugSchema.parse('material-finish'), 'material-finish');
  assert.equal(attributeSlugSchema.parse('a1'), 'a1');
  assert.equal(attributeSlugSchema.safeParse('Material Finish').success, false);
  assert.equal(attributeSlugSchema.safeParse('a--b').success, false);
  assert.equal(attributeSlugSchema.safeParse('-a').success, false);
  assert.equal(attributeSlugSchema.safeParse('').success, false);
  assert.equal(attributeSlugSchema.safeParse('a'.repeat(121)).success, false);
});

test('create attribute schema accepts a full valid payload', () => {
  const parsed = createAttributeSchema.parse({
    name: '  Material  ',
    slug: 'material',
    type: 'SPECIFICATION',
    unit: ' kg ',
    sortOrder: 2,
    isActive: true,
  });

  assert.equal(parsed.name, 'Material');
  assert.equal(parsed.unit, 'kg');
  assert.equal(parsed.type, 'SPECIFICATION');
});

test('create attribute schema rejects missing type, unknown keys and invalid fields', () => {
  assert.equal(createAttributeSchema.safeParse({ name: 'Colour' }).success, false);
  assert.equal(
    createAttributeSchema.safeParse({ name: 'Colour', type: 'SELECT', extra: true }).success,
    false,
  );
  assert.equal(createAttributeSchema.safeParse({ name: '   ', type: 'SELECT' }).success, false);
  assert.equal(
    createAttributeSchema.safeParse({ name: 'Colour', type: 'SELECT', unit: '' }).success,
    false,
  );
  assert.equal(
    createAttributeSchema.safeParse({ name: 'Colour', type: 'SELECT', sortOrder: -1 }).success,
    false,
  );
});

test('update attribute schema rejects an empty body and accepts nullable unit and type', () => {
  assert.equal(updateAttributeSchema.safeParse({}).success, false);
  assert.equal(updateAttributeSchema.safeParse({ unknown: true }).success, false);

  const parsed = updateAttributeSchema.parse({
    type: 'SPECIFICATION',
    unit: null,
    isActive: false,
  });
  assert.equal(parsed.type, 'SPECIFICATION');
  assert.equal(parsed.unit, null);
  assert.equal(parsed.isActive, false);
});

test('create attribute value schema accepts a valid payload and rejects unknown keys', () => {
  const parsed = createAttributeValueSchema.parse({
    value: '  Walnut  ',
    slug: 'walnut',
    sortOrder: 1,
    isActive: true,
  });
  assert.equal(parsed.value, 'Walnut');

  assert.equal(createAttributeValueSchema.safeParse({ value: '' }).success, false);
  assert.equal(
    createAttributeValueSchema.safeParse({ value: 'Walnut', extra: true }).success,
    false,
  );
  assert.equal(
    createAttributeValueSchema.safeParse({ value: 'Walnut', sortOrder: 1.5 }).success,
    false,
  );
});

test('update attribute value schema rejects an empty body', () => {
  assert.equal(updateAttributeValueSchema.safeParse({}).success, false);
  assert.equal(updateAttributeValueSchema.safeParse({ unknown: true }).success, false);

  const parsed = updateAttributeValueSchema.parse({ value: 'Oak', isActive: false });
  assert.equal(parsed.value, 'Oak');
  assert.equal(parsed.isActive, false);
});

test('admin attribute list query parses type and isActive and rejects unknown values', () => {
  assert.deepEqual(adminAttributeListQuerySchema.parse({}), {
    type: undefined,
    isActive: undefined,
  });
  assert.deepEqual(adminAttributeListQuerySchema.parse({ type: 'SELECT', isActive: 'true' }), {
    type: 'SELECT',
    isActive: true,
  });
  assert.deepEqual(adminAttributeListQuerySchema.parse({ isActive: 'false' }), {
    type: undefined,
    isActive: false,
  });
  assert.equal(adminAttributeListQuerySchema.safeParse({ type: 'NUMBER' }).success, false);
  assert.equal(adminAttributeListQuerySchema.safeParse({ isActive: 'yes' }).success, false);
  assert.equal(adminAttributeListQuerySchema.safeParse({ extra: '1' }).success, false);
});
