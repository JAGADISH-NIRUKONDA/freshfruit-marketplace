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

describe('Delivery Partner Profile Edit API', () => {
  const uniqueSuffix = Date.now();
  const createdUserIds = [];
  let partnerToken = '';
  let otherPartnerPhone = `93${String(uniqueSuffix).slice(-8)}`;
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
        name: 'Profile Partner',
        email: `prof_partner_${uniqueSuffix}@freshfruit.local`,
        phone: `92${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '10 Old Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'motorcycle',
        vehicleRegistrationNumber: 'AP07PR1111',
        drivingLicenceNumber: 'AP0720210011111',
      },
    });
    partnerToken = partnerRes.body.data.token;
    createdUserIds.push(partnerRes.body.data.user._id);

    const otherRes = await request('/api/v1/auth/register/delivery-partner', {
      method: 'POST',
      body: {
        name: 'Other Partner',
        email: `other_partner_${uniqueSuffix}@freshfruit.local`,
        phone: otherPartnerPhone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        address: '20 Other Road',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522002',
        vehicleType: 'scooter',
        vehicleRegistrationNumber: 'AP07PR2222',
        drivingLicenceNumber: 'AP0720210022222',
      },
    });
    createdUserIds.push(otherRes.body.data.user._id);

    const customerRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Customer User',
        email: `prof_cust_${uniqueSuffix}@freshfruit.local`,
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

  test('PATCH /api/v1/delivery/profile rejects unauthenticated request with 401', async () => {
    const res = await request('/api/v1/delivery/profile', {
      method: 'PATCH',
      body: { name: 'New Name', phone: '9876543210', address: 'New Address 123' },
    });
    assert.equal(res.status, 401);
  });

  test('PATCH /api/v1/delivery/profile rejects customer role with 403', async () => {
    const res = await request('/api/v1/delivery/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { name: 'New Name', phone: '9876543210', address: 'New Address 123' },
    });
    assert.equal(res.status, 403);
  });

  test('PATCH /api/v1/delivery/profile updates name, phone, address and preserves role/verification', async () => {
    const newPhone = `91${String(uniqueSuffix).slice(-8)}`;
    const res = await request('/api/v1/delivery/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: {
        name: 'Updated Partner Name',
        phone: newPhone,
        address: '99 Updated Street, Brodipet',
        role: 'admin',
        verificationStatus: 'approved',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.name, 'Updated Partner Name');
    assert.equal(res.body.data.user.phone, newPhone);
    assert.equal(res.body.data.user.role, 'delivery_partner');
    assert.equal(res.body.data.deliveryPartner.address, '99 Updated Street, Brodipet');
    assert.equal(res.body.data.deliveryPartner.verificationStatus, 'pending');
  });

  test('PATCH /api/v1/delivery/profile rejects invalid mobile number with 400', async () => {
    const res = await request('/api/v1/delivery/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: {
        name: 'Valid Name',
        phone: '12345',
        address: '99 Updated Street, Brodipet',
      },
    });
    assert.equal(res.status, 400);
  });

  test('PATCH /api/v1/delivery/profile rejects duplicate mobile number with 409', async () => {
    const res = await request('/api/v1/delivery/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${partnerToken}` },
      body: {
        name: 'Valid Name',
        phone: otherPartnerPhone,
        address: '99 Updated Street, Brodipet',
      },
    });
    assert.equal(res.status, 409);
  });
});
