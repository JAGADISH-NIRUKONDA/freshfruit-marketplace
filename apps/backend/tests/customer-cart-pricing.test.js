import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCartTotals } from '../src/modules/customer/cartPricing.js';

describe('PR #50: Cart Price Recalculation and Validation', () => {
  test('recalculates authoritative subtotal, savings, delivery fee, and grand total', () => {
    const res = calculateCartTotals({
      items: [
        { productId: 'p1', name: 'Apples', price: 200, discountPrice: 160, quantity: 2 },
        { productId: 'p2', name: 'Spinach', price: 80, discountPrice: 80, quantity: 1 },
      ],
      expectedPrices: { p1: 150, p2: 80 },
    });

    assert.equal(res.subtotal, 400);
    assert.equal(res.estimatedSavings, 80);
    assert.equal(res.deliveryCharge, 40);
    assert.equal(res.total, 440);
    assert.equal(res.hasPriceChanges, true);
    assert.equal(res.priceChanges[0].previousPrice, 150);
    assert.equal(res.priceChanges[0].currentPrice, 160);
  });

  test('applies percentage coupon with maxDiscount and enforces minOrderAmount', () => {
    const valid = calculateCartTotals({
      items: [{ productId: 'p1', price: 600, discountPrice: 600, quantity: 1 }],
      coupon: { code: 'FRESH20', type: 'percentage', value: 20, maxDiscount: 100, minOrderAmount: 300, isActive: true },
    });
    assert.equal(valid.discount, 100);
    assert.equal(valid.deliveryCharge, 0);
    assert.equal(valid.total, 500);

    const tooLow = calculateCartTotals({
      items: [{ productId: 'p1', price: 200, discountPrice: 200, quantity: 1 }],
      coupon: { code: 'FRESH20', type: 'percentage', value: 20, minOrderAmount: 300, isActive: true },
    });
    assert.equal(tooLow.discount, 0);
    assert.ok(/Minimum order/.test(tooLow.couponError));
  });
});
