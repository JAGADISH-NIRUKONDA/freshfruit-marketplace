import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { returnRequestSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { Order } from '../src/modules/admin/models/order.model.js';

describe('PR #57: Return and Refund Request Interface', () => {
  test('validates return reason and resolution enum', () => {
    assert.throws(() => returnRequestSchema.parse({ reason: 'ok', resolution: 'refund' }), ZodError);
    assert.throws(() => returnRequestSchema.parse({ reason: 'Damaged produce', resolution: 'cash' }), ZodError);

    const parsed = returnRequestSchema.parse({
      reason: 'Damaged or bruised produce',
      resolution: 'replacement',
      note: '2 apples bruised',
    });
    assert.equal(parsed.resolution, 'replacement');
  });

  test('blocks return request on non-delivered or duplicate orders', async () => {
    const origFindOne = Order.findOne;
    const oid = new mongoose.Types.ObjectId().toString();

    Order.findOne = async () => ({ _id: oid, status: 'pending', returnRequest: { status: 'none' } });
    try {
      await assert.rejects(
        () => customerService.requestReturnRefund('cust1', oid, { reason: 'Damaged produce' }),
        (err) => err.statusCode === 400 && /delivered orders/.test(err.message)
      );

      Order.findOne = async () => ({ _id: oid, status: 'delivered', returnRequest: { status: 'requested' } });
      await assert.rejects(
        () => customerService.requestReturnRefund('cust1', oid, { reason: 'Damaged produce' }),
        (err) => err.statusCode === 400 && /already exists/.test(err.message)
      );
    } finally {
      Order.findOne = origFindOne;
    }
  });

  test('records returnRequest and updates delivered order status to returned', async () => {
    const origFindOne = Order.findOne;
    const oid = new mongoose.Types.ObjectId().toString();
    const mockOrder = {
      _id: oid,
      status: 'delivered',
      totalAmount: 420,
      returnRequest: { status: 'none' },
      events: [],
      save: async () => {},
    };
    Order.findOne = async () => mockOrder;

    try {
      const updated = await customerService.requestReturnRefund('cust1', oid, {
        reason: 'Spoiled upon delivery',
        resolution: 'refund',
      });
      assert.equal(updated.status, 'returned');
      assert.equal(updated.returnRequest.status, 'requested');
      assert.equal(updated.returnRequest.refundAmount, 420);
      assert.equal(updated.events.at(-1).status, 'returned');
    } finally {
      Order.findOne = origFindOne;
    }
  });
});
