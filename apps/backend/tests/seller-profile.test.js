import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/modules/auth/user.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { updateSellerProfile } from '../src/modules/seller/seller.service.js';

test('rejects invalid fields and attempts to select another seller', async () => {
  for (const body of [
    { name: ' ' }, { email: 'invalid' }, { phone: '123' }, { farmName: 42 },
    { farmAddress: { street: '' } }, { bio: 'x'.repeat(1001) },
    { userId: 'another-seller', farmName: 'Other farm' },
  ]) {
    await assert.rejects(updateSellerProfile('seller', body), { statusCode: 400 });
  }
});

test('updates only the authenticated seller and preserves address metadata', async (t) => {
  const user = new User({ role: 'seller' });
  const profile = new FarmerProfile({ userId: user._id, farmAddress: { lat: 19 } });
  t.mock.method(User, 'findById', async (id) => {
    assert.equal(id, user._id);
    return user;
  });
  t.mock.method(FarmerProfile, 'findOne', async (filter) => {
    assert.deepEqual(filter, { userId: user._id });
    return profile;
  });
  t.mock.method(user, 'save', async () => {});
  t.mock.method(profile, 'save', async () => {});
  const result = await updateSellerProfile(user._id, {
    name: ' Mira ', email: 'Mira@example.com', phone: '+91 98111 22334',
    farmName: 'Hill Farm', bio: 'Fresh pears', farmAddress: { street: '1 Hill Road' },
  });
  assert.equal(result.user.name, 'Mira');
  assert.equal(result.user.email, 'mira@example.com');
  assert.equal(result.profile.phone, result.user.phone);
  assert.equal(result.profile.farmAddress.lat, 19);
  assert.equal(result.profile.farmAddress.street, '1 Hill Road');
  assert.equal(result.profile.farmName, 'Hill Farm');
  assert.equal(result.profile.bio, 'Fresh pears');

  user.save.mock.mockImplementation(async () => { throw Object.assign(new Error(), { code: 11000 }); });
  await assert.rejects(updateSellerProfile(user._id, { email: 'taken@example.com' }), {
    statusCode: 409,
  });
  assert.equal(profile.save.mock.callCount(), 1);
});
