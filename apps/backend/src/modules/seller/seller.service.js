import mongoose from 'mongoose';
import { requirePublishing } from './seller.eligibility.js';
import { z } from 'zod';
import { User } from '../auth/user.model.js';
import { Product } from '../admin/models/product.model.js';
import { Category } from '../admin/models/category.model.js';
import { FarmerProfile } from '../admin/models/farmerprofile.model.js';
import { Order } from '../admin/models/order.model.js';
import { AppError } from '../../utils/response.js';
import { API_MESSAGES } from '../../constants/apiMessages.js';

/**
 * 1. Get or create Seller / Farmer Profile
 */
export const getSellerProfile = async (sellerUserId) => {
  const user = await User.findById(sellerUserId).lean();
  if (!user) {
    throw new AppError(API_MESSAGES.SELLER_ACCOUNT_NOT_FOUND, 404);
  }

  const filter = { userId: sellerUserId };
  let profile = await FarmerProfile.findOne(filter).select('+onboarding').lean();
  if (!profile) {
    profile = await FarmerProfile.findOneAndUpdate(
      filter,
      { $setOnInsert: { farmName: user.name } },
      { upsert: true, new: true }
    ).select('+onboarding').lean();
  }

  return {
    user: {
      id: user._id,
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
    },
    profile,
  };
};

const shortText = z.string().trim().min(2).max(100);
const addressFields = {
  street: z.string().trim().min(2).max(250),
  city: shortText,
  state: shortText,
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid PIN code'),
};
const profileFields = z
  .object({
    name: shortText,
    farmName: shortText,
    email: z.string().trim().email().max(254).toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?(?:\d[ -]?){9,14}\d$/, 'Enter 10 to 15 digits'),
    bio: z.string().trim().max(1000),
    certifications: z.array(z.string().trim().min(1).max(100)).max(20),
    farmAddress: z
      .object(addressFields)
      .partial()
      .strict()
      .refine((address) => Object.keys(address).length > 0),
  });
const profileUpdate = profileFields.partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'No profile changes supplied');

const personal = profileFields.pick({ name: true, email: true, phone: true });
const application = personal.extend({
  ...addressFields,
  farmName: shortText,
  bio: profileFields.shape.bio.min(1),
}).strict();
const draft = z.object(Object.fromEntries(
  Object.keys(application.shape).map(key => [key, z.string().max(1000)])
)).partial().strict();

export const saveOnboarding = async (userId, body, submit = false) => {
  const schema = z.object({
    step: submit ? z.literal(3) : z.number().int().min(1).max(3),
    details: submit || body?.step === 3 ? application :
      body?.step === 2 ? draft.extend(personal.shape) : draft,
  }).strict();
  const result = schema.safeParse(body);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new AppError([path.join('.'), message].filter(Boolean).join(': '), 400);
  }
  const onboarding = submit
    ? { ...result.data, status: 'PENDING', submittedAt: new Date() }
    : { ...result.data, status: 'DRAFT' };
  const profile = await FarmerProfile.findOneAndUpdate(
    { userId, 'onboarding.submittedAt': { $exists: false } },
    { $set: { onboarding } },
    { new: true, runValidators: true }
  ).select('+onboarding').lean();
  if (!profile) throw new AppError('Reload your profile to check submission status', 409);
  return profile.onboarding;
};

export const updateSellerProfile = async (sellerUserId, body) => {
  const result = profileUpdate.safeParse(body);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new AppError([path.join('.'), message].filter(Boolean).join(': '), 400);
  }

  const data = result.data;
  const user = await User.findById(sellerUserId);
  if (!user) throw new AppError(API_MESSAGES.SELLER_ACCOUNT_NOT_FOUND, 404);

  const profile =
    (await FarmerProfile.findOne({ userId: sellerUserId })) ||
    new FarmerProfile({ userId: sellerUserId, farmName: user.name });

  for (const field of ['name', 'email', 'phone']) {
    if (data[field] !== undefined) user[field] = data[field];
  }
  for (const field of ['farmName', 'bio', 'phone', 'certifications']) {
    if (data[field] !== undefined) profile[field] = data[field];
  }
  if (data.farmAddress) Object.assign(profile.farmAddress, data.farmAddress);

  await profile.validate();
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) throw new AppError('Email is already in use', 409);
    throw error;
  }
  await profile.save();

  return {
    user: {
      id: user._id,
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    },
    profile: profile.toObject(),
  };
};

