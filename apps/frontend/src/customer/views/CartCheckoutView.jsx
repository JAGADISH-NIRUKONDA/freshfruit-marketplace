import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Tag,
  ArrowRight,
  ShieldCheck,
  Truck,
  CheckCircle2,
  MapPin,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { customerApi } from '../../services/customerApi';

export default function CartCheckoutView({
  cartItems = [],
  onUpdateQuantity,
  onRemoveItem,
  onOrderSuccess,
  onNavigateTab,
}) {
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');
  const [priceChanges, setPriceChanges] = useState([]);
  const [serverTotals, setServerTotals] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [useCustomAddress, setUseCustomAddress] = useState(false);
  const [customAddress, setCustomAddress] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
  });
  const [deliverySlot, setDeliverySlot] = useState('anytime');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(null);

  useEffect(() => {
    async function loadAddresses() {
      try {
        const addr = await customerApi.getAddresses();
        setAddresses(addr || []);
        const def = addr.find((a) => a.isDefault) || addr[0];
        if (def) setSelectedAddressId(def._id);
      } catch (err) {
        console.error('Failed to load customer addresses:', err);
      }
    }
    loadAddresses();
  }, []);

  const handleSetDefaultAddress = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const updated = await customerApi.setDefaultAddress(id);
      setAddresses(updated || addresses.map((a) => ({ ...a, isDefault: a._id === id })));
      setSelectedAddressId(id);
    } catch (err) {
      console.error('Failed to update default address:', err);
    }
  };

  const stockIssues = cartItems.filter((item) => {
    const available = typeof item.inStock === 'number' ? item.inStock : item.stock ?? 50;
    return available <= 0 || (item.quantity || 1) > available;
  });
  const hasStockIssues = stockIssues.length > 0;

  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt') || sessionStorage.getItem('freshfruit_jwt');
    if (!token || cartItems.length === 0) {
      setServerTotals(null);
      setPriceChanges([]);
      return;
    }
    const expectedPrices = {};
    cartItems.forEach((item) => {
      const pid = String(item.productId || item.id || item._id || '');
      if (/^[0-9a-fA-F]{24}$/.test(pid)) {
        expectedPrices[pid] = item.discountPrice || item.price;
      }
    });
    if (Object.keys(expectedPrices).length === 0) return;

    customerApi
      .recalculateCart({ couponCode: appliedCoupon, expectedPrices })
      .then((res) => {
        if (res && typeof res.subtotal === 'number') {
          setServerTotals(res);
          setPriceChanges(res.priceChanges || []);
          if (res.couponError && appliedCoupon) setCouponError(res.couponError);
        }
      })
      .catch(() => {});
  }, [cartItems, appliedCoupon]);

  const localSubtotal = cartItems.reduce((acc, item) => {
    const price = item.discountPrice || item.price || 100;
    return acc + price * (item.quantity || 1);
  }, 0);

  const subtotal = serverTotals?.items?.length > 0 ? serverTotals.subtotal : localSubtotal;
  const effectiveDiscount = serverTotals?.items?.length > 0 && appliedCoupon ? serverTotals.discount : couponDiscount;

  const activePincode =
    useCustomAddress || addresses.length === 0
      ? customAddress.pincode
      : addresses.find((a) => a._id === selectedAddressId)?.pincode || '';

  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt') || sessionStorage.getItem('freshfruit_jwt');
    if (!token || subtotal <= 0) {
      setDeliveryQuote(null);
      return;
    }
    customerApi
      .getDeliveryFeeQuote({ subtotal, pincode: activePincode, deliverySlot })
      .then((q) => {
        if (q && typeof q.deliveryFee === 'number') setDeliveryQuote(q);
      })
      .catch(() => {});
  }, [subtotal, activePincode, deliverySlot]);

  const fallbackFee = subtotal >= 500 || subtotal === 0 ? 0 : 40 + (deliverySlot === 'morning' ? 10 : 0);
  const deliveryCharge = deliveryQuote ? deliveryQuote.deliveryFee : fallbackFee;
  const grandTotal = Math.max(0, subtotal - effectiveDiscount + deliveryCharge);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponError('');
    try {
      const res = await customerApi.validateCoupon(couponCode, subtotal);
      setCouponDiscount(res.discount || 0);
      setAppliedCoupon(res.code || couponCode.toUpperCase());
    } catch (err) {
      setCouponError(err.message || 'Invalid coupon code');
      setCouponDiscount(0);
      setAppliedCoupon('');
    }
  };

  const validateSelectedAddress = (addr) => {
    if (!addr) return 'Please select or enter a delivery address.';
    if (!addr.recipientName || addr.recipientName.trim().length < 2) return 'Recipient name is required.';
    if (!addr.phone || !/^\+?[0-9][0-9\s-]{8,16}[0-9]$/.test(addr.phone.trim())) return 'Valid delivery phone number is required.';
    if (!addr.street || addr.street.trim().length < 5) return 'Street address (min 5 chars) is required.';
    if (!addr.city || addr.city.trim().length < 2) return 'Delivery city is required.';
    if (!addr.state || addr.state.trim().length < 2) return 'Delivery state is required.';
    if (!addr.pincode || !/^[A-Za-z0-9\s-]{4,10}$/.test(addr.pincode.trim())) return 'Valid 4–10 char pincode is required.';
    return null;
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) return;
    setCheckoutError('');

    const selectedAddr = useCustomAddress || addresses.length === 0
      ? customAddress
      : addresses.find((a) => a._id === selectedAddressId);

    const addrErr = validateSelectedAddress(selectedAddr);
    if (addrErr) {
      setCheckoutError(addrErr);
      return;
    }

    setIsSubmitting(true);
    try {
      const orderData = {
        items: cartItems.map((item) => ({
          productId: item.productId || item.id || item._id,
          productName: item.name,
          unitPrice: item.discountPrice || item.price,
          unit: item.unit || 'kg',
          quantity: item.quantity || 1,
        })),
        deliveryAddress: {
          label: selectedAddr.label || 'Home',
          recipientName: selectedAddr.recipientName.trim(),
          phone: selectedAddr.phone.trim(),
          street: selectedAddr.street.trim(),
          city: selectedAddr.city.trim(),
          state: selectedAddr.state.trim(),
          pincode: selectedAddr.pincode.trim(),
          landmark: selectedAddr.landmark?.trim() || '',
        },
        paymentMethod,
        deliverySlot,
        couponCode: appliedCoupon,
        notes: deliveryNotes.trim(),
      };

      const created = await customerApi.createOrder(orderData);
      setOrderCompleted(created);
      if (onOrderSuccess) onOrderSuccess(created);
    } catch (err) {
      setCheckoutError(err.message || 'Failed to place order');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (orderCompleted) {
    return (
      <div className="bg-white rounded-3xl border border-stone-200/80 p-8 sm:p-12 text-center max-w-lg mx-auto space-y-5 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto ring-8 ring-emerald-50">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-stone-900">Order Placed Successfully!</h2>
          <p className="text-xs text-stone-500 mt-1">
            Order <span className="font-bold text-[#0a3d24]">#{orderCompleted.orderNumber}</span> has been confirmed with our farm partner.
          </p>
        </div>

        <div className="bg-[#f4f8f5] rounded-2xl p-4 text-xs space-y-1 text-left border border-emerald-100">
          <div className="flex justify-between">
            <span className="text-stone-500">Total Amount:</span>
            <span className="font-black text-[#0a3d24]">₹{orderCompleted.totalAmount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Payment Mode:</span>
            <span className="font-bold uppercase text-stone-800">{orderCompleted.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Estimated Delivery:</span>
            <span className="font-bold text-emerald-800">Within 24–48 Hours</span>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={() => onNavigateTab('orders')}
            className="flex-1 py-3 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition cursor-pointer"
          >
            Track in My Orders
          </button>
          <button
            onClick={() => {
              setOrderCompleted(null);
              onNavigateTab('shop');
            }}
            className="flex-1 py-3 rounded-xl border border-stone-200 text-stone-700 text-xs font-bold hover:bg-stone-50 transition cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm">
        <h2 className="text-xl font-black text-stone-900">Shopping Cart & Checkout</h2>
        <p className="text-xs text-stone-500">Review selected produce and confirm delivery</p>
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-stone-800">Your Basket is Empty</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Add fresh fruits, seasonal apples, and organic vegetables directly from farm orchards.
          </p>
          <button
            onClick={() => onNavigateTab('shop')}
            className="px-6 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition"
          >
            Shop Farm Produce
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Items List (7/12) */}
          <div className="lg:col-span-7 space-y-4">
            {hasStockIssues && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 text-xs font-bold">
                Some items exceed available farm stock or are sold out. Adjust quantities before checkout.
              </div>
            )}
            {priceChanges.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs font-bold">
                Live farm prices updated for: {priceChanges.map((p) => `${p.name} (₹${p.previousPrice} → ₹${p.currentPrice})`).join(', ')}
              </div>
            )}
            <div className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-3 shadow-sm divide-y divide-stone-100">
              {cartItems.map((item) => {
                const id = item.productId || item.id || item._id;
                const price = item.discountPrice || item.price || 100;
                const available = typeof item.inStock === 'number' ? item.inStock : item.stock ?? 50;
                const isOutOfStock = available <= 0;
                const exceedsStock = !isOutOfStock && (item.quantity || 1) > available;
                const img =
                  item.image ||
                  item.images?.[0]?.url ||
                  'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=200&auto=format&fit=crop&q=80';

                return (
                  <div key={id} className="pt-3 first:pt-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={img}
                        alt={item.name}
                        className="w-14 h-14 rounded-2xl object-cover border border-stone-200 shrink-0"
                      />
                      <div className="space-y-0.5">
                        <h4 className="text-xs sm:text-sm font-bold text-stone-900 line-clamp-1">
                          {item.name}
                        </h4>
                        <p className="text-[11px] font-bold text-[#0a3d24]">
                          ₹{price} <span className="text-[10px] text-stone-400 font-normal">/{item.unit || 'kg'}</span>
                        </p>
                        {(isOutOfStock || exceedsStock) && (
                          <p className="text-[10px] font-bold text-rose-600">
                            {isOutOfStock ? 'Out of stock' : `Only ${available} available in stock`}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-1.5 bg-stone-100 rounded-xl p-1">
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(id, -1)}
                          disabled={(item.quantity || 1) <= 1}
                          title={(item.quantity || 1) <= 1 ? 'Minimum quantity is 1' : 'Decrease quantity'}
                          className="w-6 h-6 rounded-lg bg-white text-stone-700 flex items-center justify-center hover:bg-stone-200 disabled:opacity-40 transition cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold px-2">{item.quantity || 1}</span>
                        <button
                          onClick={() => onUpdateQuantity && onUpdateQuantity(id, 1)}
                          disabled={(item.quantity || 1) >= Math.min(50, available)}
                          title={(item.quantity || 1) >= available ? `Only ${available} in stock` : 'Increase quantity'}
                          className="w-6 h-6 rounded-lg bg-white text-stone-700 flex items-center justify-center hover:bg-stone-200 disabled:opacity-40 transition cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem && onRemoveItem(id)}
                        className="text-stone-400 hover:text-rose-500 p-1 cursor-pointer transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Address Selection */}
            <div className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-sm font-bold text-stone-900">Delivery Address</h3>
                </div>
                <button
                  onClick={() => onNavigateTab('addresses')}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Manage
                </button>
              </div>

              {addresses.length === 0 || useCustomAddress ? (
                <div className="space-y-2.5 text-xs">
                  {addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUseCustomAddress(false)}
                      className="text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      ← Use saved address
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Recipient Name *"
                      value={customAddress.recipientName}
                      onChange={(e) => setCustomAddress((a) => ({ ...a, recipientName: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number *"
                      value={customAddress.phone}
                      onChange={(e) => setCustomAddress((a) => ({ ...a, phone: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Street Address *"
                    value={customAddress.street}
                    onChange={(e) => setCustomAddress((a) => ({ ...a, street: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="City *"
                      value={customAddress.city}
                      onChange={(e) => setCustomAddress((a) => ({ ...a, city: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                    <input
                      type="text"
                      placeholder="State *"
                      value={customAddress.state}
                      onChange={(e) => setCustomAddress((a) => ({ ...a, state: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                    <input
                      type="text"
                      placeholder="Pincode *"
                      value={customAddress.pincode}
                      onChange={(e) => setCustomAddress((a) => ({ ...a, pincode: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {addresses.map((a) => (
                    <label
                      key={a._id}
                      className={`block p-3 rounded-2xl border text-xs cursor-pointer transition ${
                        selectedAddressId === a._id
                          ? 'border-emerald-600 bg-emerald-50/50'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={selectedAddressId === a._id}
                        onChange={() => setSelectedAddressId(a._id)}
                        className="sr-only"
                      />
                      <div className="flex justify-between items-center font-bold text-stone-900">
                        <span>{a.label} ({a.recipientName})</span>
                        {a.isDefault ? (
                          <span className="text-[10px] text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            Default
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleSetDefaultAddress(e, a._id)}
                            className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                          >
                            Make Default
                          </button>
                        )}
                      </div>
                      <p className="text-stone-500 mt-0.5">
                        {a.street}, {a.city}, {a.state} - {a.pincode}
                      </p>
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => setUseCustomAddress(true)}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer pt-1"
                  >
                    + Deliver to a different address
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-100 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">Delivery Slot</label>
                  <select
                    value={deliverySlot}
                    onChange={(e) => setDeliverySlot(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  >
                    <option value="anytime">Anytime</option>
                    <option value="morning">Morning (7–11 AM)</option>
                    <option value="afternoon">Afternoon (12–4 PM)</option>
                    <option value="evening">Evening (5–9 PM)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">Delivery Notes</label>
                  <input
                    type="text"
                    maxLength={300}
                    placeholder="Gate code, call on arrival..."
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method Selection */}
            <div className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-3 shadow-sm">
              <h3 className="text-sm font-bold text-stone-900">Payment Option</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-3 rounded-2xl border flex items-center gap-3 transition cursor-pointer text-left ${
                    paymentMethod === 'cod'
                      ? 'border-emerald-600 bg-emerald-50/50 text-[#0a3d24]'
                      : 'border-stone-200 hover:bg-stone-50 text-stone-700'
                  }`}
                >
                  <Banknote className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold">Cash on Delivery</p>
                    <p className="text-[10px] text-stone-500">Pay when fresh at door</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay')}
                  className={`p-3 rounded-2xl border flex items-center gap-3 transition cursor-pointer text-left ${
                    paymentMethod === 'razorpay'
                      ? 'border-emerald-600 bg-emerald-50/50 text-[#0a3d24]'
                      : 'border-stone-200 hover:bg-stone-50 text-stone-700'
                  }`}
                >
                  <CreditCard className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold">UPI / Cards</p>
                    <p className="text-[10px] text-stone-500">Instant instant payment</p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Checkout Summary (5/12) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4 shadow-sm">
              <h3 className="text-base font-bold text-stone-900">Order Summary</h3>

              {/* Coupon Input */}
              <div className="space-y-1">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Coupon (e.g. FRESH30)"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <button
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="text-[11px] font-bold text-emerald-700">
                    ✓ Coupon {appliedCoupon} applied (-₹{couponDiscount})
                  </p>
                )}
                {couponError && (
                  <p className="text-[11px] font-bold text-rose-600">{couponError}</p>
                )}
              </div>

              {/* Pricing breakdown */}
              <div className="space-y-2 text-xs border-t border-stone-100 pt-4">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal ({cartItems.length} items):</span>
                  <span className="font-bold text-stone-900">₹{subtotal}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Coupon Discount:</span>
                    <span>-₹{couponDiscount}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>
                    Delivery Charge
                    {deliveryQuote?.zoneLabel ? ` (${deliveryQuote.zoneLabel})` : ''}:
                  </span>
                  <span>{deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}</span>
                </div>
                {deliveryCharge > 0 && (
                  <p className="text-[10px] text-emerald-700">
                    Add ₹{deliveryQuote?.amountToFreeDelivery ?? Math.max(0, 500 - subtotal)} more for FREE delivery!
                  </p>
                )}
                <div className="flex justify-between text-base font-black text-stone-900 border-t border-stone-100 pt-3">
                  <span>Total Amount:</span>
                  <span className="text-xl text-[#0a3d24]">₹{grandTotal}</span>
                </div>
              </div>

              {checkoutError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {checkoutError}
                </div>
              )}

              {/* Place Order CTA */}
              <button
                onClick={handlePlaceOrder}
                disabled={isSubmitting || hasStockIssues}
                className="w-full py-3.5 rounded-2xl bg-[#0a3d24] hover:bg-[#072c1a] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {hasStockIssues
                    ? 'Resolve Stock Issues First'
                    : isSubmitting
                    ? 'Placing Order...'
                    : 'Confirm & Place Order'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-center gap-2 text-[10px] text-stone-400 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>100% Secure Checkout with FreshFruit Guarantee</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
