import React, { useState, useEffect } from 'react';
import { MapPin, Plus, Edit2, Trash2, Home, Briefcase, X, Search } from 'lucide-react';
import { customerApi } from '../../services/customerApi';

export default function AddressesView() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [filterLabel, setFilterLabel] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [banner, setBanner] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [formData, setFormData] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    street: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  });

  const fetchAddresses = async () => {
    setLoading(true);
    try {
      const data = await customerApi.getAddresses();
      setAddresses(data || []);
    } catch (err) {
      console.error('Failed to fetch addresses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  const handleOpenAdd = () => {
    setEditingAddress(null);
    setFormErrors({});
    setFormData({
      label: 'Home',
      recipientName: '',
      phone: '',
      street: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      isDefault: addresses.length === 0,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (addr) => {
    setEditingAddress(addr);
    setFormErrors({});
    setFormData({
      label: addr.label || 'Home',
      recipientName: addr.recipientName || '',
      phone: addr.phone || '',
      street: addr.street || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      isDefault: addr.isDefault || false,
    });
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errs = {};
    if (formData.recipientName.trim().length < 2) errs.recipientName = 'Enter recipient name (min 2 chars)';
    if (!/^\+?[0-9][0-9\s-]{8,16}[0-9]$/.test(formData.phone.trim())) errs.phone = 'Enter valid phone (10–18 digits)';
    if (formData.street.trim().length < 5) errs.street = 'Street address must be at least 5 chars';
    if (formData.city.trim().length < 2) errs.city = 'City is required';
    if (formData.state.trim().length < 2) errs.state = 'State is required';
    if (!/^[A-Za-z0-9\s-]{4,10}$/.test(formData.pincode.trim())) errs.pincode = 'Valid 4–10 char pincode required';
    return errs;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    try {
      const payload = {
        ...formData,
        recipientName: formData.recipientName.trim(),
        phone: formData.phone.trim(),
        street: formData.street.trim(),
        landmark: formData.landmark.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
      };
      if (editingAddress) {
        await customerApi.updateAddress(editingAddress._id, payload);
        setBanner({ type: 'success', text: 'Address updated successfully.' });
      } else {
        await customerApi.addAddress(payload);
        setBanner({ type: 'success', text: 'New address saved to your address book.' });
      }
      setIsModalOpen(false);
      await fetchAddresses();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to save address' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      await customerApi.deleteAddress(id);
      setBanner({ type: 'success', text: 'Address removed.' });
      await fetchAddresses();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to delete address' });
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await customerApi.setDefaultAddress(id);
      setBanner({ type: 'success', text: 'Default delivery address updated.' });
      await fetchAddresses();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to set default address' });
    }
  };

  const filteredAddresses = addresses.filter((addr) => {
    const matchesLabel = filterLabel === 'All' || addr.label === filterLabel;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      [addr.recipientName, addr.street, addr.city, addr.pincode, addr.landmark]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q));
    return matchesLabel && matchesQuery;
  });

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-700" />
            <h2 className="text-xl font-black text-stone-900">Delivery Addresses</h2>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Manage your doorstep drop-off destinations ({addresses.length}/10 saved)
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={addresses.length >= 10}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] disabled:opacity-50 transition cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Address</span>
        </button>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {addresses.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {['All', 'Home', 'Work', 'Other'].map((lbl) => (
              <button
                key={lbl}
                onClick={() => setFilterLabel(lbl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  filterLabel === lbl
                    ? 'bg-[#0a3d24] text-white'
                    : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city, street, pincode..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white rounded-3xl border border-stone-200 p-6 animate-pulse h-36" />
          ))}
        </div>
      ) : addresses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3">
          <p className="text-3xl">🏡</p>
          <h3 className="text-lg font-bold text-stone-800">No Addresses Saved Yet</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Add your residential or workplace address for instant 1-click doorstep delivery.
          </p>
          <button
            onClick={handleOpenAdd}
            className="px-6 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition"
          >
            Add Address Now
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAddresses.map((addr) => (
            <div
              key={addr._id}
              className={`bg-white rounded-3xl border p-5 space-y-3 shadow-xs relative transition ${
                addr.isDefault ? 'border-emerald-500 bg-emerald-50/20' : 'border-stone-200/80 hover:border-stone-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
                    {addr.label === 'Work' ? <Briefcase className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                  </span>
                  <span className="font-black text-stone-900 text-sm">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      Default
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(addr)}
                    className="p-1.5 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(addr._id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-xs space-y-1 text-stone-600">
                <p className="font-bold text-stone-900">{addr.recipientName}</p>
                <p>{addr.street}</p>
                {addr.landmark && <p className="text-stone-500">Landmark: {addr.landmark}</p>}
                <p>
                  {addr.city}, {addr.state} - {addr.pincode}
                </p>
                <p className="text-[11px] text-stone-400">Phone: {addr.phone}</p>
              </div>

              {!addr.isDefault && (
                <button
                  onClick={() => handleSetDefault(addr._id)}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition cursor-pointer pt-2"
                >
                  Set as Default Address
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Address Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black text-stone-900">
              {editingAddress ? 'Edit Address' : 'Add New Address'}
            </h3>

            <form onSubmit={handleSave} noValidate className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Address Type / Label
                </label>
                <select
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.recipientName}
                    onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  {formErrors.recipientName && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.recipientName}</p>}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  {formErrors.phone && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.phone}</p>}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                />
                {formErrors.street && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.street}</p>}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={formData.landmark}
                  onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                  placeholder="Near park, metro station, etc."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  {formErrors.city && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.city}</p>}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">State</label>
                  <input
                    type="text"
                    required
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  {formErrors.state && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.state}</p>}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    required
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:border-emerald-600"
                  />
                  {formErrors.pincode && <p className="text-[10px] text-rose-600 mt-0.5">{formErrors.pincode}</p>}
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isDef"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="isDef" className="text-stone-700 font-medium cursor-pointer">
                  Make this my default shipping address
                </label>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-bold hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0a3d24] text-white font-bold hover:bg-[#072c1a] cursor-pointer"
                >
                  Save Address
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
