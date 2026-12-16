import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/modules/auth/user.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { Order } from '../src/modules/admin/models/order.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { AuditLog } from '../src/modules/admin/models/platform.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { createSellerProduct, updateSellerProduct } from '../src/modules/seller/seller.service.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { updateSellerVerification, updateOrderStatus } from '../src/modules/admin/admin.service.js';
import {
  evaluateAccount,
  checkNewOrder,
  requirePublishing,
} from '../src/modules/seller/seller.eligibility.js';

const seller = new User()._id;
const other = new User()._id;
const approved = {
  userId: seller,
  verificationStatus: 'approved',
  onboarding: { submittedAt: new Date() },
};
const docs = ['business-registration', 'identity-proof'].map((kind) => ({
  kind,
  status: 'VERIFIED',
  sellerId: seller,
}));
const forbidden = { statusCode: 403 };

test('account approval, submission and all applicable documents are required', () => {
  assert.deepEqual(evaluateAccount(approved, docs), {
    status: 'ACTIVE',
    eligible: true,
    actions: [],
  });
  for (const [verificationStatus, expected] of [
    ['pending', 'PENDING'],
    ['under_review', 'PENDING'],
    ['rejected', 'REJECTED'],
    ['suspended', 'SUSPENDED'],
  ]) {
    const result = evaluateAccount({ ...approved, verificationStatus }, docs);
    assert.equal(result.status, expected);
    assert.equal(result.eligible, false);
  }
  assert.equal(
    evaluateAccount({ ...approved, onboarding: { status: 'DRAFT' } }, docs).eligible,
    false
  );
  assert.equal(evaluateAccount(approved, docs.slice(1)).eligible, false);
  assert.equal(
    evaluateAccount(approved, [...docs, { kind: 'food-safety-licence', status: 'PENDING' }])
      .eligible,
    false
  );
  assert.match(
    evaluateAccount(approved, [{ ...docs[0], status: 'REJECTED' }, docs[1]]).actions[0],
    /Resubmit/
  );
});

test('only administrators can change account state through verification', async (t) => {
  const profile = { save: async () => {} };
  t.mock.method(FarmerProfile, 'findById', async () => profile);
  t.mock.method(AuditLog, 'create', async () => {});
  await assert.rejects(
    updateSellerVerification(seller, 'ACTIVE', '', { role: 'seller' }),
    forbidden
  );
  const admin = { role: 'admin' };
  await updateSellerVerification(seller, 'SUSPENDED', 'Review required', admin);
  assert.equal(profile.verificationStatus, 'suspended');
  assert.equal(profile.rejectionReason, 'Review required');
  await updateSellerVerification(seller, 'ACTIVE', '', admin);
  assert.equal(profile.verificationStatus, 'approved');
  assert.equal(profile.rejectionReason, '');
});

test('publishing, checkout and acceptance check current eligibility for every seller', async (t) => {
  t.mock.method(FarmerProfile.collection, 'find', (filter, options) => {
    assert.ok(options.projection.onboarding);
    return { toArray: async () => [approved] };
  });
  t.mock.method(SellerDocument.collection, 'find', () => ({ toArray: async () => docs }));
  await requirePublishing(seller);
  await assert.rejects(createSellerProduct(other, {}), forbidden);
  t.mock.method(Product, 'findById', async () => ({ sellerId: other, status: 'active' }));
  await assert.rejects(updateSellerProduct(other, 'id', { status: 'active' }), forbidden);
  t.mock.method(User, 'findById', async () => ({}));
  await assert.rejects(
    customerService.createOrder('customer', {
      items: [{ productId: 'id', sellerId: seller, quantity: 1 }],
    }),
    forbidden
  );
  const items = [{ sellerId: seller }, { sellerId: other }];
  t.mock.method(Order, 'findById', async () => ({ status: 'pending', items }));
  await assert.rejects(updateOrderStatus('id', 'accepted'), forbidden);
  await checkNewOrder({ status: 'accepted', items });
});
