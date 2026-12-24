import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictError, NotFoundError } from './errors.js';
import { assertParentAssignmentValid, MAX_CATEGORY_DEPTH } from './categoryHierarchy.js';
import { slugify } from './slug.js';

const ROOT = { id: 'root', parentId: null };
const CHILD = { id: 'child', parentId: 'root' };
const GRANDCHILD = { id: 'grandchild', parentId: 'child' };

test('maximum category depth is 3 levels', () => {
  assert.equal(MAX_CATEGORY_DEPTH, 3);
});

test('a new category can sit at level 1, 2 or 3', () => {
  assert.doesNotThrow(() => assertParentAssignmentValid([], null, null));
  assert.doesNotThrow(() => assertParentAssignmentValid([ROOT], null, 'root'));
  assert.doesNotThrow(() => assertParentAssignmentValid([ROOT, CHILD], null, 'child'));
});

test('a new category under a level 3 parent is rejected', () => {
  assert.throws(
    () => assertParentAssignmentValid([ROOT, CHILD, GRANDCHILD], null, 'grandchild'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy cannot exceed 3 levels.',
  );
});

test('a new category under a missing parent is rejected', () => {
  assert.throws(
    () => assertParentAssignmentValid([ROOT], null, 'missing'),
    (error: unknown) => error instanceof NotFoundError && error.message === 'Category parent not found.',
  );
});

test('setting the parent to the category itself is a cycle', () => {
  assert.throws(
    () => assertParentAssignmentValid([ROOT], 'root', 'root'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy cannot contain a cycle.',
  );
});

test('moving a category under its own descendant is a cycle', () => {
  const nodes = [ROOT, CHILD, GRANDCHILD];
  assert.throws(
    () => assertParentAssignmentValid(nodes, 'root', 'grandchild'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy cannot contain a cycle.',
  );
  assert.throws(
    () => assertParentAssignmentValid(nodes, 'child', 'grandchild'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy cannot contain a cycle.',
  );
});

test('a valid move to a sibling parent keeps the tree valid', () => {
  const otherRoot = { id: 'other-root', parentId: null };
  assert.doesNotThrow(() =>
    assertParentAssignmentValid([ROOT, CHILD, GRANDCHILD, otherRoot], 'child', 'other-root'),
  );
});

test('a move keeps the maximum depth of the moved subtree within 3 levels', () => {
  const otherRoot = { id: 'other-root', parentId: null };
  const otherChild = { id: 'other-child', parentId: 'other-root' };
  const nodes = [ROOT, CHILD, GRANDCHILD, otherRoot, otherChild];

  // child currently sits at level 2 and has a child at level 3.
  // Moving it under other-child would put it at level 3 with a child at level 4.
  assert.throws(
    () => assertParentAssignmentValid(nodes, 'child', 'other-child'),
    (error: unknown) =>
      error instanceof ConflictError && error.message === 'Category hierarchy cannot exceed 3 levels.',
  );

  // Moving it under other-root puts it at level 2 with a child at level 3.
  assert.doesNotThrow(() => assertParentAssignmentValid(nodes, 'child', 'other-root'));
});

test('clearing a parent moves the category to level 1', () => {
  assert.doesNotThrow(() => assertParentAssignmentValid([ROOT, CHILD, GRANDCHILD], 'grandchild', null));
});

test('a stored cycle is rejected', () => {
  const nodes = [
    { id: 'a', parentId: 'b' },
    { id: 'b', parentId: 'a' },
  ];
  assert.throws(
    () => assertParentAssignmentValid(nodes, 'a', 'b'),
    (error: unknown) => error instanceof ConflictError,
  );
});

test('slugify builds a lowercase hyphenated slug', () => {
  assert.equal(slugify('Living Room'), 'living-room');
  assert.equal(slugify('  Café & Lounge  '), 'cafe-lounge');
  assert.equal(slugify('Sofas---and   Chairs'), 'sofas-and-chairs');
  assert.equal(slugify('!!!'), '');
});
