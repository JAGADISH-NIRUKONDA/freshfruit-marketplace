export function calculateDeliveryFee({
  subtotal = 0,
  pincode = '',
  deliverySlot = 'anytime',
  baseDeliveryFee = 40,
  freeDeliveryThreshold = 500,
} = {}) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const baseFee = Math.max(0, Number(baseDeliveryFee) || 40);
  const threshold = Math.max(0, Number(freeDeliveryThreshold) || 500);

  if (safeSubtotal === 0) {
    return {
      deliveryFee: 0,
      baseFee: 0,
      slotSurcharge: 0,
      zoneSurcharge: 0,
      freeDeliveryThreshold: threshold,
      amountToFreeDelivery: threshold,
      isFreeDelivery: false,
      zoneLabel: 'Standard',
    };
  }

  const cleanPin = String(pincode || '').trim();
  const isExtendedZone = /^[789]/.test(cleanPin);
  const zoneSurcharge = isExtendedZone ? 15 : 0;
  const zoneLabel = isExtendedZone ? 'Extended Zone' : 'Metro / Local Zone';
  const slotSurcharge = deliverySlot === 'morning' ? 10 : 0;

  if (safeSubtotal >= threshold) {
    return {
      deliveryFee: 0,
      baseFee,
      slotSurcharge: 0,
      zoneSurcharge: 0,
      freeDeliveryThreshold: threshold,
      amountToFreeDelivery: 0,
      isFreeDelivery: true,
      zoneLabel,
    };
  }

  const deliveryFee = baseFee + zoneSurcharge + slotSurcharge;
  return {
    deliveryFee,
    baseFee,
    slotSurcharge,
    zoneSurcharge,
    freeDeliveryThreshold: threshold,
    amountToFreeDelivery: Math.max(0, Math.round((threshold - safeSubtotal) * 100) / 100),
    isFreeDelivery: false,
    zoneLabel,
  };
}
