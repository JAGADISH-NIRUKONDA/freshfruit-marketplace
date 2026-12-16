import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Camera, Save, CheckCircle2, AlertCircle, Lock, Sliders, Trash2 } from 'lucide-react';
import { customerApi } from '../../services/customerApi';

const PHONE_REGEX = /^(\+?[0-9][0-9\s-]{8,16}[0-9])?$/;
const AVATAR_URL_REGEX = /^(https?:\/\/.+|\/.+)$/i;

export default function ProfileView({ customerUser, onProfileUpdated, onAccountDeleted }) {
  const [form, setForm] = useState({
    name: customerUser?.name || '',
    email: customerUser?.email || '',
    phone: customerUser?.phone || '',
    avatar: customerUser?.avatar || '',
    bio: customerUser?.bio || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwFeedback, setPwFeedback] = useState(null);

  const [prefs, setPrefs] = useState({
    dietaryPreference: 'all',
    preferredLanguage: 'en',
    currency: 'INR',
    deliverySlotPreference: 'anytime',
    ecoPackaging: true,
    substituteIfOutOfStock: false,
  });
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefFeedback, setPrefFeedback] = useState(null);

  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deleteForm, setDeleteForm] = useState({ password: '', confirmation: '', reason: '' });
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    customerApi
      .getProfile()
      .then((data) => {
        if (!active || !data) return;
        setForm({
          name: data.name || '',
          email: data.email || '',
          phone: data.phone || '',
          avatar: data.avatar || '',
          bio: data.bio || '',
        });
        if (data.preferences) {
          setPrefs((prev) => ({ ...prev, ...data.preferences }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const validateProfile = (values) => {
    const errors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters';
    } else if (trimmedName.length > 100) {
      errors.name = 'Name cannot exceed 100 characters';
    }

    const trimmedPhone = values.phone.trim();
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = 'Enter a valid phone number (10–18 digits)';
    }

    const trimmedAvatar = values.avatar.trim();
    if (trimmedAvatar && !AVATAR_URL_REGEX.test(trimmedAvatar)) {
      errors.avatar = 'Avatar must be a valid http(s) URL or /path';
    }

    if (values.bio.trim().length > 300) {
      errors.bio = 'Bio cannot exceed 300 characters';
    }
    return errors;
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (feedback) setFeedback(null);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const errors = validateProfile(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFeedback({ type: 'error', message: 'Please fix the highlighted profile fields.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        avatar: form.avatar.trim(),
        bio: form.bio.trim(),
      };
      const updated = await customerApi.updateProfile(payload);
      setFeedback({ type: 'success', message: 'Profile updated successfully.' });
      if (onProfileUpdated) onProfileUpdated(updated || payload);
    } catch (err) {
      const serverErrors = {};
      if (Array.isArray(err.errors)) {
        err.errors.forEach((item) => {
          if (item.field) serverErrors[item.field] = item.message;
        });
      }
      if (Object.keys(serverErrors).length > 0) setFieldErrors(serverErrors);
      setFeedback({ type: 'error', message: err.message || 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 6) {
      setPwFeedback({ type: 'error', message: 'New password must be at least 6 characters.' });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwFeedback({ type: 'error', message: 'New passwords do not match.' });
      return;
    }
    setPwSaving(true);
    setPwFeedback(null);
    try {
      await customerApi.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwFeedback({ type: 'success', message: 'Password updated successfully.' });
    } catch (err) {
      setPwFeedback({ type: 'error', message: err.message || 'Failed to update password' });
    } finally {
      setPwSaving(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setPrefSaving(true);
    setPrefFeedback(null);
    try {
      const updated = await customerApi.updatePreferences(prefs);
      if (updated) setPrefs((prev) => ({ ...prev, ...updated }));
      setPrefFeedback({ type: 'success', message: 'Account preferences saved.' });
    } catch (err) {
      setPrefFeedback({ type: 'error', message: err.message || 'Failed to save preferences' });
    } finally {
      setPrefSaving(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (deleteForm.confirmation !== 'DELETE') {
      setDeleteError("Type exact 'DELETE' to confirm account deletion.");
      return;
    }
    if (!deleteForm.password) {
      setDeleteError('Current password is required.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await customerApi.deleteAccount(deleteForm);
      if (onAccountDeleted) onAccountDeleted();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-stone-200/80 shadow-xs text-sm text-stone-500">
        Loading customer profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-stone-900">Profile & Account</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Update your personal details, contact number, and account password.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveProfile}
          noValidate
          className="lg:col-span-2 bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-4 pb-4 border-b border-stone-100">
            <div className="w-16 h-16 rounded-2xl bg-[#0a3d24] text-white flex items-center justify-center overflow-hidden shrink-0">
              {form.avatar && !fieldErrors.avatar ? (
                <img src={form.avatar} alt={form.name || 'Customer'} className="w-full h-full object-cover" />
              ) : (
                <User className="w-7 h-7" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-stone-900 truncate">{form.name || 'FreshFruit Customer'}</p>
              <p className="text-xs text-stone-500 flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 text-emerald-700" />
                {form.email || 'customer@freshfruit.demo'}
              </p>
            </div>
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">Full Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Enter your full name"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                  fieldErrors.name
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-stone-200 focus:border-emerald-600'
                }`}
              />
              {fieldErrors.name && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">Phone Number</label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  placeholder="+91 9876543210"
                  className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                    fieldErrors.phone
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-stone-200 focus:border-emerald-600'
                  }`}
                />
              </div>
              {fieldErrors.phone && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.phone}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Avatar URL</label>
            <div className="relative">
              <Camera className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={form.avatar}
                onChange={(e) => handleChange('avatar', e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                  fieldErrors.avatar
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-stone-200 focus:border-emerald-600'
                }`}
              />
            </div>
            {fieldErrors.avatar && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.avatar}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-stone-700">About / Bio</label>
              <span className="text-[10px] text-stone-400">{form.bio.length}/300</span>
            </div>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => handleChange('bio', e.target.value)}
              placeholder="Tell farms about your produce preferences..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none resize-none ${
                fieldErrors.bio
                  ? 'border-rose-400 bg-rose-50/40'
                  : 'border-stone-200 focus:border-emerald-600'
              }`}
            />
            {fieldErrors.bio && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.bio}</p>}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-60 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>

        <form
          onSubmit={handlePasswordChange}
          className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
            <Lock className="w-4 h-4 text-[#0a3d24]" />
            <h3 className="text-sm font-black text-stone-900">Change Password</h3>
          </div>

          {pwFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold ${
                pwFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {pwFeedback.message}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">New Password</label>
            <input
              type="password"
              required
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <button
            type="submit"
            disabled={pwSaving}
            className="w-full py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 disabled:opacity-60 transition cursor-pointer"
          >
            {pwSaving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      <form
        onSubmit={handleSavePreferences}
        className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#0a3d24]" />
            <h3 className="text-sm font-black text-stone-900">Account Preferences</h3>
          </div>
          <span className="text-[11px] text-stone-400">Personalize shopping & delivery</span>
        </div>

        {prefFeedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold ${
              prefFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {prefFeedback.message}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Dietary Focus</label>
            <select
              value={prefs.dietaryPreference}
              onChange={(e) => setPrefs((p) => ({ ...p, dietaryPreference: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600 bg-white"
            >
              <option value="all">All Fresh Produce</option>
              <option value="organic_only">Organic Only</option>
              <option value="seasonal">Seasonal Picks</option>
              <option value="vegan">Plant / Vegan</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Delivery Slot</label>
            <select
              value={prefs.deliverySlotPreference}
              onChange={(e) => setPrefs((p) => ({ ...p, deliverySlotPreference: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600 bg-white"
            >
              <option value="anytime">Anytime</option>
              <option value="morning">Morning (7 AM – 11 AM)</option>
              <option value="afternoon">Afternoon (12 PM – 4 PM)</option>
              <option value="evening">Evening (5 PM – 9 PM)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Language</label>
            <select
              value={prefs.preferredLanguage}
              onChange={(e) => setPrefs((p) => ({ ...p, preferredLanguage: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600 bg-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="te">Telugu</option>
              <option value="ta">Tamil</option>
              <option value="kn">Kannada</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Currency</label>
            <select
              value={prefs.currency}
              onChange={(e) => setPrefs((p) => ({ ...p, currency: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-emerald-600 bg-white"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.ecoPackaging}
                onChange={(e) => setPrefs((p) => ({ ...p, ecoPackaging: e.target.checked }))}
                className="rounded border-stone-300 text-emerald-700"
              />
              Eco-friendly paper packaging
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.substituteIfOutOfStock}
                onChange={(e) => setPrefs((p) => ({ ...p, substituteIfOutOfStock: e.target.checked }))}
                className="rounded border-stone-300 text-emerald-700"
              />
              Allow smart produce substitution if out of stock
            </label>
          </div>

          <button
            type="submit"
            disabled={prefSaving}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{prefSaving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      <div className="bg-rose-50/60 rounded-3xl p-6 border border-rose-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Trash2 className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-black text-rose-900">Danger Zone — Delete Account</h3>
              <p className="text-xs text-rose-700">
                Deactivate your customer account and clear saved cart, wishlist, and addresses. Blocked if active orders are in progress.
              </p>
            </div>
          </div>
          {!showDeleteBox && (
            <button
              type="button"
              onClick={() => setShowDeleteBox(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition cursor-pointer shrink-0"
            >
              Delete My Account
            </button>
          )}
        </div>

        {showDeleteBox && (
          <form onSubmit={handleDeleteAccount} className="bg-white rounded-2xl p-4 border border-rose-200 space-y-3">
            {deleteError && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {deleteError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">Current Password *</label>
                <input
                  type="password"
                  required
                  value={deleteForm.password}
                  onChange={(e) => setDeleteForm((d) => ({ ...d, password: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">Type DELETE to confirm *</label>
                <input
                  type="text"
                  required
                  placeholder="DELETE"
                  value={deleteForm.confirmation}
                  onChange={(e) => setDeleteForm((d) => ({ ...d, confirmation: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-stone-700 mb-1">Reason (Optional)</label>
              <input
                type="text"
                maxLength={300}
                value={deleteForm.reason}
                onChange={(e) => setDeleteForm((d) => ({ ...d, reason: e.target.value }))}
                placeholder="Tell us why you're leaving..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteBox(false);
                  setDeleteError('');
                }}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Account Deletion'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
