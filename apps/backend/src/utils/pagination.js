export const parsePagination = (page, limit, maxLimit = 100) => {
  const defaultPage = 1;
  const defaultLimit = 15;

  const rawPage = Number(page);
  const parsedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : defaultPage;

  const rawLimit = Number(limit);
  const baseLimit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.floor(rawLimit) : defaultLimit;
  const parsedLimit = Math.min(baseLimit, maxLimit);

  const skip = (parsedPage - 1) * parsedLimit;

  return {
    page: parsedPage,
    limit: parsedLimit,
    skip,
  };
};
