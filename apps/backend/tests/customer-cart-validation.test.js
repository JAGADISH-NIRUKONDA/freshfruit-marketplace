import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { cartItemSchema, updateCartQuantitySchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #46: Cart Quantity and Item Validation', () => {
  test('validates productId ObjectId and quantity bounds (1..50)', () => {
    const validId = new mongoose.Types.ObjectId().toString();
    const ok = cartItemSchema.parse({ productId: validId, quantity: 3 });
    assert.equal(ok.quantity, 3);

    assert.throws(() => cartItemSchema.parse({ productId: 'bad', quantity: 1 }), ZodError);
    assert.throws(() => cartItemSchema.parse({ productId: validId, quantity: 0 }), ZodError);
    assert.throws(() => cartItemSchema.parse({ productId: validId, quantity: 51 }), ZodError);
    assert.throws(() => updateCartQuantitySchema.parse({ productId: validId, quantity: 1.5 }), ZodError);
  });

  test('addToCart rejects inactive product and enforces minOrderQuantity', async () => {
    const origProdFindById = Product.findById;
    const origUserFindById = User.findById;
    const pid = new mongoose.Types.ObjectId().toString();

    Product.findById = () => ({
      select: () => ({
        lean: async () => ({ _id: pid, status: 'inactive', minOrderQuantity: 1 }),
      }),
    });

    try {
      await assert.rejects(
        () => customerService.addToCart('cust1', pid, 1),
        (err) => err.statusCode === 404 && /unavailable/.test(err.message)
      );

      Product.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: pid, name: 'Bulk Mangoes', status: 'active', minOrderQuantity: 3, availableQuantity: 20 }),
        }),
      });
      User.findById = async () => ({ _id: 'cust1', cart: [], save: async () => {} });

      await assert.rejects(
        () => customerService.addToCart('cust1', pid, 2),
        (err) => err.statusCode === 400 && /Minimum order quantity/.test(err.message)
      );
    } finally {
      Product.findById = origProdFindById;
      User.findById = origUserFindById;
    }
  });
});
