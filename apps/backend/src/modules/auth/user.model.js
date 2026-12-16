import mongoose from 'mongoose';
import { ROLES, ROLE_VALUES } from '../../constants/roles.js';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Don't return password hash by default
    },
    role: {
      type: String,
      enum: {
        values: ROLE_VALUES,
        message: '{VALUE} is not a valid role',
      },
      default: ROLES.CUSTOMER,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Bio cannot exceed 300 characters'],
    },
    preferences: {
      dietaryPreference: {
        type: String,
        enum: ['all', 'organic_only', 'seasonal', 'vegan'],
        default: 'all',
      },
      preferredLanguage: {
        type: String,
        enum: ['en', 'hi', 'te', 'ta', 'kn'],
        default: 'en',
      },
      currency: {
        type: String,
        enum: ['INR', 'USD'],
        default: 'INR',
      },
      deliverySlotPreference: {
        type: String,
        enum: ['morning', 'afternoon', 'evening', 'anytime'],
        default: 'anytime',
      },
      ecoPackaging: { type: Boolean, default: true },
      substituteIfOutOfStock: { type: Boolean, default: false },
    },
    notificationPreferences: {
      orderUpdates: { type: Boolean, default: true },
      promotionsAndOffers: { type: Boolean, default: true },
      priceDropsAndRestocks: { type: Boolean, default: true },
      emailAlerts: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: false },
      pushAlerts: { type: Boolean, default: true },
    },
    addresses: [
      {
        label: { type: String, default: 'Home' },
        recipientName: { type: String, default: '' },
        phone: { type: String, default: '' },
        street: { type: String, default: '' },
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        pincode: { type: String, default: '' },
        landmark: { type: String, default: '' },
        isDefault: { type: Boolean, default: false },
      },
    ],
    wishlist: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    cart: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        quantity: { type: Number, default: 1, min: 1 },
      },
    ],
    recentlyViewed: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        viewedAt: { type: Date, default: Date.now },
      },
    ],
    isVerified: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Deletion reason cannot exceed 300 characters'],
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema, 'users');

