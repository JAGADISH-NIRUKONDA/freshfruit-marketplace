import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildAllowedOrigins, createCorsOriginValidator } from '../src/config/cors.js';

describe('Strict Production CORS Origin Validation', () => {
  it('allows approved production origin and rejects unapproved origin', () => {
    const validator = createCorsOriginValidator(['https://shop.freshfruit.com'], true);

    let allowedErr = 'unset';
    let allowedResult = null;
    validator('https://shop.freshfruit.com', (err, ok) => {
      allowedErr = err;
      allowedResult = ok;
    });
    assert.equal(allowedErr, null);
    assert.equal(allowedResult, true);

    let rejectedErr = null;
    validator('https://evil.example.com', (err) => {
      rejectedErr = err;
    });
    assert.ok(rejectedErr);
    assert.equal(rejectedErr.statusCode, 403);
  });

  it('allows requests without an Origin header', () => {
    const validator = createCorsOriginValidator(['https://shop.freshfruit.com'], true);
    let errResult = 'unset';
    let okResult = null;
    validator(undefined, (err, ok) => {
      errResult = err;
      okResult = ok;
    });
    assert.equal(errResult, null);
    assert.equal(okResult, true);
  });

  it('supports multiple comma-separated configured origins', () => {
    const origins = buildAllowedOrigins('https://a.example.com, https://b.example.com/');
    assert.equal(origins.includes('https://a.example.com'), true);
    assert.equal(origins.includes('https://b.example.com'), true);
  });

  it('preserves permissive behavior in non-production', () => {
    const validator = createCorsOriginValidator(['http://localhost:5173'], false);
    let errResult = 'unset';
    let okResult = null;
    validator('http://localhost:3000', (err, ok) => {
      errResult = err;
      okResult = ok;
    });
    assert.equal(errResult, null);
    assert.equal(okResult, true);
  });
});
