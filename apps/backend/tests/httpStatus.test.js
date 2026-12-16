import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HTTP_STATUS } from '../src/constants/httpStatus.js';

describe('HTTP_STATUS', () => {
  it('defines expected standard HTTP status codes', () => {
    assert.deepEqual(HTTP_STATUS, {
      OK: 200,
      CREATED: 201,
      NO_CONTENT: 204,
      BAD_REQUEST: 400,
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      CONFLICT: 409,
      UNPROCESSABLE_ENTITY: 422,
      TOO_MANY_REQUESTS: 429,
      INTERNAL_SERVER_ERROR: 500,
    });
  });

  it('is immutable (frozen)', () => {
    assert.equal(Object.isFrozen(HTTP_STATUS), true);
  });
});
