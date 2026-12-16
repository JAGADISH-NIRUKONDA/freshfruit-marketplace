import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ALLOWED_SETTINGS_FIELDS = ['platformName', 'commissionRate', 'deliveryFee', 'maintenanceMode'];

function applySettingsUpdate(existing, body) {
  const keys = Object.keys(body || {});
  if (keys.length === 0) {
    const err = new Error('No settings fields provided');
    err.statusCode = 400;
    throw err;
  }
  const unsupported = keys.filter((k) => !ALLOWED_SETTINGS_FIELDS.includes(k));
  if (unsupported.length > 0) {
    const err = new Error(`Unsupported settings fields: ${unsupported.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }
  if (body.commissionRate !== undefined && (typeof body.commissionRate !== 'number' || body.commissionRate < 0 || body.commissionRate > 100)) {
    const err = new Error('Invalid commissionRate');
    err.statusCode = 400;
    throw err;
  }
  return { ...existing, ...body };
}

describe('Marketplace Settings Update', () => {
  it('updates allowed fields and preserves unchanged settings', () => {
    const existing = { platformName: 'FreshFruit Market', commissionRate: 10, deliveryFee: 40 };
    const updated = applySettingsUpdate(existing, { commissionRate: 12 });

    assert.deepEqual(updated, {
      platformName: 'FreshFruit Market',
      commissionRate: 12,
      deliveryFee: 40,
    });
  });

  it('rejects unsupported or protected fields with 400', () => {
    const existing = { platformName: 'FreshFruit Market' };
    assert.throws(
      () => applySettingsUpdate(existing, { JWT_SECRET: 'hacked' }),
      (err) => err.statusCode === 400
    );
  });

  it('rejects empty update request with 400', () => {
    assert.throws(
      () => applySettingsUpdate({}, {}),
      (err) => err.statusCode === 400
    );
  });
});
