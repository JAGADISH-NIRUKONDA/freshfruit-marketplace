import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSupportStatus } from '../src/modules/support/support.controller.js';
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

describe('Support Agent Module Skeleton', () => {
  it('returns 200 OK with agentId and role for authenticated support agent', () => {
    const req = { user: { _id: 'sa-1', role: ROLES.SUPPORT_AGENT } };
    const res = createMockRes();

    getSupportStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Support agent module operational',
      data: {
        agentId: 'sa-1',
        role: ROLES.SUPPORT_AGENT,
      },
    });
  });
});
