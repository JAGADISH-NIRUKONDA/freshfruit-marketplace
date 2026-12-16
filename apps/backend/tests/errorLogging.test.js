import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../src/middleware/error.middleware.js';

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

describe('Error Logging with Request ID', () => {
  it('includes req.requestId in unhandled error logs and preserves response format', () => {
    const logged = [];
    const origError = console.error;
    console.error = (...args) => logged.push(args.join(' '));
    try {
      const res = createMockRes();
      errorHandler(new Error('boom'), { requestId: 'req-xyz-123' }, res, () => {});
      assert.equal(res.statusCode, 500);
      assert.equal(res.body.success, false);
      assert.ok(logged.some((line) => line.includes('[requestId=req-xyz-123]')));
    } finally {
      console.error = origError;
    }
  });

  it('handles missing req.requestId safely', () => {
    const logged = [];
    const origError = console.error;
    console.error = (...args) => logged.push(args.join(' '));
    try {
      const res = createMockRes();
      errorHandler(new Error('boom'), {}, res, () => {});
      assert.equal(res.statusCode, 500);
      assert.ok(logged.some((line) => line.includes('[requestId=unknown]')));
    } finally {
      console.error = origError;
    }
  });
});
