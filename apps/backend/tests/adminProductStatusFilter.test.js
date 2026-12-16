import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const PRODUCT_STATUSES = [
  'active',
  'inactive',
  'pending_approval',
  'rejected',
  'suspended',
  'archived',
];

function buildProductStatusQuery(status) {
  if (!status || status === 'all') return {};
  if (!PRODUCT_STATUSES.includes(status)) {
    const err = new Error(`Invalid product status: ${status}`);
    err.statusCode = 400;
    throw err;
  }
  return { status };
}

describe('Admin Product Status Filter', () => {
  it('supports every valid product status', () => {
    for (const status of PRODUCT_STATUSES) {
      assert.deepEqual(buildProductStatusQuery(status), { status });
    }
  });

  it('returns empty query for "all" or omitted status', () => {
    assert.deepEqual(buildProductStatusQuery('all'), {});
    assert.deepEqual(buildProductStatusQuery(undefined), {});
  });

  it('rejects unsupported status values with 400', () => {
    assert.throws(
      () => buildProductStatusQuery('deleted'),
      (err) => err.statusCode === 400
    );
  });
});
