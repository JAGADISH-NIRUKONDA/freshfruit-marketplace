import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authenticate, authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Admin API Authorization', () => {
  const requireAdmin = authorize(ROLES.ADMIN);

  it('rejects requests without credentials with 401', async () => {
    let forwardedError = null;
    await authenticate({ headers: {} }, {}, (err) => {
      forwardedError = err;
    });
    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 401);
  });

  it('rejects invalid JWT credentials with 401', async () => {
    let forwardedError = null;
    await authenticate({ headers: { authorization: 'Bearer invalid.token' } }, {}, (err) => {
      forwardedError = err;
    });
    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 401);
  });

  it('rejects all non-admin roles with 403', () => {
    const nonAdminRoles = [
      ROLES.CUSTOMER,
      ROLES.SELLER,
      ROLES.DELIVERY_PARTNER,
      ROLES.SUPPORT_AGENT,
    ];
    for (const role of nonAdminRoles) {
      let forwardedError = null;
      requireAdmin({ user: { role } }, {}, (err) => {
        forwardedError = err;
      });
      assert.ok(forwardedError);
      assert.equal(forwardedError.statusCode, 403);
    }
  });

  it('allows authorized admin role', () => {
    let forwardedError = 'not-called';
    requireAdmin({ user: { role: ROLES.ADMIN } }, {}, (err) => {
      forwardedError = err;
    });
    assert.equal(forwardedError, undefined);
  });
});
