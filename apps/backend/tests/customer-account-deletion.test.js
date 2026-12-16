import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { deleteAccountSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { Order } from '../src/modules/admin/models/order.model.js';

describe('PR #35: Customer Account Deletion Workflow', () => {
  test('requires exact DELETE confirmation and password', () => {
    assert.throws(
      () => deleteAccountSchema.parse({ password: 'secret', confirmation: 'delete' }),
      ZodError
    );
    const ok = deleteAccountSchema.parse({
      password: 'secret',
      confirmation: 'DELETE',
      reason: 'Moving elsewhere',
    });
    assert.equal(ok.confirmation, 'DELETE');
    assert.equal(ok.reason, 'Moving elsewhere');
  });

  test('blocks account deletion when active orders exist', async () => {
    const origFindById = User.findById;
    const origCount = Order.countDocuments;
    User.findById = () => ({
      select: async () => ({
        _id: 'cust1',
        isActive: true,
        comparePassword: async () => true,
      }),
    });
    Order.countDocuments = async () => 2;

    try {
      await assert.rejects(
        () => customerService.deleteAccount('cust1', { password: 'pass', confirmation: 'DELETE' }),
        (err) => err.statusCode === 400 && /active orders/.test(err.message)
      );
    } finally {
      User.findById = origFindById;
      Order.countDocuments = origCount;
    }
  });

  test('soft-deletes account and clears cart, wishlist, and addresses', async () => {
    const origFindById = User.findById;
    const origCount = Order.countDocuments;
    const mockUser = {
      _id: 'cust1',
      isActive: true,
      cart: [{ productId: 'p1', quantity: 2 }],
      wishlist: [{ productId: 'p2' }],
      addresses: [{ label: 'Home' }],
      comparePassword: async () => true,
      save: async () => {},
    };
    User.findById = () => ({ select: async () => mockUser });
    Order.countDocuments = async () => 0;

    try {
      const res = await customerService.deleteAccount('cust1', {
        password: 'pass',
        confirmation: 'DELETE',
        reason: 'No longer needed',
      });
      assert.equal(res.deleted, true);
      assert.equal(mockUser.isActive, false);
      assert.ok(mockUser.deletedAt instanceof Date);
      assert.equal(mockUser.cart.length, 0);
      assert.equal(mockUser.wishlist.length, 0);
      assert.equal(mockUser.addresses.length, 0);
    } finally {
      User.findById = origFindById;
      Order.countDocuments = origCount;
    }
  });
});
