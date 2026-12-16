import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNutritionInfo } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #41: Product Details and Nutrition Information', () => {
  test('omits missing values and preserves explicit zeroes', () => {
    assert.equal(buildNutritionInfo({ name: 'Nagpur Mandarin Orange' }), null);
    assert.equal(buildNutritionInfo({ nutrition: { calories: null, highlights: [] } }), null);
    assert.deepEqual(buildNutritionInfo({ nutrition: { calories: 0 } }), { calories: 0 });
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
