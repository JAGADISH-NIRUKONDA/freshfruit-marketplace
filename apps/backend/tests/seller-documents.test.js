import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../src/modules/auth/user.model.js';
import routes from '../src/modules/seller/seller.routes.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64'
);

async function setup(t) {
  const users = ['seller', 'seller', 'admin', 'customer'].map((role) => new User({ role }));
  t.mock.method(User, 'findById', async (id) => users.find((user) => user.id === id));
  const app = express();
  app.use(express.json(), routes, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  return (index, path, method = 'GET', body, type = 'application/json') => {
    const token = jwt.sign(
      { id: users[index].id },
      process.env.JWT_SECRET || 'fallback-secret-for-dev'
    );
    return fetch('http://127.0.0.1:' + server.address().port + '/documents/' + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': type },
      body: type === 'application/json' ? JSON.stringify(body) : body,
    });
  };
}

test('rejects unauthorized, mislabeled, invalid and oversized uploads', async (t) => {
  const call = await setup(t);
  const upload = (bytes, mime) => call(0, 'identity-proof', 'PUT', bytes, mime);
  assert.equal((await call(3, '')).status, 403);
  assert.equal((await upload(png, 'image/jpeg')).status, 415);
  assert.equal((await upload('plain text', 'application/pdf')).status, 415);
  assert.equal((await upload(Buffer.alloc(5242881), 'image/png')).status, 413);
  assert.equal((await call(0, 'other', 'PUT', png, 'image/png')).status, 400);
});

test('private preview, admin review and replacement bind to one revision', async (t) => {
  const call = await setup(t);
  let row;
  const matches = (filter) =>
    row && Object.entries(filter).every(([key, value]) => String(row[key]) === String(value));
  t.mock.method(SellerDocument.collection, 'findOneAndUpdate', async (filter, update, options) => {
    if (!options.upsert && !matches(filter)) return null;
    row = { ...row, ...filter, ...update.$set };
    for (const key of Object.keys(update.$unset || {})) delete row[key];
    const { content, ...metadata } = row;
    assert.ok(options.projection.kind && !options.projection.content);
    return metadata;
  });
  t.mock.method(SellerDocument.collection, 'findOne', async (filter, options) => {
    assert.ok(options.projection.content);
    return matches(filter) ? row : null;
  });
  const upload = async () => {
    const response = await call(0, 'identity-proof', 'PUT', png, 'image/png');
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.status, 'PENDING');
    assert.equal(data.reason, '');
    assert.ok(!data.content);
    return data.revision;
  };
  const revision = await upload();
  assert.equal((await call(1, revision)).status, 404);
  const preview = await call(0, revision);
  assert.equal(preview.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await preview.arrayBuffer()), png);
  assert.equal((await call(2, revision)).status, 200);
  const verify = { status: 'VERIFIED' };
  assert.equal((await call(0, revision, 'PATCH', verify)).status, 403);
  assert.equal((await call(2, revision, 'PATCH', { status: 'REJECTED' })).status, 400);
  const rejected = await call(2, revision, 'PATCH', { status: 'REJECTED', reason: 'Blurred' });
  assert.equal((await rejected.json()).data.reason, 'Blurred');
  const replacement = await upload();
  assert.notEqual(revision, replacement);
  assert.equal((await call(2, revision, 'PATCH', verify)).status, 409);
  const approved = await call(2, replacement, 'PATCH', verify);
  assert.equal((await approved.json()).data.status, 'VERIFIED');
});
