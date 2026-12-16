export function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildProductSearchFilter(query = {}) {
  const filter = { status: 'active' };
  const { search, organic, minRating, grade, minPrice, maxPrice, availability, inStock } = query;

  if (organic === 'true' || organic === true) {
    filter.isOrganic = true;
  }

  if (minRating !== undefined && minRating !== '' && !Number.isNaN(Number(minRating))) {
    const ratingVal = Math.min(Math.max(Number(minRating), 0), 5);
    if (ratingVal > 0) filter.rating = { $gte: ratingVal };
  }

  if (grade && ['A', 'B', 'C', 'Premium'].includes(String(grade))) {
    filter.grade = String(grade);
  }

  const hasMin = minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice));
  const hasMax = maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice));
  if (hasMin || hasMax) {
    let minVal = hasMin ? Math.max(0, Number(minPrice)) : null;
    let maxVal = hasMax ? Math.max(0, Number(maxPrice)) : null;
    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      [minVal, maxVal] = [maxVal, minVal];
    }
    filter.price = {};
    if (minVal !== null) filter.price.$gte = minVal;
    if (maxVal !== null) filter.price.$lte = maxVal;
  }

  const availMode = availability || (inStock === 'true' || inStock === true ? 'in_stock' : '');
  if (availMode === 'in_stock') {
    filter.availableQuantity = { $gt: 0 };
  } else if (availMode === 'low_stock') {
    filter.availableQuantity = { $gt: 0, $lte: 10 };
  } else if (availMode === 'out_of_stock') {
    filter.availableQuantity = { $lte: 0 };
  }

  if (search && String(search).trim()) {
    const tokens = String(search)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 6);

    if (tokens.length > 0) {
      filter.$and = tokens.map((token) => {
        const regex = new RegExp(escapeRegex(token), 'i');
        return {
          $or: [
            { name: regex },
            { description: regex },
            { tags: { $in: [regex] } },
            { origin: regex },
            { unit: regex },
          ],
        };
      });
    }
  }

  return filter;
}

const CATEGORY_SLUG_ALIASES = {
  greens: 'herbs-microgreens',
};

export async function resolveCategoryFilter(category, CategoryModel) {
  if (!category || category === 'all') {
    return { matched: true, filter: {}, categoryDoc: null };
  }
  if (category === 'organic') {
    return { matched: true, filter: { isOrganic: true }, categoryDoc: null };
  }

  const normalized = CATEGORY_SLUG_ALIASES[category] || category;
  const orConditions = [{ slug: normalized }, { slug: category }];
  if (/^[0-9a-fA-F]{24}$/.test(String(category))) {
    orConditions.push({ _id: category });
  }

  const catDoc = await CategoryModel.findOne({
    isActive: { $ne: false },
    $or: orConditions,
  }).lean();

  if (!catDoc) {
    return { matched: false, filter: null, categoryDoc: null };
  }
  const field = catDoc.parentId ? 'subcategoryId' : 'categoryId';
  return { matched: true, filter: { [field]: catDoc._id }, categoryDoc: catDoc };
}

