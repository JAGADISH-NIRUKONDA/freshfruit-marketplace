import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../src/utils/response.js';

describe('Marketplace Route Error Handling', () => {
  it('creates AppError with 400 for validation errors', () => {
    const err = new AppError('Invalid product ID format', 400);
    assert.equal(err.statusCode, 400);
    assert.equal(err.message, 'Invalid product ID format');
    assert.equal(err.isOperational, true);
  });

  it('creates AppError with 404 for resource-not-found errors', () => {
    const err = new AppError('Product not found or not active', 404);
    assert.equal(err.statusCode, 404);
    assert.equal(err.message, 'Product not found or not active');
  });
});
