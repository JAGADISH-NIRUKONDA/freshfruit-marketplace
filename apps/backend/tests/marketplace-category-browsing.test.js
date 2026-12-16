import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCategoryFilter } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #38: Category-Based Product Browsing', () => {
  test('resolves all and organic special categories', async () => {
    const allRes = await resolveCategoryFilter('all', {});
    assert.equal(allRes.matched, true);
    assert.deepEqual(allRes.filter, {});

    const orgRes = await resolveCategoryFilter('organic', {});
    assert.equal(orgRes.matched, true);
    assert.deepEqual(orgRes.filter, { isOrganic: true });
  });

  test('resolves slug and alias via CategoryModel', async () => {
    const mockModel = {
      findOne: (query) => ({
        lean: async () => {
          const hasAlias = query.$or.some((c) => c.slug === 'herbs-microgreens');
          if (hasAlias) return { _id: 'cat-greens', name: 'Herbs & Microgreens', slug: 'herbs-microgreens' };
          return null;
        },
      }),
    };
    const res = await resolveCategoryFilter('greens', mockModel);
    assert.equal(res.matched, true);
    assert.deepEqual(res.filter, { categoryId: 'cat-greens' });
  });

  test('returns matched: false for unknown category slug', async () => {
    const mockModel = { findOne: () => ({ lean: async () => null }) };
    const res = await resolveCategoryFilter('nonexistent-slug', mockModel);
    assert.equal(res.matched, false);
  });
});
