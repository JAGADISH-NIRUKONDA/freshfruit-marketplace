import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../src/middleware/rateLimit.middleware.js';

function createMockRes() {
  const headers = {};
  return {
    headers,
    setHeader(name, value) {
      headers[name] = value;
    },
  };
}

describe('Auth Rate Limiter', () => {
  it('allows requests within the configured limit and sets rate-limit headers', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const req = { ip: '127.0.0.1' };
    const res = createMockRes();
    let forwardedError = 'not-called';

    limiter(req, res, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, undefined);
    assert.equal(res.headers['X-RateLimit-Limit'], '2');
    assert.equal(res.headers['X-RateLimit-Remaining'], '1');
    assert.ok(res.headers['X-RateLimit-Reset']);
  });

  it('returns 429 AppError when requests exceed the configured limit', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const req = { ip: '10.0.0.1' };

    limiter(req, createMockRes(), () => {});
    limiter(req, createMockRes(), () => {});

    let forwardedError = null;
    const res3 = createMockRes();
    limiter(req, res3, (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 429);
    assert.equal(res3.headers['X-RateLimit-Remaining'], '0');
  });
});
