import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #45: Persistent Customer Shopping Cart', () => {
  test('syncCart merges guest items with existing cart and ignores invalid IDs', async () => {
    const origFindById = User.findById;
    const origGetCart = customerService.getCart;
    const existingId = new mongoose.Types.ObjectId();
    const newId = new mongoose.Types.ObjectId();

    const mockUser = {
      _id: 'cust1',
      cart: [{ productId: existingId, quantity: 2 }],
      save: async () => {},
    };
    User.findById = async () => mockUser;
    customerService.getCart = async () => ({ items: mockUser.cart, itemCount: 5 });

    try {
      await customerService.syncCart('cust1', [
        { productId: existingId.toString(), quantity: 4 },
        { productId: newId.toString(), quantity: 1 },
        { productId: 'bad-id', quantity: 2 },
      ]);
      assert.equal(mockUser.cart.length, 2);
      assert.equal(mockUser.cart[0].quantity, 4);
      assert.equal(mockUser.cart[1].productId.toString(), newId.toString());
    } finally {
      User.findById = origFindById;
      customerService.getCart = origGetCart;
    }
  });

  test('clearCart empties user cart persistently', async () => {
    const origFindById = User.findById;
    const mockUser = {
      _id: 'cust1',
      cart: [{ productId: new mongoose.Types.ObjectId(), quantity: 2 }],
      save: async () => {},
    };
    User.findById = async () => mockUser;

    try {
      const res = await customerService.clearCart('cust1');
      assert.equal(mockUser.cart.length, 0);
      assert.equal(res.itemCount, 0);
    } finally {
      User.findById = origFindById;
    }
  });
});
