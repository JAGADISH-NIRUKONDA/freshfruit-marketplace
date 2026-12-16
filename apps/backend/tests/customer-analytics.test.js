import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomerAnalytics } from '../src/modules/customer/customerAnalytics.js';

describe('PR #59: Customer Dashboard Analytics and Summaries', () => {
  test('computes spend, AOV, fulfillment rate, monthly breakdown, and top purchased items', () => {
    const analytics = buildCustomerAnalytics([
      {
        status: 'delivered',
        totalAmount: 400,
        createdAt: '2026-10-10T10:00:00.000Z',
        items: [{ productName: 'Shimla Apples', quantity: 2, subtotal: 320 }, { productName: 'Spinach', quantity: 1, subtotal: 80 }],
      },
      {
        status: 'delivered',
        totalAmount: 600,
        createdAt: '2026-11-12T10:00:00.000Z',
        items: [{ productName: 'Shimla Apples', quantity: 3, subtotal: 480 }],
      },
      {
        status: 'cancelled',
        totalAmount: 300,
        createdAt: '2026-11-15T10:00:00.000Z',
        items: [{ productName: 'Mangoes', quantity: 1, subtotal: 300 }],
      },
    ]);

    assert.equal(analytics.totalSpent, 1000);
    assert.equal(analytics.averageOrderValue, 500);
    assert.equal(analytics.completedOrders, 2);
    assert.equal(analytics.cancelledOrders, 1);
    assert.equal(analytics.fulfillmentRate, 67);
    assert.equal(analytics.monthlySpend.length, 2);
    assert.equal(analytics.topPurchasedItems[0].name, 'Shimla Apples');
    assert.equal(analytics.topPurchasedItems[0].quantity, 5);
  });

  test('handles empty order list safely', () => {
    const empty = buildCustomerAnalytics([]);
    assert.equal(empty.totalSpent, 0);
    assert.equal(empty.averageOrderValue, 0);
    assert.equal(empty.fulfillmentRate, 100);
    assert.deepEqual(empty.monthlySpend, []);
    assert.deepEqual(empty.topPurchasedItems, []);
  });
});
