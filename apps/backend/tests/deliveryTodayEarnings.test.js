import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/modules/auth/user.model.js';
import { DeliveryPartner } from '../src/modules/delivery/deliveryPartner.model.js';
import { DeliveryAssignment } from '../src/modules/admin/models/delivery.model.js';
import { Order } from '../src/modules/admin/models/order.model.js';

let server;
let baseUrl;

const request = async (path, options = {}) => {
  const url = `${baseUrl}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => null);
  return {
    status: response.status,
    body: data,
  };
};

describe("Delivery Partner Today's Earnings API", () => {
  const uniqueSuffix = Date.now();
  const createdUserIds = [];
  const createdOrderIds = [];
  const createdAssignmentIds = [];
  let partnerToken = '';
  let partnerId = '';
  let otherPartnerId = '';
  let customerToken = '';
  let customerId = '';

  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const partnerRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Earnings Partner',
        email: `earn_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `88${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Earnings Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07ER1111',
        drivingLicenceNumber: 'AP0720210055555',
      },
    });
    partnerToken = partnerRes.body.data.token;
    partnerId = partnerRes.body.data.user._id;
    createdUserIds.push(partnerId);

    const otherRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Other Earnings Partner',
        email: `earn_other_${uniqueSuffix}@freshfruit.local`,
        phone: `87${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '20 Earnings Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'scooter',
        vehicleRegistrationNumber: 'AP07ER2222',
        drivingLicenceNumber: 'AP0720210066666',
      },
    });
    otherPartnerId = otherRes.body.data.user._id;
    createdUserIds.push(otherPartnerId);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Earnings Customer',
        email: `earn_cust_${uniqueSuffix}@freshfruit.local`,
        password: 'Password123!',
        role: 'customer',
      },
    });
    customerToken = customerRes.body.data.token;
    customerId = customerRes.body.data.user._id;
    createdUserIds.push(customerId);
  });

  after(async () => {
    if (createdAssignmentIds.length > 0) {
      await DeliveryAssignment.deleteMany({ _id: { $in: createdAssignmentIds } });
    }
    if (createdOrderIds.length > 0) {
      await Order.deleteMany({ _id: { $in: createdOrderIds } });
    }
    if (createdUserIds.length > 0) {
      await DeliveryPartner.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  test('GET /api/v1/delivery/stats/today-earnings rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/stats/today-earnings');
    assert.equal(res.status, 401);
  });

  test('GET /api/v1/delivery/stats/today-earnings rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/stats/today-earnings', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('GET /api/v1/delivery/stats/today-earnings returns 0 when no eligible earnings exist', async () => {
    const res = await request('/api/v1/delivery/stats/today-earnings', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.todayEarnings, 0);
  });

  test('GET /api/v1/delivery/stats/today-earnings sums deliveryCharge only for today delivered orders of authenticated partner', async () => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    const makeOrder = async (num, deliveryCharge) => {
      const order = await Order.create({
        orderNumber: num,
        customerId,
        customerName: 'Earnings Customer',
        customerEmail: `earn_cust_${uniqueSuffix}@freshfruit.local`,
        items: [
          {
            productId: new mongoose.Types.ObjectId(),
            productName: 'Apples',
            unitPrice: 100,
            quantity: 1,
            subtotal: 100,
            sellerId: new mongoose.Types.ObjectId(),
          },
        ],
        shippingAddress: {
          recipientName: 'Earnings Customer',
          phone: '9876543210',
          street: '10 Main St',
          city: 'Guntur',
          state: 'AP',
          pincode: '522002',
        },
        subtotal: 100,
        deliveryCharge,
        totalAmount: 100 + deliveryCharge,
      });
      createdOrderIds.push(order._id);
      return order;
    };

    const o1 = await makeOrder(`ORD-E1-${uniqueSuffix}`, 45);
    const o2 = await makeOrder(`ORD-E2-${uniqueSuffix}`, 60);
    const oYest = await makeOrder(`ORD-EY-${uniqueSuffix}`, 50);
    const oInTransit = await makeOrder(`ORD-EIT-${uniqueSuffix}`, 70);
    const oOther = await makeOrder(`ORD-EO-${uniqueSuffix}`, 80);

    const assignments = await DeliveryAssignment.insertMany([
      {
        orderId: o1._id,
        orderNumber: o1.orderNumber,
        partnerId,
        partnerName: 'Earnings Partner',
        status: 'delivered',
        deliveredAt: now,
      },
      {
        orderId: o2._id,
        orderNumber: o2.orderNumber,
        partnerId,
        partnerName: 'Earnings Partner',
        status: 'delivered',
        deliveredAt: now,
      },
      {
        orderId: oYest._id,
        orderNumber: oYest.orderNumber,
        partnerId,
        partnerName: 'Earnings Partner',
        status: 'delivered',
        deliveredAt: yesterday,
      },
      {
        orderId: oInTransit._id,
        orderNumber: oInTransit.orderNumber,
        partnerId,
        partnerName: 'Earnings Partner',
        status: 'in_transit',
      },
      {
        orderId: oOther._id,
        orderNumber: oOther.orderNumber,
        partnerId: otherPartnerId,
        partnerName: 'Other Earnings Partner',
        status: 'delivered',
        deliveredAt: now,
      },
    ]);
    createdAssignmentIds.push(...assignments.map((a) => a._id));

    const res = await request('/api/v1/delivery/stats/today-earnings', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.todayEarnings, 105);
  });
});
