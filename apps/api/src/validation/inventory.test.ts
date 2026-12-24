import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stockAdjustmentSchema, stockQuantitySchema } from './inventory.js';

test('stockAdjustmentSchema accepts RESTOCK, ADJUSTMENT and CORRECTION inputs', () => {
  assert.deepEqual(stockAdjustmentSchema.parse({ delta: 5, reason: 'RESTOCK' }), {
    delta: 5,
    reason: 'RESTOCK',
  });
  assert.deepEqual(
    stockAdjustmentSchema.parse({
      delta: -3,
      reason: 'ADJUSTMENT',
      note: 'Stock count',
    }),
    { delta: -3, reason: 'ADJUSTMENT', note: 'Stock count' },
  );
  assert.deepEqual(
    stockAdjustmentSchema.parse({
      delta: 2,
      reason: 'CORRECTION',
      correctsMovementId: 'movement-1',
      note: 'Correct wrong count',
    }),
    {
      delta: 2,
      reason: 'CORRECTION',
      correctsMovementId: 'movement-1',
      note: 'Correct wrong count',
    },
  );
});

test('stockAdjustmentSchema requires correctsMovementId only for a correction', () => {
  const missing = stockAdjustmentSchema.safeParse({ delta: -3, reason: 'CORRECTION' });
  assert.equal(missing.success, false);
  if (!missing.success) {
    assert.ok(
      missing.error.issues.some(
        (issue) =>
          issue.path.join('.') === 'correctsMovementId' &&
          issue.message === 'correctsMovementId is required for a correction.',
      ),
    );
  }

  const unexpected = stockAdjustmentSchema.safeParse({
    delta: 5,
    reason: 'RESTOCK',
    correctsMovementId: 'movement-1',
  });
  assert.equal(unexpected.success, false);
  if (!unexpected.success) {
    assert.ok(
      unexpected.error.issues.some(
        (issue) =>
          issue.path.join('.') === 'correctsMovementId' &&
          issue.message === 'correctsMovementId is only allowed for a correction.',
      ),
    );
  }
});

test('stockAdjustmentSchema rejects zero delta, bad reasons, unknown keys and bucket input', () => {
  assert.equal(stockAdjustmentSchema.safeParse({ delta: 0, reason: 'RESTOCK' }).success, false);
  assert.equal(stockAdjustmentSchema.safeParse({ delta: 1.5, reason: 'RESTOCK' }).success, false);
  assert.equal(stockAdjustmentSchema.safeParse({ delta: 1, reason: 'SALE' }).success, false);
  assert.equal(
    stockAdjustmentSchema.safeParse({ delta: 1, reason: 'RESTOCK', bucket: 'ON_HAND' }).success,
    false,
  );
  assert.equal(
    stockAdjustmentSchema.safeParse({ delta: 1, reason: 'RESTOCK', reservedQuantity: 1 }).success,
    false,
  );
  assert.equal(
    stockAdjustmentSchema.safeParse({ delta: 1, reason: 'RESTOCK', note: 'x'.repeat(501) })
      .success,
    false,
  );
});

test('stockQuantitySchema accepts positive integers only', () => {
  assert.equal(stockQuantitySchema.parse(3), 3);
  for (const bad of [0, -1, 1.5, '3', null]) {
    assert.equal(stockQuantitySchema.safeParse(bad).success, false, String(bad));
  }
});
