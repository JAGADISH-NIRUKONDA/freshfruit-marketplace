import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import sellerRoutes from '../src/modules/seller/seller.routes.js';
import marketplace from '../src/modules/marketplace/marketplace.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64'
);
const webp = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');

test('seller gallery validates uploads, ownership, replacement and public previews', async (t) => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_images_test_' + id();
  await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, {
    autoIndex: false,
    serverSelectionTimeoutMS: 3000,
  });
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const seller = id(),
    other = id();
  await User.collection.insertMany(
    [seller, other].map((_id) => ({ _id, role: 'seller', isActive: true }))
  );
  await FarmerProfile.collection.insertOne({
    userId: seller, verificationStatus: 'approved', onboarding: { submittedAt: new Date() },
  });
  await SellerDocument.collection.insertMany(
    ['business-registration', 'identity-proof'].map(kind => ({
      sellerId: seller, kind, status: 'VERIFIED', revision: id(),
    }))
  );
  const product = await Product.create({
    name: 'Pears',
    sellerId: seller,
    categoryId: id(),
    price: 35,
    status: 'pending_approval',
  });
  const app = express();
  app.use(express.json());
  app.use('/api/v1/seller', sellerRoutes);
  app.use('/api/v1', marketplace);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';
  const call = (method, path, body, userId = seller, mime = 'image/png') => {
    const headers = { 'Content-Type': mime };
    if (userId)
      headers.Authorization =
        'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev');
    return fetch(base + '/seller/products/' + product.id + '/images' + path, {
      method,
      headers,
      body,
    });
  };
  assert.equal((await call('POST', '', png, null)).status, 401);
  assert.equal((await call('POST', '', png, other)).status, 403);
  assert.equal((await call('POST', '', png, seller, 'image/jpeg')).status, 415);
  assert.equal((await call('POST', '', Buffer.alloc(5242881))).status, 413);
  const jpeg = Buffer.from(
    '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q==',
    'base64'
  );
  assert.equal((await call('POST', '', jpeg, seller, 'image/jpeg')).status, 201);
  for (let n = 0; n < 4; n++) assert.equal((await call('POST', '', png)).status, 201);
  assert.equal((await call('POST', '', png)).status, 400);
  const stored = await Product.findById(product.id);
  assert.equal(stored.images.length, 5);
  const last = stored.images[4];
  const path = '/' + last.id;
  const preview = () => fetch(base + '/product-images' + path);
  assert.deepEqual(Buffer.from(await (await preview()).arrayBuffer()), png);
  assert.equal((await call('PATCH', path + '/primary', undefined, other)).status, 403);
  assert.equal((await call('PATCH', path + '/primary')).status, 200);
  assert.equal((await call('DELETE', path, undefined, other)).status, 403);
  assert.equal((await call('PUT', path, Buffer.from('invalid'))).status, 415);
  const primary = await Product.findById(product.id);
  assert.equal(primary.images[0].url, last.url);
  assert.equal(primary.images.filter((item) => item.isPrimary).length, 1);
  assert.equal(
    (await call('PUT', '/' + stored.images[0].id, webp, seller, 'image/webp')).status,
    201
  );
  await Product.updateOne({ _id: product.id }, { status: 'active' });
  const list = await (await fetch(base + '/products')).json();
  assert.equal(list.data.products[0].image, last.url);
  const details = await (await fetch(base + '/products/' + product.id)).json();
  assert.equal(details.data.product.images.length, 5);
  assert.equal(details.data.product.images[0], last.url);
  await Product.updateOne({ _id: product.id }, { status: 'pending_approval' });
  assert.equal((await call('DELETE', path)).status, 200);
  assert.equal((await preview()).status, 404);
  const remaining = await Product.findById(product.id);
  assert.equal(remaining.images.length, 4);
  assert.equal(remaining.images[0].isPrimary, true);
  assert.equal(await mongoose.model('ProductImage').countDocuments(), 4);
});
