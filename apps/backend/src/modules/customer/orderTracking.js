const PIPELINE_STAGES = [
  { key: 'pending', title: 'Order Placed & Confirmed', aliases: ['pending', 'confirmed', 'accepted'] },
  { key: 'packed', title: 'Harvested & Packed at Farm', aliases: ['processing', 'packed'] },
  { key: 'dispatched', title: 'Dispatched via Cold-Chain', aliases: ['dispatched'] },
  { key: 'in_transit', title: 'Out for Doorstep Delivery', aliases: ['in_transit'] },
  { key: 'delivered', title: 'Delivered Fresh', aliases: ['delivered'] },
];

function findStageIndex(status) {
  const s = String(status || 'pending').toLowerCase();
  const idx = PIPELINE_STAGES.findIndex((st) => st.aliases.includes(s));
  return idx === -1 ? 0 : idx;
}

export function buildOrderTracking(order = {}) {
  const status = String(order.status || 'pending').toLowerCase();
  const isCancelled = status === 'cancelled' || status === 'returned' || status === 'refunded';
  const events = Array.isArray(order.events) ? order.events : [];

  const eventByStatus = new Map();
  for (const ev of events) {
    if (ev?.status) {
      eventByStatus.set(String(ev.status).toLowerCase(), ev);
    }
  }

  const activeIdx = isCancelled ? -1 : findStageIndex(status);

  const steps = PIPELINE_STAGES.map((stage, idx) => {
    const matchedEv = stage.aliases.map((a) => eventByStatus.get(a)).find(Boolean);
    const done = !isCancelled && idx <= activeIdx;
    const current = !isCancelled && idx === activeIdx && status !== 'delivered';
    return {
      key: stage.key,
      title: stage.title,
      done,
      current,
      timestamp: matchedEv?.timestamp || (idx === 0 ? order.createdAt || null : null),
      note: matchedEv?.note || '',
    };
  });

  const progressPercent = isCancelled
    ? 0
    : Math.round(((activeIdx + 1) / PIPELINE_STAGES.length) * 100);

  return {
    orderId: order._id,
    orderNumber: order.orderNumber,
    status,
    isCancelled,
    progressPercent,
    currentStageTitle: isCancelled
      ? `Order ${status}`
      : PIPELINE_STAGES[activeIdx]?.title || 'Order Placed & Confirmed',
    estimatedDelivery:
      order.estimatedDelivery ||
      (order.createdAt ? new Date(new Date(order.createdAt).getTime() + 24 * 3600000) : null),
    courier: order.deliveryPartnerId
      ? {
          name: order.deliveryPartnerId.name || 'FreshFruit Cold-Chain Partner',
          phone: order.deliveryPartnerId.phone || '',
        }
      : null,
    deliveryAddress: order.deliveryAddress || null,
    steps,
    events,
  };
}
