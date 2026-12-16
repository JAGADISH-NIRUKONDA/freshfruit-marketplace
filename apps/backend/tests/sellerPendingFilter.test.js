import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const SELLER_VERIFICATION_STATUSES = [
  'pending',
  'under_review',
  'approved',
  'rejected',
  'suspended',
];

function buildSellerQuery({ status }) {
  const query = {};
  if (status && status !== 'all') {
    query.verificationStatus = status;
  }
  return query;
}

describe('Seller Pending-Verification Filter', () => {
  it('filters by pending verificationStatus', () => {
    assert.deepEqual(buildSellerQuery({ status: 'pending' }), {
      verificationStatus: 'pending',
    });
  });

  it('supports all valid verificationStatus values', () => {
    for (const status of SELLER_VERIFICATION_STATUSES) {
      assert.deepEqual(buildSellerQuery({ status }), {
        verificationStatus: status,
      });
    }
  });

  it('returns empty query when status is "all" or omitted', () => {
    assert.deepEqual(buildSellerQuery({ status: 'all' }), {});
    assert.deepEqual(buildSellerQuery({}), {});
  });
});
