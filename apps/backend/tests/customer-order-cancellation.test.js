import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { cancelOrderSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { Order } from '../src/modules/admin/models/order.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';

describe('PR #56: Order Cancellation Request Workflow', () => {
  test('validates cancellation reason length', () => {
    assert.throws(() => cancelOrderSchema.parse({ reason: 'no' }), ZodError);
    const parsed = cancelOrderSchema.parse({ reason: 'Ordered by mistake', note: 'Wrong slot' });
    assert.equal(parsed.reason, 'Ordered by mistake');
  });

  test('blocks cancelling dispatched or already-cancelled orders', async () => {
    const origFindOne = Order.findOne;
    const oid = new mongoose.Types.ObjectId().toString();

    Order.findOne = async () => ({ _id: oid, status: 'dispatched' });
    try {
      await assert.rejects(
        () => customerService.cancelOrder('cust1', oid, { reason: 'Change of mind' }),
        (err) => err.statusCode === 400 && /dispatched or delivered/.test(err.message)
      );

      Order.findOne = async () => ({ _id: oid, status: 'cancelled' });
      await assert.rejects(
        () => customerService.cancelOrder('cust1', oid, { reason: 'Change of mind' }),
        (err) => err.statusCode === 400 && /already cancelled/.test(err.message)
      );
    } finally {
      Order.findOne = origFindOne;
    }
  });

  test('cancels pending paid order, restores product stock, and marks payment refunded', async () => {
    const origFindOne = Order.findOne;
    const origProdUpdate = Product.updateOne;
    const oid = new mongoose.Types.ObjectId().toString();
    const pid = new mongoose.Types.ObjectId().toString();
    let restocked = 0;

    const mockOrder = {
      _id: oid,
      status: 'pending',
      paymentStatus: 'paid',
      items: [{ productId: pid, quantity: 3 }],
      events: [],
      save: async () => {},
    };
    Order.findOne = async () => mockOrder;
    Product.updateOne = async (_q, update) => {
      restocked += update.$inc.availableQuantity;
    };

    try {
      const updated = await customerService.cancelOrder('cust1', oid, {
        reason: 'Need to change delivery address',
        note: 'Moving city',
      });
      assert.equal(updated.status, 'cancelled');
      assert.equal(updated.paymentStatus, 'refunded');
      assert.equal(restocked, 3);
      assert.equal(updated.events.at(-1).status, 'cancelled');
    } finally {
      Order.findOne = origFindOne;
      Product.updateOne = origProdUpdate;
    }
  });
});
