import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Admin authorization middleware (authorize(ROLES.ADMIN))', () => {
  const requireAdmin = authorize(ROLES.ADMIN);

  it('returns 403 AppError when req.user is missing (unauthenticated)', () => {
    let forwardedError = null;
    requireAdmin({}, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('returns 403 AppError for authenticated non-admin user', () => {
    let forwardedError = null;
    requireAdmin({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('calls next() with no error for authenticated admin user', () => {
    let forwardedError = 'not-called';
    requireAdmin({ user: { role: ROLES.ADMIN } }, {}, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
  });
});
