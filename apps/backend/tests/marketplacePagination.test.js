import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { successResponse } from '../src/utils/response.js';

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

describe('Marketplace Pagination Metadata', () => {
  it('places total, page, limit, and totalPages inside meta', () => {
    const res = createMockRes();
    const products = [{ id: '1', name: 'Mango' }];

    successResponse(res, {
      message: 'Active products retrieved successfully',
      data: { products },
      meta: { total: 25, page: 1, limit: 10, totalPages: 3 },
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Active products retrieved successfully',
      data: { products },
      meta: { total: 25, page: 1, limit: 10, totalPages: 3 },
    });
  });

  it('handles empty result sets with totalPages: 0', () => {
    const res = createMockRes();

    successResponse(res, {
      message: 'Active products retrieved successfully',
      data: { products: [] },
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });

    assert.deepEqual(res.body.data, { products: [] });
    assert.deepEqual(res.body.meta, { total: 0, page: 1, limit: 10, totalPages: 0 });
  });
});
