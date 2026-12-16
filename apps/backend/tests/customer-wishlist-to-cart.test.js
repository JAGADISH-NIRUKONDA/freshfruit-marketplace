import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';

describe('PR #49: Move Wishlist Items into Cart', () => {
  test('moveWishlistItemToCart rejects out-of-stock without removing from wishlist', async () => {
    const origProdFindById = Product.findById;
    const pid = new mongoose.Types.ObjectId().toString();
    Product.findById = () => ({
      select: () => ({
        lean: async () => ({
          _id: pid,
          name: 'Orchard Cherries',
          status: 'active',
          availableQuantity: 0,
        }),
      }),
    });

    try {
      await assert.rejects(
        () => customerService.moveWishlistItemToCart('cust1', pid, 1),
        (err) => err.statusCode === 400 && /out of stock/.test(err.message)
      );
    } finally {
      Product.findById = origProdFindById;
    }
  });

  test('moveWishlistItemToCart moves valid item from wishlist to cart', async () => {
    const origProdFindById = Product.findById;
    const origUserFindById = User.findById;
    const origGetCart = customerService.getCart;
    const origGetWishlist = customerService.getWishlist;
    const pid = new mongoose.Types.ObjectId();

    const mockUser = {
      _id: 'cust1',
      wishlist: [{ productId: pid }],
      cart: [],
      save: async () => {},
    };
    Product.findById = () => ({
      select: () => ({
        lean: async () => ({
          _id: pid,
          name: 'Fresh Strawberries',
          status: 'active',
          availableQuantity: 10,
          reservedQuantity: 0,
          minOrderQuantity: 1,
        }),
      }),
    });
    User.findById = async () => mockUser;
    customerService.getCart = async () => ({ items: mockUser.cart });
    customerService.getWishlist = async () => ({ items: mockUser.wishlist, count: mockUser.wishlist.length });

    try {
      const res = await customerService.moveWishlistItemToCart('cust1', pid.toString(), 2);
      assert.equal(mockUser.cart.length, 1);
      assert.equal(mockUser.cart[0].quantity, 2);
      assert.equal(mockUser.wishlist.length, 0);
      assert.equal(res.movedProductId, pid.toString());
    } finally {
      Product.findById = origProdFindById;
      User.findById = origUserFindById;
      customerService.getCart = origGetCart;
      customerService.getWishlist = origGetWishlist;
    }
  });

  test('moveAllWishlistToCart moves in-stock items and leaves out-of-stock items', async () => {
    const origProdFind = Product.find;
    const origUserFindById = User.findById;
    const origGetCart = customerService.getCart;
    const origGetWishlist = customerService.getWishlist;
    const inStockId = new mongoose.Types.ObjectId();
    const outStockId = new mongoose.Types.ObjectId();

    const mockUser = {
      _id: 'cust1',
      wishlist: [{ productId: inStockId }, { productId: outStockId }],
      cart: [],
      save: async () => {},
    };

    User.findById = async () => mockUser;
    Product.find = () => ({
      select: () => ({
        lean: async () => [
          { _id: inStockId, name: 'Apples', status: 'active', availableQuantity: 8, reservedQuantity: 0 },
          { _id: outStockId, name: 'Figs', status: 'active', availableQuantity: 0, reservedQuantity: 0 },
        ],
      }),
    });
    customerService.getCart = async () => ({ items: mockUser.cart });
    customerService.getWishlist = async () => ({ items: mockUser.wishlist, count: mockUser.wishlist.length });

    try {
      const res = await customerService.moveAllWishlistToCart('cust1');
      assert.equal(res.movedCount, 1);
      assert.equal(res.skipped.length, 1);
      assert.equal(mockUser.cart.length, 1);
      assert.equal(mockUser.wishlist.length, 1);
      assert.equal(mockUser.wishlist[0].productId.toString(), outStockId.toString());
    } finally {
      Product.find = origProdFind;
      User.findById = origUserFindById;
      customerService.getCart = origGetCart;
      customerService.getWishlist = origGetWishlist;
    }
  });
});
