import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Admin User Search authorization', () => {
  const requireAdmin = authorize(ROLES.ADMIN);

  it('rejects non-admin users with 403', () => {
    let forwardedError = null;
    requireAdmin({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });
    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('allows admin users', () => {
    let forwardedError = 'not-called';
    requireAdmin({ user: { role: ROLES.ADMIN } }, {}, (err) => {
      forwardedError = err;
    });
    assert.equal(forwardedError, undefined);
  });
});
