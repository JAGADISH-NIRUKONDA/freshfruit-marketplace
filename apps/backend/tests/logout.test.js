import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { logoutUser } from '../src/modules/auth/auth.controller.js';
import { authenticate } from '../src/middleware/auth.middleware.js';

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

describe('POST /api/v1/auth/logout', () => {
  it('returns 200 OK for an authenticated user', () => {
    const req = { user: { _id: 'user-123' } };
    const res = createMockRes();

    logoutUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Logged out successfully',
      data: null,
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
