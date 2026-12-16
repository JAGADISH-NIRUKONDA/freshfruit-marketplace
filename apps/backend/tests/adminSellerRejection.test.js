import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ALLOWED_PENDING_STATES = ['pending', 'under_review'];

function applyRejectionTransition(profile, rejectionReason, adminUser) {
  if (adminUser?.role !== 'admin') {
    const err = new Error('Administrator access required');
    err.statusCode = 403;
    throw err;
  }
  if (typeof rejectionReason !== 'string' || !rejectionReason.trim()) {
    const err = new Error('Rejection reason is required');
    err.statusCode = 400;
    throw err;
  }
  if (!ALLOWED_PENDING_STATES.includes(profile.verificationStatus)) {
    const err = new Error(`Cannot reject seller from status: ${profile.verificationStatus}`);
    err.statusCode = 400;
    throw err;
  }
  profile.verificationStatus = 'rejected';
  profile.rejectionReason = rejectionReason.trim();
  return profile;
}

describe('Admin Seller Rejection Action', () => {
  it('rejects a pending seller and stores trimmed rejectionReason', () => {
    const profile = { verificationStatus: 'pending', rejectionReason: '' };
    const updated = applyRejectionTransition(profile, '  Incomplete KYC documents  ', { role: 'admin' });

    assert.equal(updated.verificationStatus, 'rejected');
    assert.equal(updated.rejectionReason, 'Incomplete KYC documents');
  });

  it('requires a non-empty rejectionReason (400)', () => {
    const profile = { verificationStatus: 'pending', rejectionReason: '' };
    assert.throws(
      () => applyRejectionTransition(profile, '   ', { role: 'admin' }),
      (err) => err.statusCode === 400
    );
  });

  it('rejects non-admin user with 403', () => {
    const profile = { verificationStatus: 'pending' };
    assert.throws(
      () => applyRejectionTransition(profile, 'Invalid docs', { role: 'customer' }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects invalid status transition from approved', () => {
    const profile = { verificationStatus: 'approved' };
    assert.throws(
      () => applyRejectionTransition(profile, 'Invalid docs', { role: 'admin' }),
      (err) => err.statusCode === 400
    );
  });
});