/**
 * 3. Get Seller Dashboard Statistics
 */
export const getSellerStats = async (sellerUserId) => {
  const sellerObjId = new mongoose.Types.ObjectId(sellerUserId);

  const [
    totalProducts,
    activeProducts,
    pendingProducts,
    lowStockProducts,
    outOfStockProducts,
    inventoryAgg,
    profile,
    [orders],
  ] = await Promise.all([
    Product.countDocuments({ sellerId: sellerObjId, status: { $ne: 'archived' } }),
    Product.countDocuments({ sellerId: sellerObjId, status: 'active' }),
    Product.countDocuments({ sellerId: sellerObjId, status: 'pending_approval' }),
    Product.countDocuments({
      sellerId: sellerObjId,
      status: 'active',
      availableQuantity: { $gt: 0, $lte: 10 },
    }),
    Product.countDocuments({
      sellerId: sellerObjId,
      status: { $ne: 'archived' },
      availableQuantity: { $lte: 0 },
    }),
    Product.aggregate([
      { $match: { sellerId: sellerObjId } },
      {
        $group: {
          _id: null,
          totalUnitsAvailable: { $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 0, '$availableQuantity'] } },
          totalUnitsSold: { $sum: '$totalSold' },
        },
      },
    ]),
    FarmerProfile.findOne({ userId: sellerObjId })
      .select('rating totalReviews verificationStatus farmName')
      .lean(),
    Order.aggregate([
      { $match: { 'items.sellerId': sellerObjId } },
      // Keep one row per order, including when this seller supplied multiple items.
      {
        $project: {
          orderNumber: 1,
          createdAt: 1,
          status: 1,
          paymentStatus: 1,
          items: { $filter: { input: '$items', cond: { $eq: ['$$this.sellerId', sellerObjId] } } },
        },
      },
      {
        $project: {
          orderNumber: 1,
          createdAt: 1,
          status: 1,
          paymentStatus: 1,
          subtotal: { $sum: '$items.subtotal' },
          quantity: { $sum: '$items.quantity' },
        },
      },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                pendingOrders: {
                  $sum: { $cond: [{ $in: ['$status', ['pending', 'pending_payment']] }, 1, 0] },
                },
                completedOrders: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
                totalRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$status', 'delivered'] },
                          { $not: [{ $in: ['$paymentStatus', ['failed', 'refunded']] }] },
                        ],
                      },
                      '$subtotal',
                      0,
                    ],
                  },
                },
              },
            },
          ],
          recentOrders: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: 5 },
            { $project: { paymentStatus: 0 } },
          ],
        },
      },
    ]),
  ]);

  const unitsAvailable = inventoryAgg[0]?.totalUnitsAvailable || 0;
  const unitsSold = inventoryAgg[0]?.totalUnitsSold || 0;
  const totals = orders?.totals[0];

  return {
    totalProducts,
    activeProducts,
    pendingProducts,
    lowStockProducts,
    outOfStockProducts,
    totalUnitsAvailable: unitsAvailable,
    totalUnitsSold: unitsSold,
    totalOrders: totals?.totalOrders ?? 0,
    pendingOrders: totals?.pendingOrders ?? 0,
    completedOrders: totals?.completedOrders ?? 0,
    totalRevenue: Number((totals?.totalRevenue ?? 0).toFixed(2)),
    recentOrders: orders?.recentOrders ?? [],
    farmerRating: profile?.rating ?? null,
    totalReviews: profile?.totalReviews || 0,
    verificationStatus: profile?.verificationStatus || 'pending',
    farmName: profile?.farmName ?? '',
  };
};

/**
 * 4. Get Seller's Products (Strict Ownership)
 */
const approvalStates = {
  PENDING: ['pending_approval'],
  APPROVED: ['active', 'inactive', 'suspended'],
  REJECTED: ['rejected'],
};

