import { calculateDeliveryFee } from './deliveryFee.js';

export function calculateCartTotals({
  items = [],
  coupon = null,
  expectedPrices = {},
  deliveryOptions = {},
} = {}) {
  const normalizedItems = [];
  const priceChanges = [];
  let subtotal = 0;
  let estimatedSavings = 0;

  for (const item of items) {
    const pid = String(item.productId || item.id || item._id || '');
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const listPrice = Math.max(0, Number(item.price) || 0);
    const liveUnitPrice = Math.max(0, Number(item.discountPrice ?? item.unitPrice ?? item.price) || 0);
    const lineSubtotal = Math.round(liveUnitPrice * qty * 100) / 100;

    subtotal += lineSubtotal;
    if (listPrice > liveUnitPrice) {
      estimatedSavings += Math.round((listPrice - liveUnitPrice) * qty * 100) / 100;
    }

    if (expectedPrices[pid] !== undefined && Number(expectedPrices[pid]) !== liveUnitPrice) {
      priceChanges.push({
        productId: pid,
        name: item.name || 'Produce Item',
        previousPrice: Number(expectedPrices[pid]),
        currentPrice: liveUnitPrice,
      });
    }

    normalizedItems.push({
      ...item,
      productId: pid,
      quantity: qty,
      unitPrice: liveUnitPrice,
      subtotal: lineSubtotal,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;

  let discount = 0;
  let couponError = null;
  let appliedCoupon = '';

  if (coupon) {
    const isExpired = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
    const minOrder = Number(coupon.minOrderAmount || 0);
    if (coupon.isActive === false || isExpired) {
      couponError = 'Coupon has expired or is inactive';
    } else if (subtotal < minOrder) {
      couponError = `Minimum order of ₹${minOrder} required for ${coupon.code}`;
    } else {
      if (coupon.type === 'percentage') {
        discount = Math.round((subtotal * Number(coupon.value || 0)) / 100);
        if (coupon.maxDiscount && discount > Number(coupon.maxDiscount)) {
          discount = Number(coupon.maxDiscount);
        }
      } else {
        discount = Math.min(subtotal, Math.max(0, Number(coupon.value || 0)));
      }
      appliedCoupon = coupon.code || '';
    }
  }

  const deliveryQuote = calculateDeliveryFee({
    subtotal,
    pincode: deliveryOptions.pincode,
    deliverySlot: deliveryOptions.deliverySlot,
    baseDeliveryFee: deliveryOptions.baseDeliveryFee ?? 40,
    freeDeliveryThreshold: deliveryOptions.freeDeliveryThreshold ?? 500,
  });
  const deliveryCharge = deliveryQuote.deliveryFee;
  const total = Math.max(0, Math.round((subtotal - discount + deliveryCharge) * 100) / 100);

  return {
    items: normalizedItems,
    itemCount: normalizedItems.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    discount,
    appliedCoupon,
    couponError,
    deliveryCharge,
    deliveryBreakdown: deliveryQuote,
    estimatedSavings: Math.round(estimatedSavings * 100) / 100,
    total,
    priceChanges,
    hasPriceChanges: priceChanges.length > 0,
  };
}
