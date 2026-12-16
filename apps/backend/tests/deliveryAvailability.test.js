import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dotenv from 'dotenv';
dotenv.config();

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/modules/auth/user.model.js';
import { DeliveryPartner } from '../src/modules/delivery/deliveryPartner.model.js';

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

describe('Delivery Partner Online/Offline Availability API', () => {
  const uniqueSuffix = Date.now();
  const createdUserIds = [];
  let partnerToken = '';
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
        name: 'Availability Partner',
        email: `avail_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `94${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Main Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07XY9999',
        drivingLicenceNumber: 'AP0720210099999',
      },
    });
    partnerToken = partnerRes.body.data.token;
    createdUserIds.push(partnerRes.body.data.user._id);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Regular Customer',
        email: `avail_customer_${uniqueSuffix}@freshfruit.local`,
        password: 'Password123!',
        role: 'customer',
      },
    });
    customerToken = customerRes.body.data.token;
    createdUserIds.push(customerRes.body.data.user._id);
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await DeliveryPartner.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  test('GET /api/v1/delivery/availability rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/availability');
    assert.equal(res.status, 401);
  });

  test('PATCH /api/v1/delivery/availability rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/availability', {
      method: 'PATCH',
      body: { isAvailable: true },
    });
    assert.equal(res.status, 401);
  });

  test('PATCH /api/v1/delivery/availability rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/availability', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { isAvailable: true },
    });
    assert.equal(res.status, 403);
  });

  test('GET /api/v1/delivery/availability returns initial false status for delivery partner', async () => {
    const res = await request('/api/v1/delivery/availability', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.isAvailable, false);
  });

  test('PATCH /api/v1/delivery/availability updates status to Online (true) and persists', async () => {
    const patchRes = await request('/api/v1/delivery/availability', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: { isAvailable: true },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.isAvailable, true);

    const getRes = await request('/api/v1/delivery/availability', {
      headers: { Authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.isAvailable, true);
  });

  test('PATCH /api/v1/delivery/availability updates status to Offline (false) and rejects invalid body', async () => {
    const patchRes = await request('/api/v1/delivery/availability', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: { isAvailable: false },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.isAvailable, false);

    const badRes = await request('/api/v1/delivery/availability', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: { isAvailable: 'yes' },
    });
    assert.equal(badRes.status, 400);
  });
});