function approvalInfo(product) {
  const status = product.status === 'archived' ? product.statusBeforeArchive : product.status;
  const approvalStatus = Object.keys(approvalStates).find(key => approvalStates[key].includes(status));
  return {
    approvalStatus: approvalStatus || 'PENDING',
    submittedAt: product.submittedAt || product.createdAt,
    reviewedAt: product.reviewedAt || null,
    rejectionReason: approvalStatus === 'REJECTED' ? product.rejectionReason : '',
  };
}

export async function getProductApproval(sellerId, productId) {
  const product = await Product.findOne({ _id: productId, sellerId })
    .select('status statusBeforeArchive createdAt submittedAt reviewedAt rejectionReason').lean();
  if (!product) throw new AppError(API_MESSAGES.PRODUCT_NOT_FOUND, 404);
  return approvalInfo(product);
}

export const getSellerProducts = async (sellerUserId, query = {}) => {
  const { category, search, status, sort = 'newest', page = 1, limit = 20 } = query;

  const filter = {
    sellerId: new mongoose.Types.ObjectId(sellerUserId),
    status: { $ne: 'archived' },
  };

  if (query.approvalStatus) {
    const states = approvalStates[query.approvalStatus];
    if (!Array.isArray(states)) throw new AppError('Invalid approval status', 400);
    filter.status = { $in: states };
  } else if (status && status !== 'all') {
    filter.status = status;
  }

  if (category && category !== 'all') {
    const cat = await Category.findOne({
      $or: [
        { slug: category },
        { _id: category.match(/^[0-9a-fA-F]{24}$/) ? category : null },
      ],
    });
    if (!cat) throw new AppError('Unknown category', 400);
    filter[cat.parentId ? 'subcategoryId' : 'categoryId'] = cat._id;
  }

  if (search && search.trim()) {
    filter.$or = [
      { name: { $regex: search.trim(), $options: 'i' } },
      { description: { $regex: search.trim(), $options: 'i' } },
    ];
  }

  let sortOption = status === 'archived' ? { archivedAt: -1, _id: -1 } : { createdAt: -1 };
  if (sort === 'price_asc') sortOption = { price: 1 };
  if (sort === 'price_desc') sortOption = { price: -1 };
  if (sort === 'stock_asc') sortOption = { availableQuantity: 1 };
  if (sort === 'stock_desc') sortOption = { availableQuantity: -1 };
  if (sort === 'popular') sortOption = { totalSold: -1 };

  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const skip = (parsedPage - 1) * parsedLimit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'name slug image')
      .populate('subcategoryId', 'name slug')
      .sort(sortOption)
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  const formatted = products.map((p) => ({
    id: p._id,
    _id: p._id,
    name: p.name,
    description: p.description,
    price: p.price,
    discountPrice: p.discountPrice || p.price,
    unit: p.unit || 'kg',
    harvestDate: p.harvestDate,
    expiryDate: p.expiryDate,
    category: p.categoryId?.slug || 'fruits',
    categoryName: p.categoryId?.name || 'Produce',
    subcategoryName: p.subcategoryId?.name || '',
    categoryId: p.categoryId?._id || p.categoryId,
    subcategoryId: p.subcategoryId?._id || null,
    availableQuantity: p.availableQuantity,
    minOrderQuantity: p.minOrderQuantity || 1,
    grade: p.grade || 'A',
    isOrganic: p.isOrganic ?? true,
    status: p.status,
    ...approvalInfo(p),
    archivedAt: p.archivedAt,
    statusBeforeArchive: p.statusBeforeArchive,
    rating: p.rating || 5.0,
    totalReviews: p.totalReviews || 0,
    totalSold: p.totalSold || 0,
    images: p.images || [],
    image: p.images?.[0]?.url || 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=800&q=80',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  return {
    products: formatted,
    total,
    page: parsedPage,
    totalPages: Math.ceil(total / parsedLimit) || 1,
  };
};

/**
 * 9b. Get Seller Inventory List (for inventory management dashboard)
 * Returns all products with stock details, availability status, and last update timestamp
 */
export const getSellerInventory = async (sellerUserId, query = {}) => {
  const { category, search, status, sort = 'newest', page = 1, limit = 20, stockFilter } = query;

  const filter = {
    sellerId: new mongoose.Types.ObjectId(sellerUserId),
    status: { $ne: 'archived' },
  };

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (stockFilter === 'low') {
    filter.availableQuantity = { $gt: 0, $lte: 10 };
  } else if (stockFilter === 'out') {
    filter.availableQuantity = { $lte: 0 };
  } else if (stockFilter === 'in') {
    filter.availableQuantity = { $gt: 10 };
  }

  if (category && category !== 'all') {
    const cat = await Category.findOne({
      $or: [
        { slug: category },
        { _id: category.match(/^[0-9a-fA-F]{24}$/) ? category : null },
      ],
    });
    if (!cat) throw new AppError('Unknown category', 400);
    filter[cat.parentId ? 'subcategoryId' : 'categoryId'] = cat._id;
  }

  if (search && search.trim()) {
    filter.$or = [
      { name: { $regex: search.trim(), $options: 'i' } },
      { description: { $regex: search.trim(), $options: 'i' } },
    ];
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'stock_asc') sortOption = { availableQuantity: 1 };
  if (sort === 'stock_desc') sortOption = { availableQuantity: -1 };
  if (sort === 'updated_desc') sortOption = { updatedAt: -1 };
  if (sort === 'name_asc') sortOption = { name: 1 };

  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const skip = (parsedPage - 1) * parsedLimit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug')
      .select('name price unit availableQuantity status lastStockUpdate updatedAt categoryId subcategoryId images grade isOrganic')
      .sort(sortOption)
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  const formatted = products.map((p) => ({
    id: p._id,
    _id: p._id,
    name: p.name,
    price: p.price,
    unit: p.unit || 'kg',
    category: p.categoryId?.slug || 'fruits',
    categoryName: p.categoryId?.name || 'Produce',
    subcategoryName: p.subcategoryId?.name || '',
    availableQuantity: p.availableQuantity,
    status: p.status,
    grade: p.grade || 'A',
    isOrganic: p.isOrganic ?? true,
    image: p.images?.[0]?.url || 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=800&q=80',
    lastStockUpdate: p.lastStockUpdate,
    updatedAt: p.updatedAt,
    stockStatus:
      p.availableQuantity <= 0 ? 'Out of Stock' : p.availableQuantity <= 10 ? 'Low Stock' : 'In Stock',
  }));

  return {
    products: formatted,
    total,
    page: parsedPage,
    totalPages: Math.ceil(total / parsedLimit) || 1,
  };
};

/**
 * 5. Create Seller Product (Strict Ownership Attached)
 */
const amount = z.number().finite().nonnegative('Nutritional values cannot be negative');
// Keep the existing gram strings readable by older marketplace clients.
const grams = amount.transform(value => `${value}g`).nullish();
const micronutrients = z.string().trim().max(500)
  .refine(value => !/(?:^|[\s:,;(])[-−]\s*\d/.test(value), 'Nutritional values cannot be negative').nullish();
const nutritionFields = z.object({
  calories: amount.nullish(),
  carbs: grams,
  protein: grams,
  fat: grams,
  fiber: grams,
  sugar: grams,
  vitamins: micronutrients,
  minerals: micronutrients,
  storageTips: z.string().trim().max(1000).nullish(),
}).strict();

const productFields = z
  .object({
    name: z.string().trim().min(1, 'Enter a product name'),
    categoryId: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose a valid category'),
    subcategoryId: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose a valid subcategory').nullish(),
    description: z.string().trim().min(1, 'Enter a description').max(5000),
    variety: z.string().trim().max(120).nullish(),
    origin: z.string().trim().max(200).nullish(),
    shelfLifeDays: z.number().finite().int().positive().nullish(),
    nutrition: nutritionFields.optional(),
    price: z.number().finite().positive('Price must be greater than zero'),
    availableQuantity: z.number().finite().nonnegative('Stock cannot be negative'),
    unit: z.enum(['kg', 'dozen', 'piece']),
    harvestDate: z.string().date('Enter a valid harvest date'),
    expiryDate: z.string().date('Enter a valid expiry date'),
    grade: z.enum(['A', 'B', 'C']).optional(),
    isOrganic: z.boolean().optional(),
    discountPrice: z.number().finite().positive().optional(),
  });
const productCreation = productFields.refine((data) => data.expiryDate > data.harvestDate, {
    path: ['expiryDate'],
    message: 'Expiry must be after harvest',
  });

async function validateCategory(categoryId, subcategoryId) {
  const active = { isActive: { $ne: false } };
  if (!(await Category.exists({ _id: categoryId, parentId: null, ...active }))) {
    throw new AppError('Choose an available category', 400);
  }
  if (subcategoryId && !(await Category.exists({ _id: subcategoryId, parentId: categoryId, ...active }))) {
    throw new AppError('Choose an active subcategory belonging to this category', 400);
  }
}

const csvProduct = productFields.pick({
  name: true, categoryId: true, description: true, price: true, availableQuantity: true, unit: true,
});

export function pendingProduct(sellerUserId, body, fromCsv = false) {
  const parsed = (fromCsv ? csvProduct : productCreation).safeParse(body);
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0];
    throw new AppError([path.join('.'), message].filter(Boolean).join(': '), 400);
  }
  const data = parsed.data;
  return {
    ...data,
    ...(fromCsv ? { csvImport: true, harvestDate: null } : {}),
    sellerId: sellerUserId,
    status: 'pending_approval',
    submittedAt: new Date(),
    discountPrice: data.discountPrice ?? data.price,
    images: [],
  };
}

