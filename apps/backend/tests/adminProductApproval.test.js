import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ELIGIBLE_APPROVAL_STATES = ['pending_approval', 'inactive'];

function applyProductApproval(product, adminUser) {
  if (adminUser?.role !== 'admin') {
    const err = new Error('Administrator access required');
    err.statusCode = 403;
    throw err;
  }
  if (!ELIGIBLE_APPROVAL_STATES.includes(product.status)) {
    const err = new Error(`Cannot approve product from status: ${product.status}`);
    err.statusCode = 400;
    throw err;
  }
  product.status = 'active';
  return product;
}

describe('Admin Product Approval Action', () => {
  it('approves a pending_approval product to active while preserving details', () => {
    const product = {
      _id: 'prod-1',
      name: 'Fresh Alphonso Mango',
      price: 250,
      status: 'pending_approval',
    };
    const updated = applyProductApproval(product, { role: 'admin' });

    assert.equal(updated.status, 'active');
    assert.equal(updated.name, 'Fresh Alphonso Mango');
    assert.equal(updated.price, 250);
  });

  it('rejects non-admin user with 403', () => {
    const product = { status: 'pending_approval' };
    assert.throws(
      () => applyProductApproval(product, { role: 'seller' }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects invalid status transition from rejected', () => {
    const product = { status: 'rejected' };
    assert.throws(
      () => applyProductApproval(product, { role: 'admin' }),
      (err) => err.statusCode === 400
    );
  });
});
