import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  availableQuantity,
  deriveAvailability,
  deriveProductAvailability,
  effectivePriceCents,
  isLowStock,
  optionSignature,
  priceRangesOverlap,
} from './catalogue.js';

test('effectivePriceCents uses the sale price only when it is set', () => {
  assert.equal(effectivePriceCents(100000, 80000), 80000);
  assert.equal(effectivePriceCents(100000, null), 100000);
  assert.equal(effectivePriceCents(100000), 100000);
  assert.equal(effectivePriceCents(50000), 50000);
});

test('optionSignature sorts pairs and joins them with a pipe', () => {
  const signature = optionSignature([
    { attributeId: 'color', attributeValueId: 'walnut' },
    { attributeId: 'size', attributeValueId: 'large' },
  ]);
  assert.equal(signature, 'color=walnut|size=large');

  const reversed = optionSignature([
    { attributeId: 'size', attributeValueId: 'large' },
    { attributeId: 'color', attributeValueId: 'walnut' },
  ]);
  assert.equal(reversed, signature);
});

test('optionSignature handles one pair and an empty list', () => {
  assert.equal(
    optionSignature([{ attributeId: 'finish', attributeValueId: 'matte' }]),
    'finish=matte',
  );
  assert.equal(optionSignature([]), '');
});

test('availableQuantity is never negative', () => {
  assert.equal(availableQuantity(10, 3), 7);
  assert.equal(availableQuantity(5, 5), 0);
  assert.equal(availableQuantity(2, 5), 0);
});

test('deriveAvailability follows the planned rule order', () => {
  const base = {
    inventoryQuantity: 10,
    reservedQuantity: 2,
    lowStockThreshold: 2,
    availabilityMode: 'AUTO' as const,
  };

  assert.equal(deriveAvailability(base), 'IN_STOCK');
  assert.equal(deriveAvailability({ ...base, inventoryQuantity: 4 }), 'LOW_STOCK');
  assert.equal(deriveAvailability({ ...base, inventoryQuantity: 2, reservedQuantity: 0 }), 'LOW_STOCK');
  assert.equal(deriveAvailability({ ...base, inventoryQuantity: 2, reservedQuantity: 2 }), 'OUT_OF_STOCK');
  assert.equal(deriveAvailability({ ...base, inventoryQuantity: 0, reservedQuantity: 0 }), 'OUT_OF_STOCK');
  assert.equal(deriveAvailability({ ...base, lowStockThreshold: 0, inventoryQuantity: 10 }), 'IN_STOCK');

  // Mode overrides quantity.
  assert.equal(deriveAvailability({ ...base, availabilityMode: 'PREORDER' }), 'PREORDER');
  assert.equal(deriveAvailability({ ...base, availabilityMode: 'DISCONTINUED' }), 'DISCONTINUED');
  assert.equal(
    deriveAvailability({
      ...base,
      inventoryQuantity: 0,
      reservedQuantity: 0,
      availabilityMode: 'PREORDER',
    }),
    'PREORDER',
  );
});

test('isLowStock checks the available quantity against the threshold', () => {
  const base = {
    inventoryQuantity: 10,
    reservedQuantity: 2,
    lowStockThreshold: 2,
    availabilityMode: 'AUTO' as const,
  };

  assert.equal(isLowStock(base), false);
  assert.equal(isLowStock({ ...base, inventoryQuantity: 4 }), true);
  assert.equal(isLowStock({ ...base, inventoryQuantity: 1, reservedQuantity: 0 }), true);
});

test('deriveProductAvailability aggregates active variant availability', () => {
  assert.equal(deriveProductAvailability([]), 'OUT_OF_STOCK');
  assert.equal(deriveProductAvailability(['DISCONTINUED', 'DISCONTINUED']), 'DISCONTINUED');
  assert.equal(deriveProductAvailability(['DISCONTINUED', 'OUT_OF_STOCK']), 'OUT_OF_STOCK');
  assert.equal(deriveProductAvailability(['OUT_OF_STOCK', 'OUT_OF_STOCK']), 'OUT_OF_STOCK');
  assert.equal(deriveProductAvailability(['OUT_OF_STOCK', 'IN_STOCK']), 'IN_STOCK');
  assert.equal(deriveProductAvailability(['LOW_STOCK', 'IN_STOCK']), 'IN_STOCK');
  assert.equal(deriveProductAvailability(['PREORDER', 'LOW_STOCK']), 'LOW_STOCK');
  assert.equal(deriveProductAvailability(['PREORDER', 'OUT_OF_STOCK']), 'PREORDER');
  assert.equal(deriveProductAvailability(['IN_STOCK', 'DISCONTINUED']), 'IN_STOCK');
  assert.equal(deriveProductAvailability(['DISCONTINUED', 'PREORDER']), 'PREORDER');
});

test('priceRangesOverlap checks range overlap with inclusive bounds', () => {
  const range = { minCents: 100000, maxCents: 200000 };

  assert.equal(priceRangesOverlap(range, {}), true);
  assert.equal(priceRangesOverlap(range, { minCents: 200000 }), true);
  assert.equal(priceRangesOverlap(range, { minCents: 200001 }), false);
  assert.equal(priceRangesOverlap(range, { maxCents: 100000 }), true);
  assert.equal(priceRangesOverlap(range, { maxCents: 99999 }), false);
  assert.equal(priceRangesOverlap(range, { minCents: 150000, maxCents: 180000 }), true);
  assert.equal(priceRangesOverlap(range, { minCents: 50000, maxCents: 250000 }), true);
  assert.equal(priceRangesOverlap(range, { minCents: 150000, maxCents: null }), true);
  assert.equal(priceRangesOverlap(range, { minCents: null, maxCents: 150000 }), true);
  assert.equal(priceRangesOverlap({ minCents: 50000, maxCents: 50000 }, { minCents: 50001 }), false);
  assert.equal(priceRangesOverlap({ minCents: 50000, maxCents: 50000 }, { maxCents: 50000 }), true);
});

test('priceRangesOverlap never matches a null range', () => {
  assert.equal(priceRangesOverlap(null, { minCents: 50000 }), false);
  assert.equal(priceRangesOverlap(undefined, {}), false);
});
