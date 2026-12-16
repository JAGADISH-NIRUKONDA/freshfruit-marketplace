import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProductSearchFilter, escapeRegex } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #37: Advanced Product Search', () => {
  test('escapes regex metacharacters safely', () => {
    assert.equal(escapeRegex('apple+(red)[1]'), 'apple\\+\\(red\\)\\[1\\]');
  });

  test('tokenizes multi-word queries across name, description, tags, origin, unit', () => {
    const filter = buildProductSearchFilter({ search: 'organic apple' });
    assert.equal(filter.status, 'active');
    assert.equal(filter.$and.length, 2);
    assert.equal(filter.$and[0].$or.length, 5);
    assert.ok(filter.$and[0].$or[0].name.test('Organic Shimla Apple'));
    assert.ok(filter.$and[1].$or[0].name.test('Organic Shimla Apple'));
  });

  test('applies organic, minRating, and grade search modifiers', () => {
    const filter = buildProductSearchFilter({
      search: 'mango',
      organic: 'true',
      minRating: '4.5',
      grade: 'A',
    });
    assert.equal(filter.isOrganic, true);
    assert.deepEqual(filter.rating, { $gte: 4.5 });
    assert.equal(filter.grade, 'A');
  });
});
