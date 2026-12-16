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
      default: 'pending_approval',
    },
    archivedAt: Date,
    submittedAt: Date,
    csvImport: { type: Boolean, select: false },
    reviewedAt: Date,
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
    variety: { type: String, trim: true },
    origin: { type: String, trim: true },
    shelfLifeDays: { type: Number, min: 1 },
    nutrition: {
      servingSize: String,
      calories: { type: Number, min: 0 },
      carbs: String,
      fiber: String,
      sugar: String,
      protein: String,
      fat: String,
      vitamins: String,
      minerals: String,
      vitaminC: String,
      potassium: String,
      highlights: { type: [String], default: undefined },
      storageTips: String,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ name: 'text', description: 'text' });
// Concurrent uploads cannot insert the same name twice. Legacy catalogs may contain variants.
productSchema.index({ sellerId: 1, name: 1 }, {
  unique: true,
  partialFilterExpression: { csvImport: true },
  collation: { locale: 'en', strength: 2 },
});
productSchema.index({ 'images._id': 1 });
productSchema.index({ status: 1, categoryId: 1, sellerId: 1 });

export const Product = mongoose.model('Product', productSchema, 'products');

