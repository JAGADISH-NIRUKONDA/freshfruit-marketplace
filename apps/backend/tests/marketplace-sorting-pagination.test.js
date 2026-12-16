import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveSortAndPagination } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #40: Product Sorting and Pagination', () => {
  test('maps sort presets and aliases including price_low/price_high', () => {
    assert.deepEqual(resolveSortAndPagination({ sort: 'price_low' }).sortOption, { price: 1, _id: 1 });
    assert.deepEqual(resolveSortAndPagination({ sort: 'price_high' }).sortOption, { price: -1, _id: 1 });
    assert.deepEqual(resolveSortAndPagination({ sort: 'popular' }).sortOption, { totalSold: -1, rating: -1, _id: 1 });
    assert.deepEqual(resolveSortAndPagination({ sort: 'name_asc' }).sortOption, { name: 1, _id: 1 });
    assert.deepEqual(resolveSortAndPagination({ sort: 'unknown' }).sortOption, { rating: -1, createdAt: -1, _id: 1 });
  });

  test('clamps page & limit and computes pagination metadata', () => {
    const p = resolveSortAndPagination({ page: '2', limit: '100' });
    assert.equal(p.page, 2);
    assert.equal(p.limit, 50);
    assert.equal(p.skip, 50);

    const meta = p.buildMeta(120);
    assert.equal(meta.totalPages, 3);
    assert.equal(meta.hasNextPage, true);
    assert.equal(meta.hasPrevPage, true);
  });
});
