import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

describe('Support Agent authorization middleware (authorize(ROLES.SUPPORT_AGENT))', () => {
  const requireSupportAgent = authorize(ROLES.SUPPORT_AGENT);

  it('returns 403 AppError when req.user is missing (unauthenticated)', () => {
    let forwardedError = null;
    requireSupportAgent({}, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('returns 403 AppError for authenticated non-support-agent user', () => {
    let forwardedError = null;
    requireSupportAgent({ user: { role: ROLES.CUSTOMER } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it('calls next() with no error for authenticated support agent user', () => {
    let forwardedError = 'not-called';
    requireSupportAgent({ user: { role: ROLES.SUPPORT_AGENT } }, {}, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
  });
});
