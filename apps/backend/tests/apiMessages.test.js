import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { API_MESSAGES } from '../src/constants/apiMessages.js';

describe('API_MESSAGES', () => {
  it('defines expected centralized API response messages', () => {
    assert.deepEqual(API_MESSAGES, {
      SUCCESS: 'Success',
      INTERNAL_SERVER_ERROR: 'Internal Server Error',
      USER_NOT_FOUND: 'User not found',
      PRODUCT_NOT_FOUND: 'Product not found',
      CATEGORY_NOT_FOUND: 'Category not found',
      SELLER_ACCOUNT_NOT_FOUND: 'Seller account not found',
    });
  });

  it('is immutable (frozen)', () => {
    assert.equal(Object.isFrozen(API_MESSAGES), true);
  });
});
