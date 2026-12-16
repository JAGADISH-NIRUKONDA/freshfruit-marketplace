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
    headers: response.headers,
    body: data,
  };
};

describe('Delivery Partner Registration API (PR #91)', () => {
  const uniqueSuffix = Date.now();
  const validPayload = {
    name: 'Suresh Delivery',
    email: `delivery_${uniqueSuffix}@freshfruit.local`,
    phone: `98${String(uniqueSuffix).slice(-8)}`,
    password: 'Password123!',
    confirmPassword: 'Password123!',
    address: '12-34 MG Road, Brodipet',
    city: 'Guntur',
    state: 'Andhra Pradesh',
    pincode: '522002',
    vehicleType: 'motorcycle',
    vehicleRegistrationNumber: 'AP07AB1234',
    drivingLicenceNumber: 'AP0720200012345',
  };

  const createdUserIds = [];

  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await DeliveryPartner.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  test('POST /api/v1/auth/register/delivery-partner registers partner with pending status', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: validPayload,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token, 'Should return a JWT token');
    assert.equal(res.body.data.user.email, validPayload.email);
    assert.equal(res.body.data.user.role, 'delivery_partner');
    assert.equal(res.body.data.user.isVerified, false);
    assert.equal(res.body.data.user.passwordHash, undefined, 'passwordHash must not be exposed');
    assert.equal(res.body.data.deliveryPartner.verificationStatus, 'pending');
    assert.equal(res.body.data.deliveryPartner.vehicleType, 'motorcycle');

    createdUserIds.push(res.body.data.user._id);
  });

  test('POST /api/v1/auth/register/delivery-partner rejects duplicate email with 409', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        ...validPayload,
        phone: `97${String(uniqueSuffix).slice(-8)}`,
      },
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  test('POST /api/v1/auth/register/delivery-partner rejects duplicate mobile number with 409', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        ...validPayload,
        email: `other_${uniqueSuffix}@freshfruit.local`,
      },
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  test('POST /api/v1/auth/register/delivery-partner rejects invalid mobile number with 400', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        ...validPayload,
        email: `badphone_${uniqueSuffix}@freshfruit.local`,
        phone: '12345',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  test('POST /api/v1/auth/register/delivery-partner rejects missing required fields with 400', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Incomplete Partner',
        email: `incomplete_${uniqueSuffix}@freshfruit.local`,
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  test('POST /api/v1/auth/register/delivery-partner rejects password mismatch with 400', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        ...validPayload,
        email: `mismatch_${uniqueSuffix}@freshfruit.local`,
        phone: `96${String(uniqueSuffix).slice(-8)}`,
        confirmPassword: 'DifferentPassword123!',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  test('POST /api/v1/auth/register/delivery-partner ignores role=admin and assigns delivery_partner', async () => {
    const res = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        ...validPayload,
        email: `noadmin_${uniqueSuffix}@freshfruit.local`,
        phone: `95${String(uniqueSuffix).slice(-8)}`,
        role: 'admin',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'delivery_partner');
    createdUserIds.push(res.body.data.user._id);
  });
});
