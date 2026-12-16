import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_VALUES } from '../src/constants/roles.js';

function isValidRoleFilter(role) {
  if (!role || role === 'all') return true;
  return ROLE_VALUES.includes(role);
}

describe('Admin User Role Filter', () => {
  it('accepts all supported application roles and "all"', () => {
    assert.equal(isValidRoleFilter('all'), true);
    for (const role of ROLE_VALUES) {
      assert.equal(isValidRoleFilter(role), true);
    }
  });

  it('rejects unsupported role values', () => {
    assert.equal(isValidRoleFilter('superadmin'), false);
    assert.equal(isValidRoleFilter('guest'), false);
  });
});
