import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import routes from '../src/modules/seller/seller.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Category } from '../src/modules/admin/models/category.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

test('product creation validates the request and requires seller approval before listing', async (t) => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_creation_test_' + id();
  await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, {
    autoIndex: false,
    serverSelectionTimeoutMS: 3000,
  });
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const seller = id(),
    other = id(),
    admin = id();
  await User.collection.insertMany([
    { _id: seller, role: 'seller', isActive: true },
    { _id: other, role: 'seller', isActive: true },
    { _id: admin, role: 'admin', isActive: true },
  ]);
  await FarmerProfile.collection.insertOne({
    userId: seller,
    verificationStatus: 'approved',
    onboarding: { submittedAt: new Date() },
  });
  await SellerDocument.collection.insertMany(
    ['business-registration', 'identity-proof'].map((kind) => ({
      sellerId: seller,
      kind,
      revision: id(),
      status: 'VERIFIED',
    }))
  );
  const category = await Category.create({ name: 'Fruit', slug: 'fruit' });
  const app = express();
  app.use(express.json(), routes, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const request = (userId, body, method = 'POST', path = '') => {
    const headers = { 'Content-Type': 'application/json' };
    if (userId)
      headers.Authorization =
        'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev');
    return fetch('http://127.0.0.1:' + server.address().port + '/products' + path, {
      method,
      headers,
      body: JSON.stringify(body),
    });
  };
  const product = {
    name: ' Pears ',
    categoryId: category.id,
    description: 'Fresh pears',
    price: 45.5,
    unit: 'kg',
    availableQuantity: 0,
    harvestDate: '2026-12-01',
    expiryDate: '2026-12-15',
    status: 'active',
    sellerId: other,
  };
  assert.equal((await request(null, product)).status, 401);
  for (const user of [admin, other]) assert.equal((await request(user, product)).status, 403);
  for (const invalid of [
    { name: ' ' },
    { description: '' },
    { price: 0 },
    { price: -2 },
    { price: 'abc' },
    { availableQuantity: -1 },
    { availableQuantity: null },
    { categoryId: id() },
    { unit: 'box' },
    { harvestDate: '2026-02-30' },
    { expiryDate: '2026-12-01' },
    { expiryDate: undefined },
  ]) {
    assert.equal(
      (await request(seller, { ...product, ...invalid })).status,
      400,
      JSON.stringify(invalid)
    );
  }
  assert.equal(await Product.countDocuments(), 0);
  const response = await request(seller, product);
  assert.equal(response.status, 201);
  const { data } = await response.json();
  const saved = await Product.findById(data.product.id);
  assert.ok(saved.sellerId.equals(seller));
  assert.equal(saved.status, 'pending_approval');
  assert.equal(saved.availableQuantity, 0);
  assert.equal(saved.name, 'Pears');
  assert.equal(saved.harvestDate.toISOString().slice(0, 10), product.harvestDate);
  assert.equal(saved.expiryDate.toISOString().slice(0, 10), product.expiryDate);
  assert.equal((await request(seller, { status: 'active' }, 'PUT', '/' + saved.id)).status, 403);
  const list = await (await request(seller, undefined, 'GET')).json();
  assert.equal(list.data.products[0].status, 'pending_approval');
});
