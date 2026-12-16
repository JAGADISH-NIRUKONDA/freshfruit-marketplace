import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ALLOWED_PENDING_STATES = ['pending', 'under_review'];

function applyApprovalTransition(profile, adminUser) {
  if (adminUser?.role !== 'admin') {
    const err = new Error('Administrator access required');
    err.statusCode = 403;
    throw err;
  }
  if (!ALLOWED_PENDING_STATES.includes(profile.verificationStatus)) {
    const err = new Error(`Cannot approve seller from status: ${profile.verificationStatus}`);
    err.statusCode = 400;
    throw err;
  }
  profile.verificationStatus = 'approved';
  profile.rejectionReason = '';
  return profile;
}

describe('Admin Seller Approval Action', () => {
  it('approves a pending seller and clears rejectionReason', () => {
    const profile = { verificationStatus: 'pending', rejectionReason: 'old reason' };
    const updated = applyApprovalTransition(profile, { role: 'admin' });

    assert.equal(updated.verificationStatus, 'approved');
    assert.equal(updated.rejectionReason, '');
  });

  it('rejects non-admin user with 403', () => {
    const profile = { verificationStatus: 'pending' };
    assert.throws(
      () => applyApprovalTransition(profile, { role: 'customer' }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects invalid status transition from rejected', () => {
    const profile = { verificationStatus: 'rejected' };
    assert.throws(
      () => applyApprovalTransition(profile, { role: 'admin' }),
      (err) => err.statusCode === 400
    );
  });
});
