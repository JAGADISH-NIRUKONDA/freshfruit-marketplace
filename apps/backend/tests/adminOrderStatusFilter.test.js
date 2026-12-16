import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ORDER_STATUSES = [
  'pending_payment',
  'paid',
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'refunded',
];

function buildOrderStatusQuery(status) {
  if (!status || status === 'all') return {};
  if (!ORDER_STATUSES.includes(status)) {
    const err = new Error(`Invalid order status: ${status}`);
    err.statusCode = 400;
    throw err;
  }
  return { status };
}

describe('Admin Order Status Filter', () => {
  it('supports valid order statuses', () => {
    for (const status of ORDER_STATUSES) {
      assert.deepEqual(buildOrderStatusQuery(status), { status });
    }
  });

  it('returns empty query for "all" or omitted status', () => {
    assert.deepEqual(buildOrderStatusQuery('all'), {});
    assert.deepEqual(buildOrderStatusQuery(undefined), {});
  });

  it('rejects unsupported status values with 400', () => {
    assert.throws(
      () => buildOrderStatusQuery('unknown_status'),
      (err) => err.statusCode === 400
    );
  });
});
