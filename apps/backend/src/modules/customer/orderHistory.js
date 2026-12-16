import { escapeRegex } from '../../utils/regex.js';

const ORDER_SORT_PRESETS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  amount_desc: { totalAmount: -1, createdAt: -1 },
  amount_asc: { totalAmount: 1, createdAt: -1 },
};

export function buildOrderHistoryQuery(customerId, query = {}) {
  const { status, page = 1, limit = 10, search = '', sort = 'newest', period = 'all', fromDate, toDate } = query;
  const filter = { customerId };

  if (status && status !== 'all') {
    if (status === 'active') {
      filter.status = { $in: ['pending', 'confirmed', 'processing', 'accepted', 'packed', 'dispatched', 'in_transit'] };
    } else {
      filter.status = status;
    }
  }

  if (search && String(search).trim()) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ orderNumber: safeRegex }, { 'items.productName': safeRegex }];
  }

  if (period === '30d' || period === '6m') {
    const now = new Date();
    const days = period === '30d' ? 30 : 180;
    filter.createdAt = { $gte: new Date(now.getTime() - days * 86400000) };
  } else if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = new Date(fromDate);
    if (toDate) filter.createdAt.$lte = new Date(toDate);
  }

  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const skip = (parsedPage - 1) * parsedLimit;
  const sortOption = ORDER_SORT_PRESETS[sort] || ORDER_SORT_PRESETS.newest;

  return { filter, sortOption, page: parsedPage, limit: parsedLimit, skip };
}
