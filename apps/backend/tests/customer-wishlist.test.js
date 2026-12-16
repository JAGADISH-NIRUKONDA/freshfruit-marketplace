import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';

describe('PR #48: Wishlist Persistence and Management', () => {
  test('toggleWishlist adds and removes valid products and rejects invalid IDs', async () => {
    const origUserFindById = User.findById;
    const origExists = Product.exists;
    const pid = new mongoose.Types.ObjectId().toString();
    const mockUser = { _id: 'cust1', wishlist: [], save: async () => {} };

    User.findById = async () => mockUser;
    Product.exists = async () => ({ _id: pid });

    try {
      await assert.rejects(
        () => customerService.toggleWishlist('cust1', 'invalid-id'),
        (err) => err.statusCode === 400
      );

      const added = await customerService.toggleWishlist('cust1', pid);
      assert.equal(added.isWishlisted, true);
      assert.equal(added.count, 1);

      const removed = await customerService.toggleWishlist('cust1', pid);
      assert.equal(removed.isWishlisted, false);
      assert.equal(removed.count, 0);
    } finally {
      User.findById = origUserFindById;
      Product.exists = origExists;
    }
  });

  test('syncWishlist deduplicates and clearWishlist empties wishlist', async () => {
    const origUserFindById = User.findById;
    const origGetWishlist = customerService.getWishlist;
    const id1 = new mongoose.Types.ObjectId().toString();
    const id2 = new mongoose.Types.ObjectId().toString();
    const mockUser = { _id: 'cust1', wishlist: [{ productId: id1 }], save: async () => {} };

    User.findById = async () => mockUser;
    customerService.getWishlist = async () => ({ items: mockUser.wishlist, count: mockUser.wishlist.length });

    try {
      const synced = await customerService.syncWishlist('cust1', [id1, id2, 'bad']);
      assert.equal(synced.count, 2);

      const cleared = await customerService.clearWishlist('cust1');
      assert.equal(cleared.count, 0);
      assert.equal(mockUser.wishlist.length, 0);
    } finally {
      User.findById = origUserFindById;
      customerService.getWishlist = origGetWishlist;
    }
  });
});
