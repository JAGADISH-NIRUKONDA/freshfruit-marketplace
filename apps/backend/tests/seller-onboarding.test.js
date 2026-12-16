import test from 'node:test';
import assert from 'node:assert/strict';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { User } from '../src/modules/auth/user.model.js';
import { getSellerProfile, saveOnboarding } from '../src/modules/seller/seller.service.js';

const details = {
  name: 'Mira',
  email: 'mira@example.com',
  phone: '9876543210',
  farmName: 'Hill Farm',
  bio: 'Fresh pears',
  street: '1 Hill Road',
  city: 'Shimla',
  state: 'Himachal Pradesh',
  pincode: '171001',
};

test('onboarding validates completed steps and rejects ownership and status overrides', async () => {
  for (const body of [
    { step: 2, details: { name: 'Mira' } },
    { step: 3, details: { ...details, bio: ' ' } },
    { step: 1, details, userId: 'other' },
    { step: 1, details, status: 'PENDING' },
    { step: 4, details },
  ]) {
    await assert.rejects(saveOnboarding('seller', body), { statusCode: 400 });
  }
  await assert.rejects(saveOnboarding('seller', { step: 1, details }, true), { statusCode: 400 });
});

test('seller can resume a partial draft and submit only once', async (t) => {
  const user = new User({ name: 'Mira', role: 'seller' });
  const profile = { userId: user._id, farmName: 'Original farm' };
  t.mock.method(User, 'findById', () => ({ lean: async () => user }));
  t.mock.method(FarmerProfile.collection, 'findOne', async (filter) => {
    assert.deepEqual(filter.userId, user._id);
    return { ...profile };
  });
  t.mock.method(FarmerProfile.collection, 'findOneAndUpdate', async (filter, update) => {
    assert.deepEqual(filter.userId, user._id);
    if (update.$set?.onboarding) {
      assert.deepEqual(filter['onboarding.submittedAt'], { $exists: false });
      if (profile.onboarding?.submittedAt) return null;
      profile.onboarding = update.$set.onboarding.toObject({ flattenMaps: true });
    }
    return { ...profile };
  });
  const draft = await saveOnboarding(user._id, { step: 1, details: { name: 'Mira' } });
  assert.equal(draft.status, 'DRAFT');
  const resumed = await getSellerProfile(user._id);
  assert.deepEqual(resumed.profile.onboarding.details, { name: 'Mira' });
  assert.equal(resumed.profile.onboarding.step, 1);
  const result = await saveOnboarding(user._id, { step: 3, details }, true);
  assert.equal(result.status, 'PENDING');
  assert.ok(result.submittedAt);
  assert.equal(profile.farmName, 'Original farm');
  await assert.rejects(saveOnboarding(user._id, { step: 1, details }), { statusCode: 409 });
});
