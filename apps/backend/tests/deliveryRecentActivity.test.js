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

describe('Recent Delivery Activity API', () => {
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
        name: 'Activity Partner',
        email: `act_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `84${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Activity Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07AC1111',
        drivingLicenceNumber: 'AP0720210099991',
      },
    });
    partnerToken = partnerRes.body.data.token;
    partnerId = partnerRes.body.data.user._id;
    createdUserIds.push(partnerId);

    const otherRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Other Activity Partner',
        email: `act_other_${uniqueSuffix}@freshfruit.local`,
        phone: `83${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '20 Activity Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'scooter',
        vehicleRegistrationNumber: 'AP07AC2222',
        drivingLicenceNumber: 'AP0720210099992',
      },
    });
    otherPartnerId = otherRes.body.data.user._id;
    createdUserIds.push(otherPartnerId);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Activity Customer',
        email: `act_cust_${uniqueSuffix}@freshfruit.local`,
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

  test('GET /api/v1/delivery/recent-activity rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/recent-activity');
    assert.equal(res.status, 401);
  });

  test('GET /api/v1/delivery/recent-activity rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/recent-activity', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('GET /api/v1/delivery/recent-activity returns empty array when no activity exists', async () => {
    const res = await request('/api/v1/delivery/recent-activity', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.activities, []);
  });

  test('GET /api/v1/delivery/recent-activity returns latest 5 deliveries for authenticated partner only', async () => {
    const docs = await DeliveryAssignment.insertMany([
      ...Array.from({ length: 6 }, (_, i) => ({
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-ACT-${i + 1}-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Activity Partner',
        status: i % 2 === 0 ? 'delivered' : 'assigned',
        deliveredAt: i % 2 === 0 ? new Date() : undefined,
      })),
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-OTHER-${uniqueSuffix}`,
        partnerId: otherPartnerId,
        partnerName: 'Other Activity Partner',
        status: 'delivered',
        deliveredAt: new Date(),
      },
    ]);
    createdAssignmentIds.push(...docs.map((d) => d._id));

    const res = await request('/api/v1/delivery/recent-activity', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.activities.length, 5);
    assert.ok(
      res.body.data.activities.every((a) => !a.orderNumber.includes('FF-OTHER-')),
      'Should not include other partner deliveries'
    );
  });
});
