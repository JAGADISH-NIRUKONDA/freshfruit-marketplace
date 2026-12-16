import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProductSearchFilter } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #39: Product Filtering by Price & Availability', () => {
  test('filters by minPrice and maxPrice and swaps inverted bounds', () => {
    const normal = buildProductSearchFilter({ minPrice: '100', maxPrice: '350' });
    assert.deepEqual(normal.price, { $gte: 100, $lte: 350 });

    const swapped = buildProductSearchFilter({ minPrice: '500', maxPrice: '150' });
    assert.deepEqual(swapped.price, { $gte: 150, $lte: 500 });
  });

  test('filters by availability modes and inStock alias', () => {
    assert.deepEqual(buildProductSearchFilter({ availability: 'in_stock' }).availableQuantity, { $gt: 0 });
    assert.deepEqual(buildProductSearchFilter({ availability: 'low_stock' }).availableQuantity, { $gt: 0, $lte: 10 });
    assert.deepEqual(buildProductSearchFilter({ availability: 'out_of_stock' }).availableQuantity, { $lte: 0 });
    assert.deepEqual(buildProductSearchFilter({ inStock: 'true' }).availableQuantity, { $gt: 0 });
  });
});
