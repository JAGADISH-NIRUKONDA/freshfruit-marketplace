import { randomBytes } from 'node:crypto';
import { Router, raw } from 'express';
import mongoose from 'mongoose';
import { Product } from '../admin/models/product.model.js';
import { authorize } from '../../middleware/auth.middleware.js';
import { AppError, successResponse } from '../../utils/response.js';
import { requirePublishing } from './seller.eligibility.js';
import { imageFormats } from './imageFormats.js';

const Image = mongoose.model(
  'ProductImage',
  new mongoose.Schema({
    productId: { type: mongoose.Schema.Types.ObjectId, required: true },
    mime: { type: String, enum: Object.keys(imageFormats), required: true },
    content: { type: Buffer, select: false, required: true },
  })
);

const router = Router({ mergeParams: true });
const origin = process.env.PUBLIC_API_ORIGIN || 'http://localhost:' + (process.env.PORT || 5000);
const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// Only generated, attached catalog images are public. Never resolve client-supplied paths.
export const readProductImage = handle(async (req, res) => {
  const { imageId } = req.params;
  if (!mongoose.isObjectIdOrHexString(imageId)) throw new AppError('Image not found', 404);
  const product = await Product.findOne({ 'images._id': imageId }).select('_id').lean();
  const image =
    product &&
    (await Image.findOne({ _id: imageId, productId: product._id }).select('mime content'));
  if (!image) throw new AppError('Image not found', 404);
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  res.set('X-Content-Type-Options', 'nosniff');
  res.type(image.mime).send(image.content);
});

router.use(
  authorize('seller'),
  handle(async (req, res, next) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('Product not found', 404);
    if (!product.sellerId.equals(req.user._id)) throw new AppError('Not your product', 403);
    if (product.status === 'archived') throw new AppError('Restore the product first', 409);
    if (product.status === 'active') await requirePublishing(req.user._id);
    req.product = product;
    next();
  })
);

async function saveGallery(product, items) {
  const images = items.map(({ _id, url }, index) => ({ _id, url, isPrimary: index === 0 }));
  const change = {
    field: 'images',
    previousValue: product.images.map((item) => item.url),
    newValue: images.map((item) => item.url),
  };
  const result = await Product.updateOne(
    {
      _id: product._id,
      sellerId: product.sellerId,
      status: product.status,
      updatedAt: product.updatedAt,
      $expr: { $eq: [{ $ifNull: ['$images._id', []] }, product.images.map((item) => item._id)] },
    },
    { $set: { images }, $push: { updateHistory: { changes: [change], timestamp: new Date() } } },
    { runValidators: true }
  );
  if (!result.matchedCount) throw new AppError('Product changed. Reopen it and retry.', 409);
  return images;
}

const parseImage = raw({ type: Object.keys(imageFormats), limit: '5mb', inflate: false });
const upload = handle(async (req, res) => {
  const { product, body } = req;
  const mime = req.is(Object.keys(imageFormats));
  if (!mime || !Buffer.isBuffer(body) || !imageFormats[mime](body)) {
    throw new AppError('Upload a valid JPG, PNG or WebP image', 415);
  }
  const replaced = req.params.imageId && product.images.id(req.params.imageId);
  if (req.params.imageId && !replaced) throw new AppError('Image not found', 404);
  const retained = product.images.filter((item) => !item._id.equals(replaced?._id));
  if (retained.length >= 5) throw new AppError('Maximum five images per product', 400);
  const _id = new mongoose.Types.ObjectId(randomBytes(12));
  await Image.create({ _id, productId: product._id, mime, content: body });
  const url = origin + '/api/v1/product-images/' + _id;
  let images;
  try {
    images = await saveGallery(product, [...retained, { _id, url }]);
  } catch (error) {
    await Image.deleteOne({ _id });
    throw error;
  }
  if (replaced) await Image.deleteOne({ _id: replaced._id, productId: product._id });
  return successResponse(res, { statusCode: 201, data: { images } });
});
router.post('/', parseImage, upload);
router.put('/:imageId', parseImage, upload);

const changeImage = (remove) =>
  handle(async (req, res) => {
    const { product } = req;
    const image = product.images.id(req.params.imageId);
    if (!image) throw new AppError('Image not found', 404);
    const remaining = product.images.filter((item) => !item._id.equals(image._id));
    const images = await saveGallery(product, remove ? remaining : [image, ...remaining]);
    if (remove) await Image.deleteOne({ _id: image._id, productId: product._id });
    return successResponse(res, { data: { images } });
  });

router.delete('/:imageId', changeImage(true));
router.patch('/:imageId/primary', changeImage(false));
router.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return next(new AppError('Maximum image size is 5 MB', 413));
  next(err);
});

export default router;
