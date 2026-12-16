import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreRelatedProduct, rankRelatedProducts } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #43: Related Products and Recommendations', () => {
  test('scores shared category, tags, organic flag, and similar price higher', () => {
    const target = { _id: 'p0', categoryId: 'c1', tags: ['sweet', 'seasonal'], isOrganic: true, price: 200 };
    const closeMatch = { _id: 'p1', categoryId: 'c1', tags: ['sweet'], isOrganic: true, price: 210, rating: 4.8 };
    const farMatch = { _id: 'p2', categoryId: 'c2', tags: ['leafy'], isOrganic: false, price: 60, rating: 4.9 };

    assert.ok(scoreRelatedProduct(target, closeMatch) > scoreRelatedProduct(target, farMatch));
  });

  test('rankRelatedProducts excludes target product and respects limit', () => {
    const target = { _id: 'p0', categoryId: 'c1', tags: ['citrus'], isOrganic: true, price: 150 };
    const candidates = [
      { _id: 'p0', categoryId: 'c1', tags: ['citrus'], isOrganic: true, price: 150 },
      { _id: 'p1', categoryId: 'c2', tags: [], isOrganic: false, price: 400, rating: 4.5 },
      { _id: 'p2', categoryId: 'c1', tags: ['citrus'], isOrganic: true, price: 140, rating: 4.9 },
      { _id: 'p3', categoryId: 'c1', tags: [], isOrganic: true, price: 160, rating: 4.7 },
    ];
    const ranked = rankRelatedProducts(target, candidates, 2);
    assert.equal(ranked.length, 2);
    assert.equal(ranked[0]._id, 'p2');
    assert.ok(ranked.every((p) => p._id !== 'p0'));
  });
});
