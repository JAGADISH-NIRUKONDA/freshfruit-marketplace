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

describe("Today's Completed Deliveries Counter API", () => {
  const uniqueSuffix = Date.now();
  const createdUserIds = [];
  const createdAssignmentIds = [];
  let partnerToken = '';
  let partnerId = '';
  let otherPartnerId = '';
  let customerToken = '';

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
        name: 'Counter Partner',
        email: `cnt_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `90${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Counter Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07CN1111',
        drivingLicenceNumber: 'AP0720210033333',
      },
    });
    partnerToken = partnerRes.body.data.token;
    partnerId = partnerRes.body.data.user._id;
    createdUserIds.push(partnerId);

    const otherRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Other Counter Partner',
        email: `cnt_other_${uniqueSuffix}@freshfruit.local`,
        phone: `89${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '20 Counter Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'scooter',
        vehicleRegistrationNumber: 'AP07CN2222',
        drivingLicenceNumber: 'AP0720210044444',
      },
    });
    otherPartnerId = otherRes.body.data.user._id;
    createdUserIds.push(otherPartnerId);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Counter Customer',
        email: `cnt_cust_${uniqueSuffix}@freshfruit.local`,
        password: 'Password123!',
        role: 'customer',
      },
    });
    customerToken = customerRes.body.data.token;
    createdUserIds.push(customerRes.body.data.user._id);
  });

  after(async () => {
    if (createdAssignmentIds.length > 0) {
      await DeliveryAssignment.deleteMany({ _id: { $in: createdAssignmentIds } });
    }
    if (createdUserIds.length > 0) {
      await DeliveryPartner.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  test('GET /api/v1/delivery/stats/today-completed rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/stats/today-completed');
    assert.equal(res.status, 401);
  });

  test('GET /api/v1/delivery/stats/today-completed rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/stats/today-completed', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('GET /api/v1/delivery/stats/today-completed returns 0 when no completed deliveries exist', async () => {
    const res = await request('/api/v1/delivery/stats/today-completed', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.todayCompletedDeliveries, 0);
  });

  test('GET /api/v1/delivery/stats/today-completed counts only today delivered orders for authenticated partner', async () => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    const docs = await DeliveryAssignment.insertMany([
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-T1-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Counter Partner',
        status: 'delivered',
        deliveredAt: now,
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-T2-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Counter Partner',
        status: 'delivered',
        deliveredAt: now,
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-Y1-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Counter Partner',
        status: 'delivered',
        deliveredAt: yesterday,
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-IT-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Counter Partner',
        status: 'in_transit',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-O1-${uniqueSuffix}`,
        partnerId: otherPartnerId,
        partnerName: 'Other Counter Partner',
        status: 'delivered',
        deliveredAt: now,
      },
    ]);
    createdAssignmentIds.push(...docs.map((d) => d._id));

    const res = await request('/api/v1/delivery/stats/today-completed', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.todayCompletedDeliveries, 2);
  });
});
