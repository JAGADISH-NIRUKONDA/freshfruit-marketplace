import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #34: Default Delivery-Address Selection', () => {
  test('setDefaultAddress throws 404 when addressId does not exist', async () => {
    const origFindById = User.findById;
    User.findById = async () => ({
      _id: 'cust1',
      addresses: [{ _id: 'addr1', label: 'Home', isDefault: true }],
      save: async () => {},
    });

    try {
      await assert.rejects(
        () => customerService.setDefaultAddress('cust1', 'nonexistent'),
        (err) => err.statusCode === 404 && /Address not found/.test(err.message)
      );
    } finally {
      User.findById = origFindById;
    }
  });

  test('setDefaultAddress promotes target address and unsets others', async () => {
    const origFindById = User.findById;
    const mockUser = {
      _id: 'cust1',
      addresses: [
        { _id: 'addr1', label: 'Home', isDefault: true },
        { _id: 'addr2', label: 'Work', isDefault: false },
      ],
      save: async () => {},
    };
    User.findById = async () => mockUser;

    try {
      const updated = await customerService.setDefaultAddress('cust1', 'addr2');
      assert.equal(updated[0].isDefault, false);
      assert.equal(updated[1].isDefault, true);
    } finally {
      User.findById = origFindById;
    }
  });

  test('getDefaultAddress returns default or first fallback', async () => {
    const origFindById = User.findById;
    User.findById = () => ({
      select: () => ({
        lean: async () => ({
          addresses: [
            { _id: 'addr1', label: 'Home', isDefault: false },
            { _id: 'addr2', label: 'Work', isDefault: true },
          ],
        }),
      }),
    });

    try {
      const def = await customerService.getDefaultAddress('cust1');
      assert.equal(def._id, 'addr2');
    } finally {
      User.findById = origFindById;
    }
  });
});
