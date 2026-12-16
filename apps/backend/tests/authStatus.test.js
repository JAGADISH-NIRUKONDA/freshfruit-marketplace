import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAuthStatus } from '../src/modules/auth/auth.controller.js';
import { authenticate } from '../src/middleware/auth.middleware.js';
import { ROLES } from '../src/constants/roles.js';

function createMockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('GET /api/v1/auth/status', () => {
  it('returns authenticated status and safe user info for valid authenticated request', () => {
    const req = { user: { _id: 'user-123', role: ROLES.CUSTOMER, password: 'secret' } };
    const res = createMockRes();

    getAuthStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Authenticated',
      data: {
        authenticated: true,
        user: {
          id: 'user-123',
          role: ROLES.CUSTOMER,
        },
      },
    });
  });

  it('rejects missing credentials via authenticate middleware with 401', async () => {
    let forwardedError = null;
    await authenticate({ headers: {} }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 401);
  });

  it('rejects invalid token via authenticate middleware with 401', async () => {
    let forwardedError = null;
    await authenticate({ headers: { authorization: 'Bearer invalid.jwt.token' } }, {}, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 401);
  });
});
