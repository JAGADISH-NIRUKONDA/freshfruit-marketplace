import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Seller authorization middleware (authorize(ROLES.SELLER))', () => {
  const requireSeller = authorize(ROLES.SELLER);

  it('returns 403 AppError when req.user is missing (unauthenticated)', () => {
    let forwardedError = null;
    requireSeller({}, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('returns 403 AppError for authenticated non-seller user', () => {
    let forwardedError = null;
    requireSeller({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('calls next() with no error for authenticated seller user', () => {
    let forwardedError = 'not-called';
    requireSeller({ user: { role: ROLES.SELLER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
  });
});
