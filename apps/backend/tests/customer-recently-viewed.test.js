import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #44: Recently Viewed Products', () => {
  test('trackRecentlyViewed deduplicates, prepends latest, and caps at 12 items', async () => {
    const origFindById = User.findById;
    const ids = Array.from({ length: 13 }, () => new mongoose.Types.ObjectId());
    const mockUser = {
      _id: 'cust1',
      recentlyViewed: ids.slice(0, 12).map((id) => ({ productId: id, viewedAt: new Date(1000) })),
      save: async () => {},
    };
    User.findById = async () => mockUser;

    try {
      const targetId = ids[5].toString();
      const updated = await customerService.trackRecentlyViewed('cust1', targetId);
      assert.equal(updated.length, 12);
      assert.equal(updated[0].productId.toString(), targetId);

      const newId = ids[12].toString();
      const capped = await customerService.trackRecentlyViewed('cust1', newId);
      assert.equal(capped.length, 12);
      assert.equal(capped[0].productId.toString(), newId);
    } finally {
      User.findById = origFindById;
    }
  });

  test('clearRecentlyViewed empties user history', async () => {
    const origFindById = User.findById;
    const mockUser = {
      _id: 'cust1',
      recentlyViewed: [{ productId: new mongoose.Types.ObjectId() }],
      save: async () => {},
    };
    User.findById = async () => mockUser;

    try {
      const res = await customerService.clearRecentlyViewed('cust1');
      assert.equal(res.cleared, true);
      assert.equal(mockUser.recentlyViewed.length, 0);
    } finally {
      User.findById = origFindById;
    }
  });
});
