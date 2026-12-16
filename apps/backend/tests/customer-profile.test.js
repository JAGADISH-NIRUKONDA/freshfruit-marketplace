import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { updateProfileSchema } from '../src/modules/customer/customer.validation.js';
import { customerService } from '../src/modules/customer/customer.service.js';

describe('PR #31: Customer Profile Editing & Validation', () => {
  test('accepts valid name, phone, avatar, and bio', () => {
    const parsed = updateProfileSchema.parse({
      name: '  Aarav Sharma ',
      phone: '+91 9876543210',
      avatar: 'https://example.com/avatar.png',
      bio: 'Loves organic mangoes.',
    });

    assert.equal(parsed.name, 'Aarav Sharma');
    assert.equal(parsed.phone, '+91 9876543210');
    assert.equal(parsed.avatar, 'https://example.com/avatar.png');
    assert.equal(parsed.bio, 'Loves organic mangoes.');
  });

  test('rejects short name, invalid phone, and invalid avatar URL', () => {
    assert.throws(
      () => updateProfileSchema.parse({ name: 'A' }),
      ZodError
    );
    assert.throws(
      () => updateProfileSchema.parse({ phone: '123' }),
      ZodError
    );
    assert.throws(
      () => updateProfileSchema.parse({ avatar: 'ftp://bad-url.com/img.png' }),
      ZodError
    );
  });

  test('rejects empty update payload with ZodError', async () => {
    await assert.rejects(
      () => customerService.updateProfile('000000000000000000000001', {}),
      ZodError
    );
  });
});