export const createSellerProduct = async (sellerUserId, body) => {
  await requirePublishing(sellerUserId);
  const data = pendingProduct(sellerUserId, body);
  await validateCategory(data.categoryId, data.subcategoryId);
  const newProduct = await Product.create(data);

  const populated = await Product.findById(newProduct._id)
    .populate('categoryId', 'name slug image')
    .populate('subcategoryId', 'name slug')
    .lean();

  return {
    harvestDate: populated.harvestDate,
    expiryDate: populated.expiryDate,
    categoryId: populated.categoryId?._id,
    subcategoryId: populated.subcategoryId?._id || null,
    id: populated._id,
    _id: populated._id,
    name: populated.name,
    description: populated.description,
    variety: populated.variety,
    origin: populated.origin,
    shelfLifeDays: populated.shelfLifeDays,
    nutrition: populated.nutrition,
    price: populated.price,
    discountPrice: populated.discountPrice,
    unit: populated.unit,
    category: populated.categoryId?.slug,
    categoryName: populated.categoryId?.name,
    subcategoryName: populated.subcategoryId?.name || '',
    availableQuantity: populated.availableQuantity,
    grade: populated.grade,
    isOrganic: populated.isOrganic,
    status: populated.status,
    ...approvalInfo(populated),
    image: populated.images?.[0]?.url,
    images: populated.images,
  };
};

