import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runOrderTransaction } from '../src/modules/customer/orderTransaction.js';

describe('PR #53: Order Placement & Database Transaction Handling', () => {
  test('commits via mongoose session.withTransaction and ends session', async () => {
    let ended = false;
    let passedSession = null;
    const fakeMongoose = {
      startSession: async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => {
          ended = true;
        },
      }),
    };

    const result = await runOrderTransaction(fakeMongoose, async (session) => {
      passedSession = session;
      return { orderNumber: 'FF1234-999' };
    });

    assert.ok(passedSession);
    assert.equal(result.orderNumber, 'FF1234-999');
    assert.equal(ended, true);
  });

  test('falls back cleanly when MongoDB is standalone without replica-set transactions', async () => {
    let ended = false;
    let calls = 0;
    const fakeMongoose = {
      startSession: async () => ({
        withTransaction: async () => {
          const err = new Error('Transaction numbers are only allowed on a replica set member or mongos');
          err.code = 20;
          throw err;
        },
        endSession: async () => {
          ended = true;
        },
      }),
    };

    const result = await runOrderTransaction(fakeMongoose, async (session) => {
      calls += 1;
      assert.equal(session, null);
      return { ok: true };
    });

    assert.equal(calls, 1);
    assert.equal(result.ok, true);
    assert.equal(ended, true);
  });

  test('rethrows business errors instead of swallowing them', async () => {
    const fakeMongoose = {
      startSession: async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => {},
      }),
    };

    await assert.rejects(
      () =>
        runOrderTransaction(fakeMongoose, async () => {
          throw new Error('Insufficient stock for Shimla Apples');
        }),
      /Insufficient stock/
    );
  });
});
