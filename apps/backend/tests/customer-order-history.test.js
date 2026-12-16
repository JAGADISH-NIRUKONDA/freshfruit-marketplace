import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderHistoryQuery } from '../src/modules/customer/orderHistory.js';

describe('PR #54: Customer Order-History Interface', () => {
  test('escapes regex search, maps active status group, and applies date window', () => {
    const q = buildOrderHistoryQuery('cust1', {
      status: 'active',
      search: 'FF+101(a)',
      period: '30d',
      sort: 'amount_desc',
      page: '2',
      limit: '15',
    });

    assert.ok(Array.isArray(q.filter.status.$in));
    assert.ok(q.filter.status.$in.includes('in_transit'));
    assert.ok(q.filter.$or[0].orderNumber instanceof RegExp);
    assert.ok(q.filter.createdAt.$gte instanceof Date);
    assert.deepEqual(q.sortOption, { totalAmount: -1, createdAt: -1 });
    assert.equal(q.page, 2);
    assert.equal(q.limit, 15);
    assert.equal(q.skip, 15);
  });

  test('clamps page and limit to safe bounds', () => {
    const q = buildOrderHistoryQuery('cust1', { page: '-3', limit: '999' });
    assert.equal(q.page, 1);
    assert.equal(q.limit, 50);
    assert.equal(q.skip, 0);
  });
});