/**
 * 6. Get Single Product (Owner Only)
 */
export const getSellerProductById = async (sellerUserId, productId) => {
  const product = await Product.findById(productId)
    .select('+updateHistory')
    .populate('categoryId', 'name slug image')
    .populate('subcategoryId', 'name slug')
    .lean();

  if (!product) {
    throw new AppError(API_MESSAGES.PRODUCT_NOT_FOUND, 404);
  }

  if (product.sellerId.toString() !== sellerUserId.toString()) {
    throw new AppError('Access forbidden: You cannot view or manage another seller’s product', 403);
  }

  return {
    id: product._id,
    _id: product._id,
    name: product.name,
    description: product.description,
    variety: product.variety,
    origin: product.origin,
    shelfLifeDays: product.shelfLifeDays,
    nutrition: product.nutrition,
    price: product.price,
    discountPrice: product.discountPrice || product.price,
    unit: product.unit,
    harvestDate: product.harvestDate,
    expiryDate: product.expiryDate,
    categoryId: product.categoryId?._id,
    subcategoryId: product.subcategoryId?._id || null,
    category: product.categoryId?.slug,
    categoryName: product.categoryId?.name,
    subcategoryName: product.subcategoryId?.name || '',
    availableQuantity: product.availableQuantity,
    grade: product.grade,
    isOrganic: product.isOrganic,
    status: product.status,
    ...approvalInfo(product),
    archivedAt: product.archivedAt,
    images: product.images,
    image: product.images?.[0]?.url,
    updateHistory: product.updateHistory ?? [],
    updatedAt: product.updatedAt,
  };
};

