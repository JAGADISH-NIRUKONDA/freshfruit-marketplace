import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { customerService } from '../src/modules/customer/customer.service.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #47: Stock Availability Validation in Cart', () => {
  test('rejects out-of-stock or over-stock cart additions considering reservedQuantity', async () => {
    const origProdFindById = Product.findById;
    const origUserFindById = User.findById;
    const pid = new mongoose.Types.ObjectId().toString();

    Product.findById = () => ({
      select: () => ({
        lean: async () => ({
          _id: pid,
          name: 'Shimla Apples',
          status: 'active',
          availableQuantity: 5,
          reservedQuantity: 5,
          unit: 'kg',
        }),
      }),
    });

    try {
      await assert.rejects(
        () => customerService.addToCart('cust1', pid, 1),
        (err) => err.statusCode === 400 && /out of stock/.test(err.message)
      );

      Product.findById = () => ({
        select: () => ({
          lean: async () => ({
            _id: pid,
            name: 'Shimla Apples',
            status: 'active',
            availableQuantity: 5,
            reservedQuantity: 2,
            unit: 'kg',
          }),
        }),
      });
      User.findById = async () => ({ _id: 'cust1', cart: [], save: async () => {} });

      await assert.rejects(
        () => customerService.addToCart('cust1', pid, 4),
        (err) => err.statusCode === 400 && /Only 3 kg available/.test(err.message)
      );
    } finally {
      Product.findById = origProdFindById;
      User.findById = origUserFindById;
    }
  });

  test('validateCartStock detects insufficient stock and out-of-stock items', async () => {
    const origGetCart = customerService.getCart;
    customerService.getCart = async () => ({
      items: [
        { productId: 'p1', name: 'Mangoes', quantity: 5, inStock: 2, isOutOfStock: false, exceedsStock: true, stockMessage: 'Only 2 left in stock' },
        { productId: 'p2', name: 'Berries', quantity: 1, inStock: 0, isOutOfStock: true, exceedsStock: false, stockMessage: 'Out of stock' },
      ],
    });

    try {
      const result = await customerService.validateCartStock('cust1');
      assert.equal(result.valid, false);
      assert.equal(result.issues.length, 2);
      assert.equal(result.issues[0].reason, 'insufficient_stock');
      assert.equal(result.issues[1].reason, 'out_of_stock');
    } finally {
      customerService.getCart = origGetCart;
    }
  });
});
