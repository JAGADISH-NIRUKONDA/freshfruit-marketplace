import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { subscribeNewsletter } from '../src/modules/marketplace/marketplace.controller.js';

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

describe('marketplace.controller.js - subscribeNewsletter', () => {
  it('subscribes a valid email and normalizes to lowercase', () => {
    const res = createMockRes();
    subscribeNewsletter({ body: { email: 'User@Example.com' } }, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Thank you! You have been subscribed to FreshFruit weekly harvest alerts.',
      data: { email: 'user@example.com' },
    });
  });

  it('forwards 400 AppError for invalid email', () => {
    let forwardedError = null;
    subscribeNewsletter({ body: { email: 'invalid-email' } }, createMockRes(), (err) => {
      forwardedError = err;
    });

    assert.ok(forwardedError);
    assert.equal(forwardedError.statusCode, 400);
    assert.equal(forwardedError.message, 'Please provide a valid email address.');
  });
});
