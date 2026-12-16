import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parsePagination } from '../src/utils/pagination.js';

describe('parsePagination', () => {
  it('uses project defaults when page or limit is omitted', () => {
    assert.deepEqual(parsePagination(), { page: 1, limit: 15, skip: 0 });
  });

  it('computes skip and normalized values for valid inputs', () => {
    assert.deepEqual(parsePagination('3', '20'), { page: 3, limit: 20, skip: 40 });
  });

  it('clamps limit to maxLimit', () => {
    assert.deepEqual(parsePagination(2, 500, 100), { page: 2, limit: 100, skip: 100 });
  });

  it('handles negative numbers, zero, decimals, and invalid strings safely', () => {
    assert.deepEqual(parsePagination(-5, 0), { page: 1, limit: 15, skip: 0 });
    assert.deepEqual(parsePagination(2.9, 10.7), { page: 2, limit: 10, skip: 10 });
    assert.deepEqual(parsePagination('abc', 'xyz'), { page: 1, limit: 15, skip: 0 });
  });
});
