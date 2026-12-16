import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    subcategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    images: [
      {
        url: { type: String, required: true },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    unit: {
      type: String,
      default: 'kg',
      trim: true,
    },
    availableQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    minOrderQuantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    harvestDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    grade: {
      type: String,
      enum: ['A', 'B', 'C'],
      default: 'A',
    },
    isOrganic: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'pending_approval', 'rejected', 'suspended', 'archived'],
      default: 'active',
    },
    archivedAt: Date,
    statusBeforeArchive: String,
    rejectionReason: {
      type: String,
      default: '',
    },
    tags: [String],
    rating: {
      type: Number,
      default: 5.0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    updateHistory: {
      type: [new mongoose.Schema({
        timestamp: { type: Date, default: Date.now },
        changes: [{
          _id: false,
          field: String,
          previousValue: mongoose.Schema.Types.Mixed,
          newValue: mongoose.Schema.Types.Mixed,
        }],
      }, { _id: false })],
      select: false,
      default: undefined,
    },
    totalSold: {
      type: Number,
      default: 0,
      min: 0,
    },
    nutrition: {
      servingSize: { type: String, default: '100g' },
      calories: { type: Number, default: 52, min: 0 },
      carbs: { type: String, default: '13.8g' },
      fiber: { type: String, default: '2.4g' },
      sugar: { type: String, default: '10.4g' },
      protein: { type: String, default: '0.5g' },
      vitaminC: { type: String, default: '18% DV' },
      potassium: { type: String, default: '110mg' },
      highlights: [{ type: String }],
      storageTips: { type: String, default: 'Store in a cool, dry place or refrigerate at 4°C for peak crispness.' },
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ 'images._id': 1 });
productSchema.index({ status: 1, categoryId: 1, sellerId: 1 });

export const Product = mongoose.model('Product', productSchema, 'products');

