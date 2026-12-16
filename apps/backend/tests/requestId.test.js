import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { requestIdMiddleware } from '../src/middleware/requestId.middleware.js';

function createMockReq(headers = {}) {
  return { headers };
}

function createMockRes() {
  const headers = {};
  return {
    headers,
    setHeader(name, value) {
      headers[name] = value;
    },
  };
}

describe('requestIdMiddleware', () => {
  it('generates a UUID when X-Request-ID header is missing', () => {
    const req = createMockReq();
    const res = createMockRes();
    let nextCalled = false;

    requestIdMiddleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.match(req.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    assert.equal(res.headers['X-Request-ID'], req.requestId);
  });

  it('reuses a valid incoming X-Request-ID header', () => {
    const incomingId = 'req_abc-123.xyz';
    const req = createMockReq({ 'x-request-id': incomingId });
    const res = createMockRes();

    requestIdMiddleware(req, res, () => {});

    assert.equal(req.requestId, incomingId);
    assert.equal(res.headers['X-Request-ID'], incomingId);
  });

  it('rejects invalid incoming X-Request-ID and generates a new UUID', () => {
    const invalidId = 'bad\r\nid with spaces!';
    const req = createMockReq({ 'x-request-id': invalidId });
    const res = createMockRes();

    requestIdMiddleware(req, res, () => {});

    assert.notEqual(req.requestId, invalidId);
    assert.match(req.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    assert.equal(res.headers['X-Request-ID'], req.requestId);
  });
});