/**
 * 7. Update Seller Product (Strict Ownership Guard)
 */
export async function resubmitProduct(sellerId, productId) {
  const product = await Product.findById(productId);
  if (!product) throw new AppError(API_MESSAGES.PRODUCT_NOT_FOUND, 404);
  if (!product.sellerId.equals(sellerId)) throw new AppError('Not your product', 403);
  if (product.status !== 'rejected') throw new AppError('Only rejected products can be resubmitted', 409);
  await requirePublishing(sellerId);
  await validateCategory(product.categoryId, product.subcategoryId);
  const submittedAt = new Date();
  const result = await Product.updateOne(
    { _id: productId, sellerId, status: 'rejected', updatedAt: product.updatedAt },
    {
      $set: { status: 'pending_approval', submittedAt, rejectionReason: '' },
      $unset: { reviewedAt: 1 },
      $push: { updateHistory: { timestamp: submittedAt, changes: [
        { field: 'status', previousValue: 'rejected', newValue: 'pending_approval' },
        { field: 'rejectionReason', previousValue: product.rejectionReason, newValue: '' },
      ] } },
    }
  );
  if (!result.matchedCount) throw new AppError('Refresh the product and retry', 409);
  return getSellerProductById(sellerId, productId);
}

const productUpdate = productFields.partial().extend({
  status: z.string().optional(),
  updatedAt: z.string().datetime().optional(),
}).strict();

const dateOnly = value => value?.toISOString().slice(0, 10);

async function saveProductChanges(product, values) {
  if (product.status === 'archived') throw new AppError('Restore this product before editing', 409);
  const changes = [];
  const updates = {};
  for (const [field, newValue] of Object.entries(values)) {
    let previousValue = field.startsWith('nutrition.') ? product.get(field) : product[field];
    if (field === 'categoryId') previousValue = String(product.categoryId);
    if (field === 'subcategoryId') previousValue = product.subcategoryId?.toString() ?? null;
    if (field === 'harvestDate' || field === 'expiryDate') previousValue = dateOnly(product[field]);
    if (previousValue === newValue) continue;
    changes.push({ field, previousValue: previousValue ?? null, newValue });
    updates[field] = newValue;
  }
  if (!changes.length) return;
  const result = await Product.updateOne(
    { _id: product._id, sellerId: product.sellerId, updatedAt: product.updatedAt },
    { $set: updates, $push: { updateHistory: { changes, timestamp: new Date() } } },
    { runValidators: true }
  );
  if (!result.matchedCount) throw new AppError('Product changed. Reopen it and retry.', 409);
}

export const updateSellerProduct = async (sellerUserId, productId, body) => {
  const product = await Product.findById(productId);
  if (!product) throw new AppError(API_MESSAGES.PRODUCT_NOT_FOUND, 404);
  if (!product.sellerId.equals(sellerUserId)) {
    throw new AppError('You cannot edit another seller’s product', 403);
  }

  const parsed = productUpdate.safeParse(body);
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0];
    throw new AppError([path.join('.'), message].filter(Boolean).join(': '), 400);
  }
  const { updatedAt, ...data } = parsed.data;
  if (!Object.keys(data).length) throw new AppError('No product fields supplied', 400);
  if (updatedAt && product.updatedAt?.toISOString() !== updatedAt) {
    throw new AppError('Product changed. Reopen it and retry.', 409);
  }
  if (data.status !== undefined && data.status !== product.status) {
    if (!['active', 'inactive'].includes(product.status) || !['active', 'inactive'].includes(data.status)) {
      throw new AppError('Only an administrator can change product approval', 403);
    }
  }
  if ((data.status ?? product.status) === 'active') await requirePublishing(sellerUserId);
  if (data.categoryId || data.subcategoryId !== undefined) {
    if (data.categoryId && !product.categoryId.equals(data.categoryId) && data.subcategoryId === undefined) {
      data.subcategoryId = null;
    }
    await validateCategory(data.categoryId || product.categoryId,
      data.subcategoryId === undefined ? product.subcategoryId : data.subcategoryId);
  }
  if (data.harvestDate || data.expiryDate) {
    const harvest = data.harvestDate ?? dateOnly(product.harvestDate);
    const expiry = data.expiryDate ?? dateOnly(product.expiryDate);
    if (!harvest || !expiry || expiry <= harvest) throw new AppError('Expiry must be after harvest', 400);
  }
  if (data.price !== undefined && data.discountPrice === undefined && product.discountPrice === product.price) {
    data.discountPrice = data.price;
  }
  // Patch only supplied nutrients so partial edits preserve the other values.
  const { nutrition, ...changes } = data;
  for (const [key, value] of Object.entries(nutrition || {})) {
    changes[`nutrition.${key}`] = value;
  }
  await saveProductChanges(product, changes);
  return getSellerProductById(sellerUserId, productId);
};

