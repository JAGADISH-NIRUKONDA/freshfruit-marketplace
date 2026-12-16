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
