import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { successResponse, errorResponse, AppError } from '../src/utils/response.js';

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

describe('successResponse', () => {
  it('returns default 200 status, message, and null data when minimal options are passed', () => {
    const res = createMockRes();
    successResponse(res, {});

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Success',
      data: null,
    });
    assert.equal('meta' in res.body, false);
  });

  it('supports custom statusCode, message, and data', () => {
    const res = createMockRes();
    const data = { id: '123', name: 'Organic Mango' };

    successResponse(res, {
      statusCode: 201,
      message: 'Product created successfully',
      data,
    });

    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Product created successfully',
      data,
    });
  });

  it('includes meta when provided', () => {
    const res = createMockRes();
    const meta = { page: 1, limit: 10, total: 25 };

    successResponse(res, {
      statusCode: 200,
      message: 'Products retrieved',
      data: [],
      meta,
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Products retrieved',
      data: [],
      meta,
    });
  });
});

describe('errorResponse', () => {
  it('returns default 500 status and message without errors field when minimal options are passed', () => {
    const res = createMockRes();
    errorResponse(res, {});

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Internal Server Error',
    });
    assert.equal('errors' in res.body, false);
  });

  it('supports custom statusCode, message, and errors', () => {
    const res = createMockRes();
    const errors = [{ field: 'email', message: 'Invalid email' }];

    errorResponse(res, {
      statusCode: 400,
      message: 'Validation failed',
      errors,
    });

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Validation failed',
      errors,
    });
  });

  it('works with AppError properties', () => {
    const res = createMockRes();
    const err = new AppError('Product not found', 404);

    errorResponse(res, {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
    });

    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Product not found',
    });
  });
});
