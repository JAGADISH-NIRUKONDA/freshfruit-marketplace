import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { updatePreferencesSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';

describe('PR #32: Customer Account Preferences Management', () => {
  test('accepts valid preference updates', () => {
    const parsed = updatePreferencesSchema.parse({
      dietaryPreference: 'organic_only',
      preferredLanguage: 'hi',
      currency: 'INR',
      deliverySlotPreference: 'morning',
      ecoPackaging: true,
      substituteIfOutOfStock: true,
    });
    assert.equal(parsed.dietaryPreference, 'organic_only');
    assert.equal(parsed.deliverySlotPreference, 'morning');
    assert.equal(parsed.substituteIfOutOfStock, true);
  });

  test('rejects invalid enum values and empty payload', async () => {
    assert.throws(() => updatePreferencesSchema.parse({ currency: 'EUR' }), ZodError);
    assert.throws(() => updatePreferencesSchema.parse({ dietaryPreference: 'keto' }), ZodError);
    await assert.rejects(
      () => customerService.updatePreferences('000000000000000000000001', {}),
      ZodError
    );
  });
});
