import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { checkoutDeliveryAddressSchema, checkoutOrderSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';

describe('PR #51: Checkout Workflow and Address Validation', () => {
  test('validates complete checkout address and order payload', () => {
    const pid = new mongoose.Types.ObjectId().toString();
    const parsed = checkoutOrderSchema.parse({
      items: [{ productId: pid, quantity: 2 }],
      deliveryAddress: {
        recipientName: 'Aarav Mehta',
        phone: '+91 9876543210',
        street: '101 Orchard Heights',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
      },
      paymentMethod: 'upi',
      deliverySlot: 'morning',
    });

    assert.equal(parsed.deliveryAddress.city, 'Pune');
    assert.equal(parsed.deliverySlot, 'morning');
    assert.equal(parsed.paymentMethod, 'upi');
  });

  test('rejects missing or invalid delivery address fields', async () => {
    assert.throws(
      () =>
        checkoutDeliveryAddressSchema.parse({
          recipientName: 'A',
          phone: '123',
          street: 'abc',
          city: 'P',
          state: 'M',
          pincode: '1',
        }),
      ZodError
    );

    const pid = new mongoose.Types.ObjectId().toString();
    await assert.rejects(
      () =>
        customerService.createOrder('cust1', {
          items: [{ productId: pid, quantity: 1 }],
          deliveryAddress: { recipientName: 'Aarav', phone: 'bad' },
        }),
      ZodError
    );
  });
});
