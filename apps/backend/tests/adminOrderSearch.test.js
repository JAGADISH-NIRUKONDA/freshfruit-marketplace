import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function buildOrderSearchQuery({ search, status }) {
  const query = {};
  if (status && status !== 'all') {
    query.status = status;
  }
  if (typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { orderNumber: { $regex: escaped, $options: 'i' } },
      { 'shippingAddress.fullName': { $regex: escaped, $options: 'i' } },
    ];
  }
  return query;
}

describe('Admin Order Search', () => {
  it('builds case-insensitive regex query for valid search input', () => {
    const query = buildOrderSearchQuery({ search: '  ORD-101  ' });
    assert.deepEqual(query, {
      $or: [
        { orderNumber: { $regex: 'ORD-101', $options: 'i' } },
        { 'shippingAddress.fullName': { $regex: 'ORD-101', $options: 'i' } },
      ],
    });
  });

  it('escapes regex metacharacters safely', () => {
    const query = buildOrderSearchQuery({ search: 'ord.(1)*' });
    assert.equal(query.$or[0].orderNumber.$regex, 'ord\\.\\(1\\)\\*');
  });

  it('ignores empty or non-string search input and preserves status filter', () => {
    assert.deepEqual(buildOrderSearchQuery({ search: '   ', status: 'paid' }), {
      status: 'paid',
    });
    assert.deepEqual(buildOrderSearchQuery({ search: null, status: 'pending' }), {
      status: 'pending',
    });
  });
});
