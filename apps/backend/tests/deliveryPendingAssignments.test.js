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

describe('Pending Delivery Assignments Counter API', () => {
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
        name: 'Pending Partner',
        email: `pend_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `86${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Pending Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07PN1111',
        drivingLicenceNumber: 'AP0720210077777',
      },
    });
    partnerToken = partnerRes.body.data.token;
    partnerId = partnerRes.body.data.user._id;
    createdUserIds.push(partnerId);

    const otherRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Other Pending Partner',
        email: `pend_other_${uniqueSuffix}@freshfruit.local`,
        phone: `85${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '20 Pending Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'scooter',
        vehicleRegistrationNumber: 'AP07PN2222',
        drivingLicenceNumber: 'AP0720210088888',
      },
    });
    otherPartnerId = otherRes.body.data.user._id;
    createdUserIds.push(otherPartnerId);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Pending Customer',
        email: `pend_cust_${uniqueSuffix}@freshfruit.local`,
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

  test('GET /api/v1/delivery/stats/pending-assignments rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/stats/pending-assignments');
    assert.equal(res.status, 401);
  });

  test('GET /api/v1/delivery/stats/pending-assignments rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/stats/pending-assignments', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('GET /api/v1/delivery/stats/pending-assignments returns 0 when no pending assignments exist', async () => {
    const res = await request('/api/v1/delivery/stats/pending-assignments', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.pendingAssignments, 0);
  });

  test('GET /api/v1/delivery/stats/pending-assignments counts only assigned status for authenticated partner', async () => {
    const docs = await DeliveryAssignment.insertMany([
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-P1-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'assigned',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-P2-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'assigned',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-PU-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'picked_up',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-IT-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'in_transit',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-DL-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'delivered',
        deliveredAt: new Date(),
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-FL-${uniqueSuffix}`,
        partnerId,
        partnerName: 'Pending Partner',
        status: 'failed',
      },
      {
        orderId: new mongoose.Types.ObjectId(),
        orderNumber: `FF-OP-${uniqueSuffix}`,
        partnerId: otherPartnerId,
        partnerName: 'Other Pending Partner',
        status: 'assigned',
      },
    ]);
    createdAssignmentIds.push(...docs.map((d) => d._id));

    const res = await request('/api/v1/delivery/stats/pending-assignments', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.pendingAssignments, 2);
  });
});
