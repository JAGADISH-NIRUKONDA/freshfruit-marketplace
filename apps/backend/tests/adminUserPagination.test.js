import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function computePagination({ page = 1, limit = 15, total = 0 }) {
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 15));
  return {
    page: parsedPage,
    limit: parsedLimit,
    total,
    totalPages: Math.ceil(total / parsedLimit),
  };
}

describe('Admin User Pagination', () => {
  it('uses default page 1 and limit 15', () => {
    const pagination = computePagination({ total: 40 });
    assert.deepEqual(pagination, {
      page: 1,
      limit: 15,
      total: 40,
      totalPages: 3,
    });
  });

  it('handles empty results', () => {
    const pagination = computePagination({ page: 1, limit: 15, total: 0 });
    assert.deepEqual(pagination, {
      page: 1,
      limit: 15,
      total: 0,
      totalPages: 0,
    });
  });

  it('clamps invalid/negative page and limit values safely', () => {
    const pagination = computePagination({ page: -2, limit: 500, total: 10 });
    assert.deepEqual(pagination, {
      page: 1,
      limit: 100,
      total: 10,
      totalPages: 1,
    });
  });
});
