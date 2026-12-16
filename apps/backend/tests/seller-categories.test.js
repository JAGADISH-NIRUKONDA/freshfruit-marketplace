import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import sellerRoutes from '../src/modules/seller/seller.routes.js';
import adminRoutes from '../src/modules/admin/admin.routes.js';
import marketplace from '../src/modules/marketplace/marketplace.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

test('category permissions, active choices, seller relationships and deletion protection', async (t) => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_categories_test_' + id();
  await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, {
    autoIndex: false,
    serverSelectionTimeoutMS: 3000,
  });
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const seller = id(),
    admin = id();
  await User.collection.insertMany([
    { _id: seller, role: 'seller', isActive: true },
    { _id: admin, role: 'admin', email: 'admin@example.org', isActive: true },
  ]);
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
  const app = express();
  app.use(express.json());
  app.use('/admin', adminRoutes);
  app.use('/seller', sellerRoutes);
  app.use(marketplace, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (path, method = 'GET', body, userId = seller) =>
    fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization:
          'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev'),
      },
      body: JSON.stringify(body),
    });
  const manage = (path, method, body) => request('/admin/categories' + path, method, body, admin);
  const create = async (name, parentId) => {
    const response = await manage('', 'POST', { name, slug: name.toLowerCase(), parentId });
    assert.equal(response.status, 201);
    return (await response.json()).data._id;
  };
  assert.equal((await request('/admin/categories', 'POST', {})).status, 403);
  const fruit = await create('Fruit'),
    greens = await create('Greens');
  const citrus = await create('Citrus', fruit);
  assert.equal(
    (await manage('', 'POST', { name: 'Lime', slug: 'lime', parentId: citrus })).status,
    400
  );
  assert.equal((await manage('/' + fruit, 'DELETE')).status, 400);
  const directory = async () => (await (await request('/categories')).json()).data.categories;
  const roots = await directory();
  assert.equal(roots.length, 2);
  assert.equal(roots.find((cat) => cat.id === fruit).subcategories[0].id, citrus);
  const product = {
    name: 'Lime',
    price: 15,
    description: 'Fresh',
    categoryId: fruit,
    subcategoryId: citrus,
    harvestDate: '2026-12-10',
    expiryDate: '2026-12-20',
    unit: 'piece',
    availableQuantity: 10,
  };
  const add = (body) => request('/seller/products', 'POST', body);
  assert.equal((await add({ ...product, categoryId: greens })).status, 400);
  assert.equal((await manage('/' + citrus, 'PUT', { isActive: false })).status, 200);
  assert.equal((await directory()).find((cat) => cat.id === fruit).subcategories.length, 0);
  assert.equal((await add(product)).status, 400);
  await manage('/' + citrus, 'PUT', { isActive: true });
  const created = (await (await add(product)).json()).data.product;
  assert.equal(created.subcategoryName, 'Citrus');
  const edit = (body) => request('/seller/products/' + created.id, 'PUT', body);
  assert.equal((await edit({ subcategoryId: greens })).status, 400);
  assert.equal((await edit({ categoryId: greens })).status, 200);
  assert.equal((await Product.findById(created.id)).subcategoryId, null);
  await edit({ categoryId: fruit, subcategoryId: citrus });
  assert.equal((await (await request('/seller/products?category=greens')).json()).data.total, 0);
  assert.equal((await (await request('/seller/products?category=' + citrus)).json()).data.total, 1);
  await Product.updateOne({ _id: created.id }, { status: 'active' });
  const card = (await (await request('/products?category=citrus')).json()).data.products[0];
  assert.equal(card.categoryName, 'Fruit');
  assert.equal(card.subcategoryName, 'Citrus');
  await Product.updateOne({ _id: created.id }, { status: 'archived' });
  assert.equal((await manage('/' + citrus, 'PUT', { parentId: greens })).status, 400);
  assert.equal((await manage('/' + citrus, 'DELETE')).status, 400);
  assert.equal((await manage('/' + fruit, 'DELETE')).status, 400);
  assert.equal((await manage('/' + greens, 'DELETE')).status, 200);
});
