import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateDeliveryFee } from '../src/modules/customer/deliveryFee.js';

describe('PR #52: Delivery-Fee Calculation Integration', () => {
  test('calculates base fee plus extended zone and morning slot surcharges', () => {
    const q = calculateDeliveryFee({
      subtotal: 250,
      pincode: '700001',
      deliverySlot: 'morning',
      baseDeliveryFee: 45,
      freeDeliveryThreshold: 500,
    });

    assert.equal(q.baseFee, 45);
    assert.equal(q.zoneSurcharge, 15);
    assert.equal(q.slotSurcharge, 10);
    assert.equal(q.deliveryFee, 70);
    assert.equal(q.amountToFreeDelivery, 250);
    assert.equal(q.isFreeDelivery, false);
  });

  test('waives delivery fee when subtotal meets freeDeliveryThreshold', () => {
    const free = calculateDeliveryFee({
      subtotal: 550,
      pincode: '700001',
      deliverySlot: 'morning',
      baseDeliveryFee: 45,
      freeDeliveryThreshold: 500,
    });

    assert.equal(free.deliveryFee, 0);
    assert.equal(free.isFreeDelivery, true);
    assert.equal(free.amountToFreeDelivery, 0);
  });
});
