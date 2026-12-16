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
  return { matched: true, filter: { categoryId: catDoc._id }, categoryDoc: catDoc };
}
