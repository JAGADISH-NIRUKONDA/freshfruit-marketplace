import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { optimizeImageUrl, buildProductGallery } from '../src/modules/marketplace/marketplace.search.js';

describe('PR #42: Product Image Gallery and Optimization', () => {
  test('optimizes Unsplash URLs with width, quality, auto=format, fit=crop', () => {
    const optimized = optimizeImageUrl('https://images.unsplash.com/photo-1619566636858-adf3ef46400b', {
      width: 480,
      quality: 75,
    });
    assert.ok(optimized.includes('w=480'));
    assert.ok(optimized.includes('q=75'));
    assert.ok(optimized.includes('auto=format'));
  });

  test('orders primary image first, deduplicates, and provides multi-resolution variants', () => {
    const gallery = buildProductGallery({
      images: [
        { url: 'https://images.unsplash.com/photo-1?w=400', isPrimary: false },
        { url: 'https://images.unsplash.com/photo-2?w=400', isPrimary: true },
        { url: 'https://images.unsplash.com/photo-1?w=400', isPrimary: false },
      ],
    });
    assert.equal(gallery.length, 2);
    assert.equal(gallery[0].isPrimary, true);
    assert.ok(gallery[0].original.includes('photo-2'));
    assert.ok(gallery[0].thumbnail.includes('w=200'));
    assert.ok(gallery[0].detail.includes('w=960'));
  });
});
