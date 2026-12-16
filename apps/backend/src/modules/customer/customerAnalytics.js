export function buildCustomerAnalytics(orders = []) {
  const list = Array.isArray(orders) ? orders : [];
  const activeOrCompleted = list.filter((o) => o.status !== 'cancelled');
  const totalSpent = Math.round(activeOrCompleted.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0));
  const completedOrders = list.filter((o) => o.status === 'delivered').length;
  const cancelledOrders = list.filter((o) => o.status === 'cancelled').length;
  const returnedOrders = list.filter((o) => o.status === 'returned').length;
  const averageOrderValue =
    activeOrCompleted.length > 0 ? Math.round(totalSpent / activeOrCompleted.length) : 0;
  const fulfillmentRate =
    list.length > 0 ? Math.round(((list.length - cancelledOrders) / list.length) * 100) : 100;

  const monthlyMap = new Map();
  for (const order of activeOrCompleted) {
    const dt = order.createdAt ? new Date(order.createdAt) : new Date();
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short' });
    const prev = monthlyMap.get(key) || { key, month: label, spend: 0, orders: 0 };
    prev.spend += Number(order.totalAmount) || 0;
    prev.orders += 1;
    monthlyMap.set(key, prev);
  }
  const monthlySpend = [...monthlyMap.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-6)
    .map(({ month, spend, orders: count }) => ({ month, spend: Math.round(spend), orders: count }));

  const itemTotals = new Map();
  for (const order of activeOrCompleted) {
    for (const item of order.items || []) {
      const name = item.productName || item.name || 'Fresh Produce';
      const prev = itemTotals.get(name) || { name, quantity: 0, spend: 0 };
      prev.quantity += Number(item.quantity) || 1;
      prev.spend += Number(item.subtotal) || (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1);
      itemTotals.set(name, prev);
    }
  }
  const topPurchasedItems = [...itemTotals.values()]
    .sort((a, b) => b.quantity - a.quantity || b.spend - a.spend)
    .slice(0, 4)
    .map((x) => ({ ...x, spend: Math.round(x.spend) }));

  return {
    totalSpent,
    averageOrderValue,
    completedOrders,
    cancelledOrders,
    returnedOrders,
    fulfillmentRate,
    monthlySpend,
    topPurchasedItems,
  };
}