const SORT_PRESETS = {
  rating: { rating: -1, createdAt: -1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_low: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  price_high: { price: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  popular: { totalSold: -1, rating: -1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  name_desc: { name: -1, _id: 1 },
};

export function resolveSortAndPagination({ sort = 'rating', page = 1, limit = 12 } = {}) {
  const sortOption = SORT_PRESETS[sort] || SORT_PRESETS.rating;
  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const skip = (parsedPage - 1) * parsedLimit;

  return {
    sortOption,
    page: parsedPage,
    limit: parsedLimit,
    skip,
    buildMeta(total) {
      const totalPages = Math.ceil(total / parsedLimit);
      return {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages,
        hasNextPage: parsedPage < totalPages,
        hasPrevPage: parsedPage > 1 && totalPages > 0,
      };
    },
  };
}

export function buildNutritionInfo(prod = {}) {
  const name = String(prod.name || '').toLowerCase();
  let defaults = {
    servingSize: '100g',
    calories: 52,
    carbs: '13.8g',
    fiber: '2.4g',
    sugar: '10.1g',
    protein: '0.6g',
    vitaminC: '16% DV',
    potassium: '125mg',
    highlights: ['Rich in Antioxidants', 'Zero Added Sugar', 'Farm-Fresh Harvest'],
    storageTips: 'Refrigerate at 2–5°C in a breathable crisper drawer and rinse just before eating.',
  };

  if (/citrus|orange|lemon|lime|berry|strawberr|kiwi/.test(name)) {
    defaults = {
      ...defaults,
      calories: 47,
      vitaminC: '88% DV',
      fiber: '2.6g',
      highlights: ['High Vitamin C', 'Immunity Booster', 'Natural Flavonoids'],
    };
  } else if (/spinach|kale|green|lettuce|herb|broccoli/.test(name)) {
    defaults = {
      ...defaults,
      calories: 25,
      carbs: '3.9g',
      sugar: '0.6g',
      protein: '2.8g',
      vitaminC: '45% DV',
      potassium: '460mg',
      highlights: ['Iron & Folate Rich', 'Low Calorie Greens', 'Hydrating'],
      storageTips: 'Wrap loosely in a damp paper towel inside a ventilated bag at 2–4°C.',
    };
  } else if (/mango|banana|avocado|pineapple|papaya/.test(name)) {
    defaults = {
      ...defaults,
      calories: 65,
      carbs: '15.2g',
      potassium: '210mg',
      vitaminC: '60% DV',
      highlights: ['Energy & Potassium', 'Tropical Enzymes', 'Sun-Ripened'],
      storageTips: 'Keep at room temperature until fragrant and slightly yielding, then chill.',
    };
  }

  const stored = prod.nutrition || {};
  return {
    servingSize: stored.servingSize || defaults.servingSize,
    calories: stored.calories ?? defaults.calories,
    carbs: stored.carbs || defaults.carbs,
    fiber: stored.fiber || defaults.fiber,
    sugar: stored.sugar || defaults.sugar,
    protein: stored.protein || defaults.protein,
    vitaminC: stored.vitaminC || defaults.vitaminC,
    potassium: stored.potassium || defaults.potassium,
    highlights: Array.isArray(stored.highlights) && stored.highlights.length > 0
      ? stored.highlights
      : defaults.highlights,
    storageTips: stored.storageTips || defaults.storageTips,
  };
}

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=800&auto=format&fit=crop&q=80';

export function optimizeImageUrl(url, { width = 800, quality = 80 } = {}) {
  const raw = String(url || '').trim() || DEFAULT_PRODUCT_IMAGE;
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

export function buildProductGallery(prod = {}) {
  const rawList = Array.isArray(prod.images) && prod.images.length > 0
    ? [...prod.images].sort((a, b) => Number(Boolean(b?.isPrimary)) - Number(Boolean(a?.isPrimary)))
    : [{ url: DEFAULT_PRODUCT_IMAGE, isPrimary: true }];

  const seen = new Set();
  const gallery = [];
  for (const item of rawList) {
    const url = typeof item === 'string' ? item : item?.url;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    gallery.push({
      original: url,
      thumbnail: optimizeImageUrl(url, { width: 200, quality: 70 }),
      card: optimizeImageUrl(url, { width: 480, quality: 78 }),
      detail: optimizeImageUrl(url, { width: 960, quality: 82 }),
      isPrimary: Boolean(item?.isPrimary) || gallery.length === 0,
    });
  }

  return gallery.length > 0
    ? gallery
    : [
        {
          original: DEFAULT_PRODUCT_IMAGE,
          thumbnail: optimizeImageUrl(DEFAULT_PRODUCT_IMAGE, { width: 200, quality: 70 }),
          card: optimizeImageUrl(DEFAULT_PRODUCT_IMAGE, { width: 480, quality: 78 }),
          detail: optimizeImageUrl(DEFAULT_PRODUCT_IMAGE, { width: 960, quality: 82 }),
          isPrimary: true,
        },
      ];
}

export function scoreRelatedProduct(target = {}, candidate = {}) {
  let score = 0;
  const targetCat = target.categoryId?._id?.toString() || target.categoryId?.toString();
  const candCat = candidate.categoryId?._id?.toString() || candidate.categoryId?.toString();
  if (targetCat && candCat && targetCat === candCat) score += 5;

  const targetTags = new Set((target.tags || []).map((t) => String(t).toLowerCase()));
  const candTags = (candidate.tags || []).map((t) => String(t).toLowerCase());
  for (const t of candTags) {
    if (targetTags.has(t)) score += 2;
  }

  if (Boolean(target.isOrganic) === Boolean(candidate.isOrganic)) score += 1;

  const tPrice = Number(target.price) || 0;
  const cPrice = Number(candidate.price) || 0;
  if (tPrice > 0 && cPrice > 0 && Math.abs(tPrice - cPrice) / tPrice <= 0.4) {
    score += 1;
  }

  score += Math.min(Number(candidate.rating) || 0, 5) * 0.2;
  return Number(score.toFixed(2));
}

export function rankRelatedProducts(target, candidates = [], limit = 4) {
  const targetId = (target?._id || target?.id || '').toString();
  return candidates
    .filter((c) => (c._id || c.id || '').toString() !== targetId)
    .map((c) => ({ product: c, score: scoreRelatedProduct(target, c) }))
    .sort((a, b) => b.score - a.score || (b.product.rating || 0) - (a.product.rating || 0))
    .slice(0, Math.max(1, limit))
    .map((entry) => entry.product);
}