/**
 * 8. Both delete and archive keep the original product and its order references.
 */
export const setProductArchive = async (sellerUserId, productId, restore) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError(API_MESSAGES.PRODUCT_NOT_FOUND, 404);
  }

  if (product.sellerId.toString() !== sellerUserId.toString()) {
    throw new AppError('Access forbidden: This product belongs to another seller', 403);
  }

  if (restore !== (product.status === 'archived')) {
    throw new AppError(restore ? 'Product is not archived' : 'Product already archived', 409);
  }
  const status = restore ? product.statusBeforeArchive || 'pending_approval' : 'archived';
  if (status === 'active') await requirePublishing(sellerUserId);
  const timestamp = new Date();
  const transition = restore
    ? { $set: { status }, $unset: { archivedAt: 1, statusBeforeArchive: 1 } }
    : { $set: { status, archivedAt: timestamp, statusBeforeArchive: product.status } };
  const result = await Product.updateOne(
    { _id: productId, sellerId: sellerUserId, status: product.status, updatedAt: product.updatedAt },
    {
      ...transition,
      $push: { updateHistory: {
        timestamp,
        changes: [{ field: 'status', previousValue: product.status, newValue: status }],
      } },
    },
    { runValidators: true }
  );
  if (!result.matchedCount) throw new AppError('Product changed. Refresh and retry.', 409);
  return { id: productId, status, archivedAt: restore ? null : timestamp };
};

/**
 * 9. Quick Inventory / Stock Adjustment (Strict Ownership Guard)
 * Uses atomic findOneAndUpdate with optimistic locking to prevent concurrent stock inconsistencies.
 */
export const adjustSellerInventory = async (sellerUserId, productId, { availableQuantity, delta, updatedAt }) => {
  const sellerObjId = new mongoose.Types.ObjectId(sellerUserId);
  const productObjId = new mongoose.Types.ObjectId(productId);

  let update;
  if (typeof availableQuantity === 'number') {
    if (availableQuantity < 0) throw new AppError('Stock cannot be negative', 400);
    update = { $set: { availableQuantity, lastStockUpdate: new Date() } };
  } else if (typeof delta === 'number') {
    update = {
      $inc: { availableQuantity: delta },
      $set: { lastStockUpdate: new Date() },
    };
  } else {
    throw new AppError('Provide availableQuantity or delta to adjust stock', 400);
  }

  const filter = { _id: productObjId, sellerId: sellerObjId };
  if (updatedAt) {
    filter.updatedAt = new Date(updatedAt);
  }

  const product = await Product.findOneAndUpdate(
    filter,
    update,
    { new: true, runValidators: true, select: 'name availableQuantity status lastStockUpdate updatedAt' }
  );

  if (!product) {
    throw new AppError('Product not found or modified concurrently. Refresh and retry.', 404);
  }

  if (product.availableQuantity < 0) {
    await Product.updateOne(
      { _id: productObjId, sellerId: sellerObjId },
      { $set: { availableQuantity: 0, lastStockUpdate: new Date() } }
    );
    throw new AppError('Insufficient stock. Cannot reduce below zero.', 400);
  }

  return {
    id: product._id,
    _id: product._id,
    name: product.name,
    availableQuantity: product.availableQuantity,
    status: product.status,
    lastStockUpdate: product.lastStockUpdate,
    updatedAt: product.updatedAt,
  };
};

