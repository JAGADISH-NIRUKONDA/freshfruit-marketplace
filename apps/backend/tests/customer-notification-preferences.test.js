import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { updateNotificationPreferencesSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';
import { User } from '../src/modules/auth/user.model.js';

describe('PR #36: Customer Notification Preferences', () => {
  test('validates boolean notification preference toggles', () => {
    const parsed = updateNotificationPreferencesSchema.parse({
      orderUpdates: true,
      promotionsAndOffers: false,
      smsAlerts: true,
    });
    assert.equal(parsed.orderUpdates, true);
    assert.equal(parsed.promotionsAndOffers, false);
    assert.equal(parsed.smsAlerts, true);
  });

  test('rejects invalid types and empty payload', async () => {
    assert.throws(
      () => updateNotificationPreferencesSchema.parse({ smsAlerts: 'yes' }),
      ZodError
    );
    await assert.rejects(
      () => customerService.updateNotificationPreferences('000000000000000000000001', {}),
      ZodError
    );
  });

  test('getNotificationPreferences merges stored preferences with defaults', async () => {
    const origFindById = User.findById;
    User.findById = () => ({
      select: () => ({
        lean: async () => ({ notificationPreferences: { smsAlerts: true, promotionsAndOffers: false } }),
      }),
    });

    try {
      const prefs = await customerService.getNotificationPreferences('cust1');
      assert.equal(prefs.smsAlerts, true);
      assert.equal(prefs.promotionsAndOffers, false);
      assert.equal(prefs.orderUpdates, true);
    } finally {
      User.findById = origFindById;
    }
  });
});
