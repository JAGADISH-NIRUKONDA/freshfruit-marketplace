import React, { useState, useEffect } from 'react';
import { Bell, CheckCheck, Truck, Tag, Shield, Sliders, Save } from 'lucide-react';
import { customerApi } from '../../services/customerApi';

export default function NotificationsView() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState({
    orderUpdates: true,
    promotionsAndOffers: true,
    priceDropsAndRestocks: true,
    emailAlerts: true,
    smsAlerts: false,
    pushAlerts: true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefMessage, setPrefMessage] = useState(null);

  const fetchNotifs = async (filterType = activeFilter) => {
    setLoading(true);
    try {
      const data = await customerApi.getNotifications(filterType);
      setNotifications(data || []);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifs(activeFilter);
  }, [activeFilter]);

  useEffect(() => {
    customerApi
      .getNotificationPreferences()
      .then((data) => {
        if (data) setPrefs((p) => ({ ...p, ...data }));
      })
      .catch(() => {});
  }, []);

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefMessage(null);
    try {
      const updated = await customerApi.updateNotificationPreferences(prefs);
      if (updated) setPrefs((p) => ({ ...p, ...updated }));
      setPrefMessage({ type: 'success', text: 'Notification preferences saved.' });
    } catch (err) {
      setPrefMessage({ type: 'error', text: err.message || 'Failed to save preferences' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await customerApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleMarkSingle = async (id) => {
    try {
      await customerApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true, isRead: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'order':
        return <Truck className="w-4 h-4 text-emerald-700" />;
      case 'offer':
        return <Tag className="w-4 h-4 text-orange-600" />;
      default:
        return <Shield className="w-4 h-4 text-blue-600" />;
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-emerald-700" />
            <h2 className="text-xl font-black text-stone-900">Notifications</h2>
            {notifications.filter((n) => !(n.read || n.isRead)).length > 0 && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500 text-white">
                {notifications.filter((n) => !(n.read || n.isRead)).length} unread
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Stay informed with real-time delivery and order tracking updates
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPrefs((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 transition cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-[#0a3d24]" />
            <span>{showPrefs ? 'Hide Preferences' : 'Preferences'}</span>
          </button>
          <button
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 transition cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mark all as read</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All' },
          { id: 'order', label: 'Order Updates' },
          { id: 'promotion', label: 'Offers & Deals' },
          { id: 'system', label: 'System' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
              activeFilter === tab.id
                ? 'bg-[#0a3d24] text-white'
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {showPrefs && (
        <form
          onSubmit={handleSavePrefs}
          className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <h3 className="text-sm font-black text-stone-900">Notification Preferences</h3>
            <span className="text-[11px] text-stone-400">Choose topics & delivery channels</span>
          </div>

          {prefMessage && (
            <div
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                prefMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {prefMessage.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <p className="font-bold text-stone-700">Notification Topics</p>
              {[
                ['orderUpdates', 'Order status & delivery tracking alerts'],
                ['promotionsAndOffers', 'Seasonal farm deals & coupon offers'],
                ['priceDropsAndRestocks', 'Wishlist price drops & fresh restocks'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    className="rounded border-stone-300 text-emerald-700"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2">
              <p className="font-bold text-stone-700">Channels</p>
              {[
                ['emailAlerts', 'Email notifications'],
                ['smsAlerts', 'SMS alerts for out-for-delivery'],
                ['pushAlerts', 'In-app / browser push notifications'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    className="rounded border-stone-300 text-emerald-700"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPrefs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-60 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingPrefs ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-3xl border border-stone-200 p-5 animate-pulse h-20" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3">
          <p className="text-3xl">🔔</p>
          <h3 className="text-lg font-bold text-stone-800">No New Notifications</h3>
          <p className="text-xs text-stone-500">You're completely up to date!</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-stone-200/80 divide-y divide-stone-100 shadow-sm overflow-hidden">
          {notifications.map((n) => {
            const isRead = n.read || n.isRead;
            return (
              <div
                key={n._id}
                onClick={() => !isRead && handleMarkSingle(n._id)}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition cursor-pointer ${
                  isRead ? 'bg-white hover:bg-stone-50/50' : 'bg-emerald-50/30 hover:bg-emerald-50/60'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-stone-900">{n.title}</h4>
                      {!isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                      )}
                    </div>
                    <p className="text-xs text-stone-600">{n.message}</p>
                    <p className="text-[10px] text-stone-400 pt-0.5">
                      {new Date(n.createdAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
