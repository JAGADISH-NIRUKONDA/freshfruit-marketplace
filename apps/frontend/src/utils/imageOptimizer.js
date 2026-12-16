export const FALLBACK_PRODUCE_IMAGE =
  'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=600&auto=format&fit=crop&q=80';

export function getOptimizedImageUrl(url, width = 600, quality = 80) {
  const raw = String(url || '').trim() || FALLBACK_PRODUCE_IMAGE;
  if (!/^https?:\/\/images\.unsplash\.com\//i.test(raw)) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    parsed.searchParams.set('w', String(width));
    parsed.searchParams.set('q', String(quality));
    parsed.searchParams.set('auto', 'format');
    parsed.searchParams.set('fit', 'crop');
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function getImageSrcSet(url) {
  if (!/^https?:\/\/images\.unsplash\.com\//i.test(String(url || ''))) {
    return undefined;
  }
  return `${getOptimizedImageUrl(url, 320, 75)} 320w, ${getOptimizedImageUrl(url, 640, 80)} 640w, ${getOptimizedImageUrl(url, 960, 82)} 960w`;
}
