import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import sellerRoutes from '../src/modules/seller/seller.routes.js';
import marketplace from '../src/modules/marketplace/marketplace.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { Order } from '../src/modules/admin/models/order.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

test('archive and soft delete preserve orders, stock and approval state', async (t) => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_archive_test_' + id();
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
  const product = await Product.create({
    name: 'Pears',
    sellerId: seller,
    categoryId: id(),
    price: 35,
    availableQuantity: 7,
    reservedQuantity: 2,
    status: 'active',
  });
  const order = {
    _id: id(),
    items: [{ productId: product._id, sellerId: seller, quantity: 2, subtotal: 70 }],
    status: 'delivered',
  };
  await Order.collection.insertOne(order);
  const app = express();
  app.use(express.json());
  app.use('/seller', sellerRoutes);
  app.use(marketplace, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const request = (path, method = 'GET', userId = seller) => {
    const headers = {};
    if (userId)
      headers.Authorization =
        'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev');
    return fetch('http://127.0.0.1:' + server.address().port + path, { method, headers });
  };
  const list = async (path, userId) => (await (await request(path, 'GET', userId)).json()).data;
  const path = '/seller/products/' + product.id;
  assert.equal((await list('/products')).total, 0, 'unverified seller must not be visible');
  assert.equal((await request(path, 'DELETE', null)).status, 401);
  assert.equal((await request(path, 'DELETE', other)).status, 403);
  assert.equal((await request(path + '/archive', 'PATCH', other)).status, 403);
  assert.equal((await request(path, 'DELETE')).status, 200);
  const archived = await Product.findById(product.id);
  assert.equal(archived.status, 'archived');
  assert.ok(archived.archivedAt);
  assert.equal(archived.availableQuantity, 7);
  assert.equal(archived.reservedQuantity, 2);
  assert.deepEqual(await Order.collection.findOne({ _id: order._id }), order);
  assert.equal((await list('/products')).total, 0);
  assert.equal((await list('/seller/products')).total, 0);
  assert.equal((await list('/seller/products?status=archived')).total, 1);
  assert.equal((await list('/seller/products?status=archived', other)).total, 0);
  assert.equal((await list('/seller/stats')).totalProducts, 0);
  assert.equal((await request(path + '/restore', 'PATCH', other)).status, 403);
  assert.equal((await request(path + '/restore', 'PATCH')).status, 403);
  await FarmerProfile.collection.insertOne({
    userId: seller,
    verificationStatus: 'approved',
    onboarding: { submittedAt: new Date() },
  });
  await SellerDocument.collection.insertMany(
    ['identity-proof', 'business-registration'].map((kind) => ({
      kind,
      sellerId: seller,
      revision: id(),
      status: 'VERIFIED',
    }))
  );
  assert.equal((await request(path + '/restore', 'PATCH')).status, 200);
  assert.equal((await list('/products')).total, 1);
  await Product.updateOne({ _id: product.id }, { status: 'pending_approval' });
  assert.equal((await request(path + '/archive', 'PATCH')).status, 200);
  assert.equal((await request(path, 'DELETE')).status, 409);
  assert.equal((await request(path + '/restore', 'PATCH')).status, 200);
  const restored = await Product.findById(product.id);
  assert.equal(restored.status, 'pending_approval');
  assert.equal(restored.archivedAt, undefined);
  assert.equal(restored.availableQuantity, 7);
});
