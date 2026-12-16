import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Customer authorization middleware (authorize(ROLES.CUSTOMER))', () => {
  const requireCustomer = authorize(ROLES.CUSTOMER);

  it('returns 403 AppError when req.user is missing (unauthenticated)', () => {
    let forwardedError = null;
    requireCustomer({}, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('returns 403 AppError for authenticated non-customer user', () => {
    let forwardedError = null;
    requireCustomer({ user: { role: ROLES.SELLER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('calls next() with no error for authenticated customer user', () => {
    let forwardedError = 'not-called';
    requireCustomer({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
  });
});
