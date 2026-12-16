import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../src/middleware/error.middleware.js';
import { AppError } from '../src/utils/response.js';

function createMockRes() {
  const res = {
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
  return res;
}

describe('errorHandler', () => {
  it('handles known AppError with its statusCode and message', () => {
    const err = new AppError('Product not found', 404);
    const res = createMockRes();

    errorHandler(err, {}, res, () => {});

    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Product not found',
    });
  });

  it('handles unexpected errors safely in production without exposing stack traces', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const err = new Error('Database connection string leaked');
      const res = createMockRes();

      errorHandler(err, {}, res, () => {});

      assert.equal(res.statusCode, 500);
      assert.deepEqual(res.body, {
        success: false,
        message: 'Internal Server Error',
      });
      assert.equal('errors' in res.body, false);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});
