import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNutritionInfo } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #41: Product Details and Nutrition Information', () => {
  test('returns category-aware nutrition defaults for citrus and leafy greens', () => {
    const citrus = buildNutritionInfo({ name: 'Nagpur Mandarin Orange' });
    assert.equal(citrus.vitaminC, '88% DV');
    assert.ok(citrus.highlights.includes('High Vitamin C'));

    const greens = buildNutritionInfo({ name: 'Organic Baby Spinach' });
    assert.equal(greens.calories, 25);
    assert.equal(greens.protein, '2.8g');
  });

  test('preserves explicit stored nutrition overrides', () => {
    const custom = buildNutritionInfo({
      name: 'Kashmir Red Apple',
      nutrition: {
        servingSize: '150g',
        calories: 78,
        fiber: '3.6g',
        highlights: ['High Pectin'],
        storageTips: 'Keep refrigerated.',
      },
    });
    assert.equal(custom.servingSize, '150g');
    assert.equal(custom.calories, 78);
    assert.equal(custom.fiber, '3.6g');
    assert.deepEqual(custom.highlights, ['High Pectin']);
    assert.equal(custom.storageTips, 'Keep refrigerated.');
  });
});
