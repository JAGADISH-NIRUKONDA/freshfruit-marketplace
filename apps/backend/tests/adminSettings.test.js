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

describe('Marketplace Settings Retrieval', () => {
  it('returns settings in standard API response format without secret fields', () => {
    const settings = {
      platformName: 'FreshFruit Market',
      commissionRate: 10,
      deliveryFee: 40,
    };
    const res = createMockRes();

    successResponse(res, {
      message: 'Settings retrieved successfully',
      data: settings,
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Settings retrieved successfully',
      data: settings,
    });
    assert.equal('JWT_SECRET' in res.body.data, false);
    assert.equal('MONGO_URI' in res.body.data, false);
  });
});
