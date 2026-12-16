import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createOrderNotification } from '../src/modules/customer/orderNotifications.js';
import { Notification } from '../src/modules/admin/models/platform.model.js';

describe('PR #58: Customer Order Notifications', () => {
  test('emits order notification when orderUpdates preference is enabled', async () => {
    const origCreate = Notification.create;
    let captured = null;
    Notification.create = async (doc) => {
      captured = doc;
      return doc;
    };

    try {
      const res = await createOrderNotification({
        customerId: 'cust1',
        notificationPreferences: { orderUpdates: true },
        title: 'Order #FF4001 Placed',
        message: 'Confirmed for ₹420.',
        orderId: 'ord1',
      });
      assert.equal(res.type, 'order');
      assert.equal(res.targetRole, 'customer');
      assert.equal(res.recipientId, 'cust1');
      assert.ok(captured.link.includes('orderId=ord1'));
    } finally {
      Notification.create = origCreate;
    }
  });

  test('skips emitting order notification when orderUpdates is opted out', async () => {
    const origCreate = Notification.create;
    let called = false;
    Notification.create = async () => {
      called = true;
      return {};
    };

    try {
      const res = await createOrderNotification({
        customerId: 'cust1',
        notificationPreferences: { orderUpdates: false },
        title: 'Order #FF4001 Placed',
        message: 'Confirmed.',
      });
      assert.equal(res, null);
      assert.equal(called, false);
    } finally {
      Notification.create = origCreate;
    }
  });
});
