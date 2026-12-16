import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import routes from '../src/modules/seller/seller.routes.js';
import adminRoutes from '../src/modules/admin/admin.routes.js';
import marketplace from '../src/modules/marketplace/marketplace.routes.js';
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
    { _id: admin, role: 'admin', email: 'reviewer@example.test', isActive: true },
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
  app.use('/market', marketplace);
  app.use('/admin', express.json(), adminRoutes, errorHandler);
  app.use(express.json(), routes, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const request = (userId, body, method = 'POST', path = '') => {
    const headers = { 'Content-Type': 'application/json' };
    if (userId)
      headers.Authorization =
        'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev');
    const resource = path.endsWith('/status') ? '/admin/products' : method === 'PATCH' ? '/inventory' : '/products';
    return fetch('http://127.0.0.1:' + server.address().port + resource + path, {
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
  assert.equal((await Product.findById(saved.id).lean()).nutrition, undefined);
  assert.equal(saved.availableQuantity, 0);
  assert.equal(saved.name, 'Pears');
  assert.equal(saved.harvestDate.toISOString().slice(0, 10), product.harvestDate);
  assert.equal(saved.expiryDate.toISOString().slice(0, 10), product.expiryDate);
  assert.equal((await request(seller, { status: 'active' }, 'PUT', '/' + saved.id)).status, 403);
  const list = await (await request(seller, undefined, 'GET')).json();
  assert.equal(list.data.products[0].status, 'pending_approval');

  await t.test('approval is admin-only and publication requires continued eligibility', async () => {
    const created = (await (await request(seller, product)).json()).data.product;
    const path = '/' + created.id;
    const review = (status, rejectionReason, actor = admin) =>
      request(actor, { status, rejectionReason }, 'PATCH', path + '/status');
    const approval = async () => (await (await request(seller, undefined, 'GET', path + '/approval-status')).json()).data;
    const resubmit = actor => request(actor, {}, 'POST', path + '/resubmit');
    const publicProduct = () => fetch('http://127.0.0.1:' + server.address().port + '/market/products' + path);
    assert.equal(created.approvalStatus, 'PENDING');
    assert.ok(created.submittedAt);
    assert.equal((await publicProduct()).status, 404);
    assert.equal((await review('active', '', seller)).status, 403);
    assert.equal((await review('rejected', '  ')).status, 400);
    assert.equal((await review('rejected', 'Correct the name')).status, 200);
    const rejected = await approval();
    assert.equal(rejected.approvalStatus, 'REJECTED');
    assert.ok(rejected.reviewedAt);
    assert.equal(rejected.rejectionReason, 'Correct the name');
    assert.equal((await request(other, undefined, 'GET', path + '/approval-status')).status, 404);
    assert.equal((await resubmit(other)).status, 403);
    const filtered = await request(seller, undefined, 'GET', '?approvalStatus=REJECTED');
    assert.deepEqual((await filtered.json()).data.products.map(p => p.id), [created.id]);
    assert.equal((await request(seller, { name: 'Local pears' }, 'PUT', path)).status, 200);
    assert.equal((await resubmit(seller)).status, 200);
    assert.equal((await resubmit(seller)).status, 409);
    const pending = await approval();
    assert.equal(pending.approvalStatus, 'PENDING');
    assert.equal(pending.reviewedAt, null);
    assert.equal(pending.rejectionReason, '');
    assert.equal((await review('active')).status, 200);
    assert.equal((await approval()).approvalStatus, 'APPROVED');
    assert.equal((await publicProduct()).status, 200);
    await FarmerProfile.updateOne({ userId: seller }, { verificationStatus: 'suspended' });
    assert.equal((await publicProduct()).status, 404);
    await FarmerProfile.updateOne({ userId: seller }, { verificationStatus: 'approved' });
  });

  await t.test('optional product details persist and partial edits preserve other nutrients', async () => {
    const nutrition = {
      calories: 0, carbs: 12.5, fat: 0, fiber: 2, protein: 1, sugar: 6,
      vitamins: 'Vitamin C', minerals: 'Potassium', storageTips: 'Keep refrigerated',
    };
    for (const key of ['calories', 'carbs', 'fat', 'fiber', 'protein', 'sugar']) {
      const invalid = await request(seller, { ...product, nutrition: { [key]: -0.1 } });
      assert.equal(invalid.status, 400);
    }
    const response = await request(seller, {
      ...product, description: 'Fresh pears. '.repeat(100), nutrition, variety: 'Bartlett',
      origin: 'Himachal Pradesh', shelfLifeDays: 5,
    });
    assert.equal(response.status, 201);
    const { data: { product: created } } = await response.json();
    const path = '/' + created.id;
    const edit = (body, user = seller) => request(user, body, 'PUT', path);
    assert.equal((await edit({ nutrition: { sugar: 1 } }, other)).status, 403);
    assert.equal((await edit({ nutrition: { fat: -1 } })).status, 400);
    assert.equal((await edit({ shelfLifeDays: -1 })).status, 400);
    assert.equal((await edit({ nutrition: { sugar: null, fiber: 3 } })).status, 200);
    const updated = (await (await request(seller, undefined, 'GET', path)).json()).data.product;
    assert.equal(updated.nutrition.fiber, '3g');
    assert.equal(updated.nutrition.carbs, '12.5g');
    assert.equal(updated.nutrition.calories, 0);
    assert.equal(updated.updateHistory[0].changes[0].field, 'nutrition.fiber');
    await Product.updateOne({ _id: created.id }, { status: 'active' });
    const details = await fetch('http://127.0.0.1:' + server.address().port + '/market/products' + path);
    const displayed = (await details.json()).data.product;
    assert.equal(displayed.variety, 'Bartlett');
    assert.equal(displayed.origin, 'Himachal Pradesh');
    assert.equal(displayed.shelfLifeDays, 5);
    assert.equal(displayed.nutrition.sugar, undefined);
    assert.equal(displayed.nutrition.fat, '0g');
    assert.equal(displayed.nutrition.storageTips, nutrition.storageTips);
    assert.equal(displayed.nutrition.vitamins, nutrition.vitamins);
    assert.equal(displayed.nutrition.minerals, nutrition.minerals);
  });

  await t.test(
    'only the owner can edit and read history, with no stale or invalid writes',
    async () => {
      const path = '/' + saved.id;
      const edit = (body) => request(seller, body, 'PUT', path);
      assert.equal((await request(other, undefined, 'GET', path)).status, 403);
      assert.equal((await request(other, { price: 1 }, 'PUT', path)).status, 403);
      assert.equal((await request(null, { price: 1 }, 'PUT', path)).status, 401);
      for (const invalid of [
        { price: 0 },
        { availableQuantity: -1 },
        { name: ' ' },
        { description: '' },
        { harvestDate: '2026-12-16' },
        { expiryDate: '2026-02-30' },
        { categoryId: id() },
        { sellerId: other },
        { updateHistory: [] },
      ]) {
        assert.equal((await edit(invalid)).status, 400);
      }
      const next = await Category.create({ name: 'Local', slug: 'local' });
      const changes = {
        name: 'Local pears',
        description: 'Ripe pears',
        price: 50,
        availableQuantity: 8,
        categoryId: next.id,
        harvestDate: '2026-12-02',
        expiryDate: '2026-12-20',
      };
      const response = await edit({ ...changes, updatedAt: saved.updatedAt });
      assert.equal(response.status, 200);
      const updated = (await response.json()).data.product;
      assert.equal(updated.status, 'pending_approval');
      assert.equal(updated.categoryId, next.id);
      assert.equal(updated.updateHistory.length, 1);
      const [entry] = updated.updateHistory;
      assert.ok(Date.parse(entry.timestamp));
      for (const [field, value] of Object.entries(changes)) {
        const change = entry.changes.find((item) => item.field === field);
        assert.equal(change.previousValue, field === 'name' ? 'Pears' : product[field]);
        assert.equal(change.newValue, value);
      }
      assert.equal((await edit({ price: 60, updatedAt: saved.updatedAt })).status, 409);
      assert.equal((await edit(changes)).status, 200);
      const details = await (await request(seller, undefined, 'GET', path)).json();
      assert.deepEqual(details.data.product.updateHistory, updated.updateHistory);
      assert.equal((await Product.findById(saved.id).lean()).updateHistory, undefined);
      const stock = await request(seller, { delta: -10 }, 'PATCH', path + '/adjust');
      assert.equal(stock.status, 200);
      const afterStock = (await (await request(seller, undefined, 'GET', path)).json()).data
        .product;
      assert.equal(afterStock.availableQuantity, 0);
      assert.equal(afterStock.status, 'pending_approval');
      assert.deepEqual(afterStock.updateHistory[1].changes, [
        { field: 'availableQuantity', previousValue: 8, newValue: 0 },
      ]);
    }
  );
});
