import { Router, raw } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authorize } from '../../middleware/auth.middleware.js';
import { AppError, successResponse } from '../../utils/response.js';

const types = ['business-registration', 'identity-proof', 'food-safety-licence'];
const schema = new mongoose.Schema({
  sellerId: { type: mongoose.Schema.Types.ObjectId, required: true },
  kind: { type: String, enum: types, required: true },
  revision: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  content: { type: Buffer, required: true, select: false },
  mime: String,
  uploadedAt: Date,
  status: { type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED'] },
  reason: String,
  reviewedBy: mongoose.Schema.Types.ObjectId,
  reviewedAt: Date,
});
schema.index({ sellerId: 1, kind: 1 }, { unique: true });
export const SellerDocument = mongoose.model('SellerDocument', schema);

const maxBytes = 5 * 1024 * 1024;
const formats = {
  'image/png': (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.toString('latin1', 12, 16) === 'IHDR' &&
    bytes.includes(Buffer.from('IDAT')) &&
    bytes.subarray(-8).equals(Buffer.from('49454e44ae426082', 'hex')),
  'image/jpeg': (bytes) =>
    bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) &&
    bytes.includes(Buffer.from('ffda', 'hex')) &&
    bytes.subarray(-2).equals(Buffer.from('ffd9', 'hex')),
  'application/pdf': (bytes) =>
    /^%PDF-\d\.\d/.test(bytes.toString('latin1', 0, 8)) &&
    bytes.includes(Buffer.from('startxref')) &&
    bytes.subarray(-1024).toString('latin1').trimEnd().endsWith('%%EOF'),
};

const decision = z.discriminatedUnion('status', [
  z.object({ status: z.literal('VERIFIED') }).strict(),
  z.object({ status: z.literal('REJECTED'), reason: z.string().trim().min(1).max(500) }).strict(),
]);
const metadata = 'sellerId kind revision mime status reason uploadedAt reviewedAt';
const router = Router();
const handle = (fn) => (req, res, next) => fn(req, res).catch(next);
const requireId = (value) => {
  if (!mongoose.isObjectIdOrHexString(value))
    throw new AppError('Invalid document or seller ID', 400);
  return value;
};

router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get(
  '/',
  handle(async (req, res) => {
    const sellerId = req.user.role === 'admin' ? requireId(req.query.sellerId) : req.user._id;
    const data = await SellerDocument.find({ sellerId }).select(metadata);
    return successResponse(res, { data });
  })
);

router.put(
  '/:kind',
  authorize('seller'),
  raw({ type: Object.keys(formats), limit: maxBytes, inflate: false }),
  handle(async (req, res) => {
    const { kind } = req.params;
    const mime = req.is(Object.keys(formats));
    if (!types.includes(kind)) throw new AppError('Invalid document category', 400);
    if (!mime || !Buffer.isBuffer(req.body) || !formats[mime](req.body)) {
      throw new AppError('Upload a valid PDF, JPG or PNG file', 415);
    }
    const data = await SellerDocument.findOneAndUpdate(
      { sellerId: req.user._id, kind },
      {
        $set: {
          revision: new mongoose.Types.ObjectId(),
          content: req.body,
          mime,
          uploadedAt: new Date(),
          status: 'PENDING',
          reason: '',
        },
        $unset: { reviewedBy: 1, reviewedAt: 1 },
      },
      { upsert: true, new: true, runValidators: true }
    ).select(metadata);
    return successResponse(res, { data });
  })
);

router.get(
  '/:revision',
  handle(async (req, res) => {
    const filter = { revision: requireId(req.params.revision) };
    if (req.user.role !== 'admin') filter.sellerId = req.user._id;
    const file = await SellerDocument.findOne(filter).select('mime content');
    if (!file) throw new AppError('Document not found', 404);
    res.set('X-Content-Type-Options', 'nosniff');
    return res.type(file.mime).send(file.content);
  })
);

router.patch(
  '/:revision',
  authorize('admin'),
  handle(async (req, res) => {
    const result = decision.safeParse(req.body);
    if (!result.success)
      throw new AppError('Choose VERIFIED or REJECTED with a rejection reason', 400);
    const data = await SellerDocument.findOneAndUpdate(
      { revision: requireId(req.params.revision), status: 'PENDING' },
      { $set: { ...result.data, reviewedBy: req.user._id, reviewedAt: new Date() } },
      { new: true, runValidators: true }
    ).select(metadata);
    if (!data) throw new AppError('Upload is no longer pending', 409);
    return successResponse(res, { data });
  })
);

router.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return next(new AppError('Maximum file size is 5 MB', 413));
  next(err);
});

export default router;
