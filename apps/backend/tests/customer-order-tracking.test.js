import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderTracking } from '../src/modules/customer/orderTracking.js';

describe('PR #55: Detailed Order Tracking Interface', () => {
  test('builds live progress percentage, stage flags, and courier details for in_transit order', () => {
    const t = buildOrderTracking({
      _id: 'ord1',
      orderNumber: 'FF4091',
      status: 'in_transit',
      createdAt: '2026-12-16T05:00:00.000Z',
      deliveryPartnerId: { name: 'Ramesh Kumar', phone: '+91 9000011111' },
      deliveryAddress: { recipientName: 'Aarav', street: '42 Green St', city: 'Pune', pincode: '411001' },
      events: [
        { status: 'pending', timestamp: '2026-12-16T05:00:00.000Z', note: 'Order placed' },
        { status: 'in_transit', timestamp: '2026-12-16T08:00:00.000Z', note: 'Rider nearby' },
      ],
    });

    assert.equal(t.progressPercent, 80);
    assert.equal(t.isCancelled, false);
    assert.equal(t.steps[3].done, true);
    assert.equal(t.steps[3].current, true);
    assert.equal(t.steps[4].done, false);
    assert.equal(t.courier.name, 'Ramesh Kumar');
  });

  test('marks cancelled orders with 0% progress and isCancelled=true', () => {
    const t = buildOrderTracking({ _id: 'ord2', orderNumber: 'FF9999', status: 'cancelled' });
    assert.equal(t.isCancelled, true);
    assert.equal(t.progressPercent, 0);
    assert.ok(t.steps.every((s) => s.done === false));
  });
});
