import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Delivery Partner authorization middleware (authorize(ROLES.DELIVERY_PARTNER))', () => {
  const requireDeliveryPartner = authorize(ROLES.DELIVERY_PARTNER);

  it('returns 403 AppError when req.user is missing (unauthenticated)', () => {
    let forwardedError = null;
    requireDeliveryPartner({}, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('returns 403 AppError for authenticated non-delivery-partner user', () => {
    let forwardedError = null;
    requireDeliveryPartner({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('calls next() with no error for authenticated delivery partner user', () => {
    let forwardedError = 'not-called';
    requireDeliveryPartner({ user: { role: ROLES.DELIVERY_PARTNER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
  });
});
