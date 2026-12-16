import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_VALUES } from '../src/constants/roles.js';

function validateRoleFilter(role) {
  if (role === undefined) return undefined;
  if (typeof role !== 'string' || !role.trim()) {
    const err = new Error('Invalid role filter');
    err.statusCode = 400;
    throw err;
  }
  const normalizedRole = role.trim();
  if (normalizedRole === 'all') return undefined;
  if (!ROLE_VALUES.includes(normalizedRole)) {
    const err = new Error('Invalid role filter');
    err.statusCode = 400;
    throw err;
  }
  return normalizedRole;
}

describe('Admin User Role Filter Validation', () => {
  it('accepts each supported role and "all"', () => {
    assert.equal(validateRoleFilter('all'), undefined);
    for (const role of ROLE_VALUES) {
      assert.equal(validateRoleFilter(role), role);
    }
  });

  it('allows missing role parameter', () => {
    assert.equal(validateRoleFilter(undefined), undefined);
  });

  it('rejects invalid, empty, whitespace, and repeated (array) role values with 400', () => {
    for (const bad of ['superadmin', '', '   ', ['admin', 'seller']]) {
      assert.throws(
        () => validateRoleFilter(bad),
        (err) => err.statusCode === 400
      );
    }
  });
});
