import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  Filter,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  RotateCcw,
  MapPin,
  ChevronRight,
  X,
} from 'lucide-react';
import { customerApi } from '../../services/customerApi';

export default function MyOrdersView({ onReorder, onNavigateTab }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [period, setPeriod] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [summary, setSummary] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingDetails, setTrackingDetails] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake');
  const [cancelNote, setCancelNote] = useState('');
  const [returnTargetOrder, setReturnTargetOrder] = useState(null);
  const [returnForm, setReturnForm] = useState({
    reason: 'Damaged or bruised produce',
    resolution: 'refund',
    note: '',
  });
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [orderBanner, setOrderBanner] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await customerApi.getOrders({
        status: activeTab === 'all' ? undefined : activeTab,
        search: searchQuery,
        sort: sortBy,
        period,
        page,
        limit: 8,
      });
      setOrders(data?.orders || []);
      if (data?.pagination) setPagination(data.pagination);
      if (data?.summary) setSummary(data.summary);
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchQuery, sortBy, period]);

  useEffect(() => {
    fetchOrders();
  }, [activeTab, searchQuery, sortBy, period, page]);

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTargetOrder) return;
    setCancellingId(cancelTargetOrder._id);
    setOrderBanner(null);
    try {
      const updated = await customerApi.cancelOrder(cancelTargetOrder._id, cancelReason, cancelNote);
      setCancelTargetOrder(null);
      setCancelNote('');
      setOrderBanner({
        type: 'success',
        text: `Order #${cancelTargetOrder.orderNumber} cancelled.${updated?.paymentStatus === 'refunded' ? ' Refund initiated.' : ''}`,
      });
      await fetchOrders();
    } catch (err) {
      setOrderBanner({ type: 'error', text: err.message || 'Failed to cancel order' });
    } finally {
      setCancellingId(null);
    }
  };

  const handleOpenTracking = async (order) => {
    setSelectedOrder(order);
    setTrackingDetails(null);
    setIsTrackingOpen(true);
    if (!/^[0-9a-fA-F]{24}$/.test(String(order._id || ''))) return;
    setTrackingLoading(true);
    try {
      const res = await customerApi.getOrderTracking(order._id);
      if (res) setTrackingDetails(res);
    } catch {
      // Fallback to local order status/events
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!returnTargetOrder) return;
    setSubmittingReturn(true);
    setOrderBanner(null);
    try {
      await customerApi.requestReturnRefund(returnTargetOrder._id, returnForm);
      setOrderBanner({
        type: 'success',
        text: `Return/${returnForm.resolution} request submitted for Order #${returnTargetOrder.orderNumber}.`,
      });
      setReturnTargetOrder(null);
      setReturnForm({ reason: 'Damaged or bruised produce', resolution: 'refund', note: '' });
      await fetchOrders();
    } catch (err) {
      setOrderBanner({ type: 'error', text: err.message || 'Failed to submit return request' });
    } finally {
      setSubmittingReturn(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            <span>Delivered</span>
          </span>
        );
      case 'in_transit':
      case 'dispatched':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
            <Truck className="w-3 h-3" />
            <span>In Transit</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
            <XCircle className="w-3 h-3" />
            <span>Cancelled</span>
          </span>
        );
      case 'returned':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
            <RotateCcw className="w-3 h-3" />
            <span>Return / Refund Requested</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
            <Clock className="w-3 h-3" />
            <span>Processing</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header Bar */}
      <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-stone-900">My Orders</h2>
            <p className="text-xs text-stone-500">
              Track farm-to-table deliveries and past harvest purchases
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by order # or item..."
                className="w-full pl-10 pr-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs focus:outline-none focus:border-emerald-600 focus:bg-white transition"
              />
            </div>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="all">All Time</option>
              <option value="30d">Last 30 Days</option>
              <option value="6m">Last 6 Months</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </div>
        </div>

        {summary && (
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="rounded-2xl bg-[#f4f8f5] px-4 py-2.5 border border-emerald-100">
              <p className="text-[10px] font-bold uppercase text-stone-500">Total Orders</p>
              <p className="text-base font-black text-stone-900">{summary.totalOrders}</p>
            </div>
            <div className="rounded-2xl bg-[#f4f8f5] px-4 py-2.5 border border-emerald-100">
              <p className="text-[10px] font-bold uppercase text-stone-500">Delivered</p>
              <p className="text-base font-black text-emerald-700">{summary.delivered}</p>
            </div>
            <div className="rounded-2xl bg-[#f4f8f5] px-4 py-2.5 border border-emerald-100">
              <p className="text-[10px] font-bold uppercase text-stone-500">Total Spent</p>
              <p className="text-base font-black text-[#0a3d24]">₹{summary.totalSpent}</p>
            </div>
          </div>
        )}

        {/* Tab Filters */}
        <div className="flex items-center gap-2 border-b border-stone-100 pb-2">
          {[
            { id: 'all', label: 'All Orders' },
            { id: 'active', label: 'Active & In Transit' },
            { id: 'delivered', label: 'Delivered' },
            { id: 'cancelled', label: 'Cancelled' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0a3d24] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {orderBanner && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between ${
            orderBanner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          <span>{orderBanner.text}</span>
          <button onClick={() => setOrderBanner(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-3xl border border-stone-200 p-6 animate-pulse space-y-3"
            >
              <div className="h-4 bg-stone-100 rounded-md w-1/4" />
              <div className="h-10 bg-stone-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3">
          <p className="text-4xl">📦</p>
          <h3 className="text-lg font-bold text-stone-800">No Orders in this Status</h3>
          <p className="text-xs text-stone-500">
            You don't have any orders matching your current filter.
          </p>
          <button
            onClick={() => onNavigateTab('shop')}
            className="px-6 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition"
          >
            Explore Fresh Harvests
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const canCancel = ['pending', 'processing', 'accepted'].includes(order.status);
            return (
              <div
                key={order._id || order.orderNumber}
                className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm hover:border-emerald-200 transition"
              >
                {/* Header row: Order #, Date, Status */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-stone-900">
                        Order #{order.orderNumber}
                      </span>
                      {getStatusBadge(order.status)}
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Placed on {new Date(order.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-stone-500">Total Amount:</span>
                    <p className="text-base font-black text-[#0a3d24]">
                      ₹{order.totalAmount}
                    </p>
                  </div>
                </div>

                {/* Items preview */}
                <div className="py-4 space-y-2.5">
                  {order.items?.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-sm">
                          🍏
                        </div>
                        <div>
                          <p className="font-bold text-stone-800">{item.productName}</p>
                          <p className="text-[10px] text-stone-400">
                            Qty: {item.quantity} {item.unit || 'kg'} × ₹{item.unitPrice}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-stone-900">₹{item.subtotal}</span>
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-100">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenTracking(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Track Order</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedOrder(order);
                        setIsInvoiceOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold transition cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Invoice</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {canCancel && (
                      <button
                        onClick={() => {
                          setCancelTargetOrder(order);
                          setCancelReason('Ordered by mistake');
                          setCancelNote('');
                        }}
                        disabled={cancellingId === order._id}
                        className="px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        {cancellingId === order._id ? 'Cancelling...' : 'Cancel Order'}
                      </button>
                    )}

                    {order.status === 'delivered' && (
                      <button
                        onClick={() => {
                          setReturnTargetOrder(order);
                          setReturnForm({ reason: 'Damaged or bruised produce', resolution: 'refund', note: '' });
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-amber-200 text-amber-700 hover:bg-amber-50 text-xs font-bold transition cursor-pointer"
                      >
                        Return / Refund
                      </button>
                    )}

                    <button
                      onClick={() => onReorder && onReorder(order)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#0a3d24] hover:bg-[#072c1a] text-white text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reorder</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && pagination.pages > 1 && (
        <div className="bg-white rounded-2xl border border-stone-200/80 px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-stone-500 font-semibold">
            Page {pagination.page} of {pagination.pages} ({pagination.total} orders)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-stone-200 font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-stone-200 font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* RETURN & REFUND REQUEST MODAL */}
      {returnTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmReturn}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setReturnTargetOrder(null)}
              className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest">
                Freshness Guarantee · Return & Refund
              </span>
              <h3 className="text-lg font-black text-stone-900">
                Order #{returnTargetOrder.orderNumber}
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Eligible refund amount: <span className="font-bold text-[#0a3d24]">₹{returnTargetOrder.totalAmount}</span>
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-bold text-stone-700">Issue / Reason *</label>
              <select
                value={returnForm.reason}
                onChange={(e) => setReturnForm((f) => ({ ...f, reason: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:border-emerald-600"
              >
                <option value="Damaged or bruised produce">Damaged or bruised produce</option>
                <option value="Spoiled or overripe upon delivery">Spoiled or overripe upon delivery</option>
                <option value="Missing or incorrect item">Missing or incorrect item</option>
                <option value="Quality below expectations">Quality below expectations</option>
              </select>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-bold text-stone-700">Preferred Resolution</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'refund', label: 'Full Refund' },
                  { id: 'replacement', label: 'Fresh Replacement' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReturnForm((f) => ({ ...f, resolution: opt.id }))}
                    className={`py-2 rounded-xl border font-bold cursor-pointer transition ${
                      returnForm.resolution === opt.id
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-bold text-stone-700">Details (Optional)</label>
              <textarea
                rows={2}
                maxLength={400}
                value={returnForm.note}
                onChange={(e) => setReturnForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Describe affected items or quantity..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReturnTargetOrder(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn}
                className="flex-1 py-2.5 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-60 cursor-pointer"
              >
                {submittingReturn ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CANCELLATION REQUEST MODAL */}
      {cancelTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setCancelTargetOrder(null)}
              className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="text-[10px] font-bold text-rose-600 uppercase tracking-widest">
                Order Cancellation Request
              </span>
              <h3 className="text-lg font-black text-stone-900">
                Cancel Order #{cancelTargetOrder.orderNumber}
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Prepaid orders are automatically refunded within 2–3 business days.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold text-stone-700">Reason for cancellation *</label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:border-rose-500"
              >
                <option value="Ordered by mistake">Ordered by mistake</option>
                <option value="Delivery taking longer than expected">Delivery taking longer than expected</option>
                <option value="Need to change delivery address">Need to change delivery address</option>
                <option value="Changed items or quantity">Changed items or quantity</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-bold text-stone-700">Additional Notes (Optional)</label>
              <textarea
                rows={2}
                maxLength={300}
                value={cancelNote}
                onChange={(e) => setCancelNote(e.target.value)}
                placeholder="Any extra details for the farm or support team..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTargetOrder(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="submit"
                disabled={cancellingId === cancelTargetOrder._id}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {cancellingId === cancelTargetOrder._id ? 'Submitting...' : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TRACKING MODAL */}
      {isTrackingOpen && selectedOrder && (() => {
        const stagesOrder = ['pending', 'packed', 'dispatched', 'in_transit', 'delivered'];
        const curStatus = (trackingDetails?.status || selectedOrder.status || 'pending').toLowerCase();
        const curIdx = Math.max(0, stagesOrder.indexOf(curStatus === 'processing' || curStatus === 'accepted' ? 'packed' : curStatus));
        const isCancelled = trackingDetails?.isCancelled ?? curStatus === 'cancelled';
        const steps = trackingDetails?.steps || [
          { key: 'pending', title: 'Order Placed & Confirmed', done: !isCancelled && curIdx >= 0, current: !isCancelled && curIdx === 0, timestamp: selectedOrder.createdAt },
          { key: 'packed', title: 'Harvested & Packed at Farm', done: !isCancelled && curIdx >= 1, current: !isCancelled && curIdx === 1 },
          { key: 'dispatched', title: 'Dispatched via Cold-Chain', done: !isCancelled && curIdx >= 2, current: !isCancelled && curIdx === 2 },
          { key: 'in_transit', title: 'Out for Doorstep Delivery', done: !isCancelled && curIdx >= 3, current: !isCancelled && curIdx === 3 },
          { key: 'delivered', title: 'Delivered Fresh', done: !isCancelled && curIdx >= 4, current: false },
        ];
        const progress = trackingDetails?.progressPercent ?? (isCancelled ? 0 : Math.round(((curIdx + 1) / 5) * 100));

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button
                onClick={() => setIsTrackingOpen(false)}
                className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div>
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest">
                  Real-Time Delivery Tracking
                </span>
                <h3 className="text-xl font-black text-stone-900">
                  Order #{selectedOrder.orderNumber}
                </h3>
                {!isCancelled && (
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-stone-600">
                      <span>{trackingDetails?.currentStageTitle || 'In Progress'}</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {trackingLoading ? (
                <p className="text-xs text-stone-500">Refreshing live courier status...</p>
              ) : isCancelled ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-bold">
                  This order was cancelled.
                </div>
              ) : null}

              {/* Timeline */}
              <div className="space-y-4 pl-4 relative">
                <div className="absolute left-[23px] top-3 bottom-3 w-0.5 bg-stone-200" />
                {steps.map((step, idx) => (
                  <div key={step.key || idx} className="relative flex items-start gap-4 z-10">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        step.done
                          ? 'bg-emerald-600 text-white'
                          : step.current
                          ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 animate-pulse'
                          : 'bg-stone-200 text-stone-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className={`text-xs font-bold ${step.done || step.current ? 'text-stone-900' : 'text-stone-400'}`}>
                        {step.title}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        {step.timestamp
                          ? new Date(step.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : step.done
                          ? 'Completed'
                          : 'Pending'}
                      </p>
                      {step.note && <p className="text-[10px] text-stone-400">{step.note}</p>}
                    </div>
                  </div>
                ))}
              </div>

              {(trackingDetails?.courier || selectedOrder.deliveryAddress) && (
                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80 space-y-2 text-xs">
                  {trackingDetails?.courier && (
                    <p className="font-bold text-stone-800">
                      Delivery Partner: {trackingDetails.courier.name}{' '}
                      {trackingDetails.courier.phone ? `(${trackingDetails.courier.phone})` : ''}
                    </p>
                  )}
                  {selectedOrder.deliveryAddress && (
                    <p className="text-stone-600 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      <span>
                        {selectedOrder.deliveryAddress.recipientName} — {selectedOrder.deliveryAddress.street},{' '}
                        {selectedOrder.deliveryAddress.city}, {selectedOrder.deliveryAddress.pincode}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div className="bg-emerald-50 rounded-2xl p-4 flex items-center gap-3">
                <Truck className="w-5 h-5 text-emerald-700 shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-900">100% Guaranteed Freshness</p>
                  <p className="text-emerald-700 text-[11px]">
                    All items transported inside eco-insulated cold packaging.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* INVOICE PREVIEW MODAL */}
      {isInvoiceOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-6 shadow-2xl relative">
            <button
              onClick={() => setIsInvoiceOpen(false)}
              className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b border-stone-200 pb-4">
              <h3 className="text-xl font-black text-[#0a3d24]">FreshFruit Market</h3>
              <p className="text-xs text-stone-500">Official Tax Invoice & Receipt</p>
              <div className="mt-2 text-xs flex justify-between">
                <span>Invoice: #INV-{selectedOrder.orderNumber}</span>
                <span>Date: {new Date(selectedOrder.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Items */}
            <div className="divide-y divide-stone-100 text-xs">
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="py-2 flex justify-between">
                  <span>
                    {item.productName} ({item.quantity} {item.unit || 'kg'})
                  </span>
                  <span className="font-bold">₹{item.subtotal}</span>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div className="space-y-1 text-xs border-t border-stone-200 pt-3">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal:</span>
                <span>₹{selectedOrder.subtotal}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Discount / Coupon:</span>
                <span>-₹{selectedOrder.discount || 0}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Delivery:</span>
                <span>₹{selectedOrder.deliveryCharge || 0}</span>
              </div>
              <div className="flex justify-between text-sm font-black text-stone-900 border-t border-stone-200 pt-2">
                <span>Total Paid:</span>
                <span className="text-[#0a3d24]">₹{selectedOrder.totalAmount}</span>
              </div>
            </div>

            <button
              onClick={() => {
                window.print();
              }}
              className="w-full py-2.5 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition cursor-pointer"
            >
              Print / Save Invoice
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
