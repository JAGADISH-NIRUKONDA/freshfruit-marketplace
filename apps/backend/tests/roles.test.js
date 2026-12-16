import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, ROLE_VALUES } from '../src/constants/roles.js';

describe('ROLES', () => {
  it('defines exact supported application roles', () => {
    assert.deepEqual(ROLES, {
      CUSTOMER: 'customer',
      SELLER: 'seller',
      ADMIN: 'admin',
      DELIVERY_PARTNER: 'delivery_partner',
      SUPPORT_AGENT: 'support_agent',
    });
  });

  it('exports ROLE_VALUES matching all supported roles', () => {
    assert.deepEqual(ROLE_VALUES, [
      'customer',
      'seller',
      'admin',
      'delivery_partner',
      'support_agent',
    ]);
  });

  it('is immutable (frozen)', () => {
    assert.equal(Object.isFrozen(ROLES), true);
    assert.equal(Object.isFrozen(ROLE_VALUES), true);
  });
});
