import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import jwt from 'jsonwebtoken';
import routes from '../src/modules/seller/seller.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Order } from '../src/modules/admin/models/order.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

test('seller stats isolate mixed orders and include only delivered sales', async (t) => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_stats_test_' + id();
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
  await User.collection.insertMany([
    { _id: seller, role: 'seller', isActive: true },
    { _id: other, role: 'customer', isActive: true },
  ]);
  const app = express();
  app.use(routes, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const request = (userId) => {
    const token = jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback-secret-for-dev');
    return fetch(`http://127.0.0.1:${server.address().port}/stats?sellerId=${other}`, {
      headers: { Authorization: 'Bearer ' + token },
    });
  };
  assert.equal((await request(other)).status, 403);
  const empty = (await (await request(seller)).json()).data;
  assert.equal(empty.totalProducts, 0);
  assert.equal(empty.totalOrders, 0);
  assert.equal(empty.totalRevenue, 0);
  assert.deepEqual(empty.recentOrders, []);

  await Product.collection.insertMany([
    { sellerId: seller, status: 'active', availableQuantity: 10 },
    { sellerId: seller, status: 'active', availableQuantity: 0 },
    { sellerId: seller, status: 'pending_approval', availableQuantity: 20 },
    { sellerId: other, status: 'active', availableQuantity: 1 },
  ]);
  const mine = { sellerId: seller, subtotal: 25.75, quantity: 2 };
  const theirs = { sellerId: other, subtotal: 900, quantity: 8 };
  const statuses = [
    'pending',
    'pending_payment',
    'cancelled',
    'processing',
    'delivered',
    'delivered',
  ];
  await Order.collection.insertMany([
    ...statuses.map((status, index) => ({
      orderNumber: 'O' + index,
      status,
      createdAt: new Date(index * 1000),
      paymentStatus: index === 4 ? 'refunded' : 'paid',
      items: [mine, mine, theirs],
    })),
    { orderNumber: 'private', status: 'delivered', items: [theirs], createdAt: new Date() },
  ]);
  const { data } = await (await request(seller)).json();
  assert.equal(data.totalProducts, 3);
  assert.equal(data.activeProducts, 2);
  assert.equal(data.pendingProducts, 1);
  assert.equal(data.lowStockProducts, 1);
  assert.equal(data.outOfStockProducts, 1);
  assert.equal(data.totalOrders, 6);
  assert.equal(data.pendingOrders, 2);
  assert.equal(data.completedOrders, 2);
  assert.equal(data.totalRevenue, 51.5);
  assert.deepEqual(
    data.recentOrders.map((row) => row.orderNumber),
    ['O5', 'O4', 'O3', 'O2', 'O1']
  );
  for (const row of data.recentOrders) {
    assert.equal(row.subtotal, 51.5);
    assert.equal(row.quantity, 4);
    assert.ok(!('items' in row));
  }
});
