export function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildProductSearchFilter(query = {}) {
  const filter = { status: 'active' };
  const { search, organic, minRating, grade } = query;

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
