import React, { useState } from 'react';
import {
  Leaf,
  Bike,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  FileText,
  Truck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { deliveryApi } from '../services/deliveryApi';

const VEHICLE_TYPES = [
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'scooter', label: 'Scooter' },
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'van', label: 'Van' },
  { value: 'mini_truck', label: 'Mini Truck' },
];

const INITIAL_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  vehicleType: 'motorcycle',
  vehicleRegistrationNumber: '',
  drivingLicenceNumber: '',
};

export default function DeliveryPartnerRegister({
  onRegisterSuccess,
  onNavigateHome,
  onNavigateToLogin,
}) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [successData, setSuccessData] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (apiError) setApiError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!formData.email.trim() || !/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    const cleanPhone = formData.phone.replace(/[\s\-()]/g, '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!formData.password || formData.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    if (formData.confirmPassword !== formData.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!formData.address.trim() || formData.address.trim().length < 5) {
      nextErrors.address = 'Address must be at least 5 characters.';
    }
    if (!formData.city.trim() || formData.city.trim().length < 2) {
      nextErrors.city = 'City is required.';
    }
    if (!formData.state.trim() || formData.state.trim().length < 2) {
      nextErrors.state = 'State is required.';
    }
    if (!/^\d{6}$/.test(formData.pincode.trim())) {
      nextErrors.pincode = 'PIN code must be a 6-digit number.';
    }
    if (!formData.vehicleType) {
      nextErrors.vehicleType = 'Please select a vehicle type.';
    }
    if (
      !formData.vehicleRegistrationNumber.trim() ||
      formData.vehicleRegistrationNumber.trim().length < 4
    ) {
      nextErrors.vehicleRegistrationNumber = 'Vehicle registration number is required (min 4 chars).';
    }
    if (
      !formData.drivingLicenceNumber.trim() ||
      formData.drivingLicenceNumber.trim().length < 6
    ) {
      nextErrors.drivingLicenceNumber = 'Driving licence number is required (min 6 chars).';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    setLoading(true);
    try {
      const payload = {
        ...formData,
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
        vehicleRegistrationNumber: formData.vehicleRegistrationNumber.trim().toUpperCase(),
        drivingLicenceNumber: formData.drivingLicenceNumber.trim().toUpperCase(),
      };

      const res = await deliveryApi.registerPartner(payload);
      const data = res?.data;

      if (data?.token && data?.user) {
        localStorage.setItem('freshfruit_token', data.token);
        localStorage.setItem('freshfruit_user', JSON.stringify(data.user));
      }

      setSuccessData(data);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Registration failed. Please check your details and try again.';
      setApiError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6FAF7] flex flex-col font-sans text-[#191D1A]">
      {/* Top Bar */}
      <header className="bg-[#075B43] text-white px-4 sm:px-8 py-4 flex items-center justify-between shadow-md">
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#A3E635] text-[#075B43] flex items-center justify-center shadow-sm">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight block leading-none">
              FreshFruit
            </span>
            <span className="text-[10px] uppercase tracking-widest text-emerald-200 font-semibold">
              Delivery Partner
            </span>
          </div>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="text-xs sm:text-sm font-semibold text-emerald-100 hover:text-white transition cursor-pointer"
          >
            Already registered? Sign In
          </button>
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-3xl bg-white rounded-3xl shadow-xl border border-emerald-900/10 overflow-hidden"
        >
          {/* Card Header */}
          <div className="bg-gradient-to-r from-[#075B43] to-[#0B7A5A] px-6 sm:px-8 py-6 text-white flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#A3E635]/20 border border-[#A3E635]/40 flex items-center justify-center shrink-0">
              <Bike className="w-6 h-6 text-[#A3E635]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Delivery Partner Registration
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
                Join FreshFruit Market and deliver farm-fresh produce to customers.
              </p>
            </div>
          </div>

          {successData ? (
            <div className="p-6 sm:p-10 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#075B43] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold text-[#075B43]">
                  Registration Submitted!
                </h2>
                <p className="text-sm text-gray-600 max-w-md mx-auto">
                  Welcome aboard, <span className="font-bold">{successData.user?.name}</span>. Your
                  delivery partner account has been created.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                <Clock className="w-4 h-4" />
                Verification Status:{' '}
                <span className="uppercase">
                  {successData.deliveryPartner?.verificationStatus || 'pending'}
                </span>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                {onRegisterSuccess && (
                  <button
                    type="button"
                    onClick={() => onRegisterSuccess(successData.user)}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#075B43] hover:bg-[#064A36] text-white font-bold text-sm transition cursor-pointer"
                  >
                    Go to Delivery Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={onNavigateToLogin}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold text-sm transition cursor-pointer"
                >
                  Back to Login
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6" noValidate>
              {apiError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{apiError}</span>
                </div>
              )}

              {/* Personal Details */}
              <section className="space-y-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#075B43] border-b border-emerald-900/10 pb-2">
                  Personal Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField
                    label="Full Name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    error={errors.name}
                    placeholder="e.g. Suresh Kumar"
                    icon={User}
                    required
                  />
                  <InputField
                    label="Email Address"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                    placeholder="suresh@example.com"
                    icon={Mail}
                    required
                  />
                  <InputField
                    label="Mobile Number"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    error={errors.phone}
                    placeholder="9876543210"
                    icon={Phone}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Password */}
                  <div>
                    <label
                      htmlFor="password"
                      className="block text-xs font-bold text-gray-700 mb-1.5"
                    >
                      Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Minimum 6 characters"
                        className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#075B43]/30 ${
                          errors.password ? 'border-red-400 bg-red-50/40' : 'border-gray-200'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-red-600 mt-1">{errors.password}</p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label
                      htmlFor="confirmPassword"
                      className="block text-xs font-bold text-gray-700 mb-1.5"
                    >
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        placeholder="Re-enter password"
                        className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#075B43]/30 ${
                          errors.confirmPassword ? 'border-red-400 bg-red-50/40' : 'border-gray-200'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p>
                    )}
                  </div>
                </div>
              </section>

              {/* Address Details */}
              <section className="space-y-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#075B43] border-b border-emerald-900/10 pb-2">
                  Address Details
                </h2>
                <InputField
                  label="Street Address"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  error={errors.address}
                  placeholder="House/Flat No., Street, Landmark"
                  icon={MapPin}
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <InputField
                    label="City"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    error={errors.city}
                    placeholder="e.g. Guntur"
                    required
                  />
                  <InputField
                    label="State"
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                    error={errors.state}
                    placeholder="e.g. Andhra Pradesh"
                    required
                  />
                  <InputField
                    label="PIN Code"
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleChange}
                    error={errors.pincode}
                    placeholder="522002"
                    maxLength={6}
                    required
                  />
                </div>
              </section>

              {/* Vehicle & Licence Details */}
              <section className="space-y-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#075B43] border-b border-emerald-900/10 pb-2">
                  Vehicle & Licence Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="vehicleType"
                      className="block text-xs font-bold text-gray-700 mb-1.5"
                    >
                      Vehicle Type <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Truck className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <select
                        id="vehicleType"
                        name="vehicleType"
                        value={formData.vehicleType}
                        onChange={handleChange}
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#075B43]/30 ${
                          errors.vehicleType ? 'border-red-400 bg-red-50/40' : 'border-gray-200'
                        }`}
                      >
                        {VEHICLE_TYPES.map((vt) => (
                          <option key={vt.value} value={vt.value}>
                            {vt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.vehicleType && (
                      <p className="text-xs text-red-600 mt-1">{errors.vehicleType}</p>
                    )}
                  </div>

                  <InputField
                    label="Vehicle Registration No."
                    name="vehicleRegistrationNumber"
                    value={formData.vehicleRegistrationNumber}
                    onChange={handleChange}
                    error={errors.vehicleRegistrationNumber}
                    placeholder="AP07AB1234"
                    icon={Truck}
                    required
                  />

                  <InputField
                    label="Driving Licence No."
                    name="drivingLicenceNumber"
                    value={formData.drivingLicenceNumber}
                    onChange={handleChange}
                    error={errors.drivingLicenceNumber}
                    placeholder="AP0720200012345"
                    icon={FileText}
                    required
                  />
                </div>
              </section>

              {/* Submit Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-gray-500">
                  Your account will be reviewed and marked as{' '}
                  <span className="font-semibold text-amber-700">Pending Verification</span>{' '}
                  initially.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#075B43] hover:bg-[#064A36] disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Register as Delivery Partner'
                  )}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </main>
    </div>
  );
}

function InputField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  placeholder,
  icon: Icon,
  required = false,
  maxLength,
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-xs font-bold text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <Icon className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        )}
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`w-full ${Icon ? 'pl-10' : 'pl-3.5'} pr-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#075B43]/30 ${
            error ? 'border-red-400 bg-red-50/40' : 'border-gray-200'
          }`}
        />
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
