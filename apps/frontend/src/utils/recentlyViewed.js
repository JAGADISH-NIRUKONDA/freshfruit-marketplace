import { customerApi } from '../services/customerApi';

const STORAGE_KEY = 'ff_recently_viewed';
const MAX_ITEMS = 8;

export function getLocalRecentlyViewed() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(product) {
  if (!product) return [];
  const id = (product.id || product._id || '').toString();
  if (!id) return getLocalRecentlyViewed();

  const item = {
    id,
    _id: id,
    name: product.name,
    price: product.price,
    discountPrice: product.discountPrice || product.price,
    unit: product.unit || 'kg',
    image: product.image || product.images?.[0] || '',
    rating: product.rating || 4.8,
    farm: product.farm || '',
    viewedAt: new Date().toISOString(),
  };

  const next = [item, ...getLocalRecentlyViewed().filter((p) => (p.id || p._id) !== id)].slice(0, MAX_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}

  const token = localStorage.getItem('freshfruit_jwt') || sessionStorage.getItem('freshfruit_jwt');
  if (token && /^[0-9a-fA-F]{24}$/.test(id)) {
    customerApi.trackRecentlyViewed(id).catch(() => {});
  }
  return next;
}

export function clearLocalRecentlyViewed() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  const token = localStorage.getItem('freshfruit_jwt') || sessionStorage.getItem('freshfruit_jwt');
  if (token) {
    customerApi.clearRecentlyViewed().catch(() => {});
  }
}
