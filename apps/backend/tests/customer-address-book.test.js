import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { addressSchema, updateAddressSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';

describe('PR #33: Customer Address-Book Management', () => {
  test('validates and normalizes a complete address', () => {
    const parsed = addressSchema.parse({
      label: 'Home',
      recipientName: '  Priya Nair ',
      phone: '+91 9876543210',
      street: '42 Orchard Lane, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      landmark: 'Near Metro Pillar 55',
    });
    assert.equal(parsed.recipientName, 'Priya Nair');
    assert.equal(parsed.pincode, '560038');
    assert.equal(parsed.landmark, 'Near Metro Pillar 55');
  });

  test('rejects invalid phone, short street, and bad pincode', async () => {
    assert.throws(
      () =>
        addressSchema.parse({
          recipientName: 'Priya',
          phone: '123',
          street: '42 Orchard Lane',
          city: 'Bengaluru',
          state: 'KA',
          pincode: '560038',
        }),
      ZodError
    );
    assert.throws(
      () =>
        addressSchema.parse({
          recipientName: 'Priya',
          phone: '9876543210',
          street: 'abc',
          city: 'Bengaluru',
          state: 'KA',
          pincode: '56',
        }),
      ZodError
    );
    await assert.rejects(
      () => customerService.updateAddress('000000000000000000000001', '000000000000000000000002', {}),
      ZodError
    );
  });
});
