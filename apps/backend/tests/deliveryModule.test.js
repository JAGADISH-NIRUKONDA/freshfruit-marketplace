import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDeliveryStatus } from '../src/modules/delivery/delivery.controller.js';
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

describe('Delivery Partner Module Skeleton', () => {
  it('returns 200 OK with partnerId and role for authenticated delivery partner', () => {
    const req = { user: { _id: 'dp-1', role: ROLES.DELIVERY_PARTNER } };
    const res = createMockRes();

    getDeliveryStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Delivery partner module operational',
      data: {
        partnerId: 'dp-1',
        role: ROLES.DELIVERY_PARTNER,
      },
    });
  });
});
