import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

async function markNotificationReadLogic(id, store) {
  if (!OBJECT_ID_REGEX.test(String(id || ''))) {
    const err = new Error('Invalid notification ID');
    err.statusCode = 400;
    throw err;
  }
  const notification = store.get(id);
  if (!notification) {
    const err = new Error('Notification not found');
    err.statusCode = 404;
    throw err;
  }
  if (!notification.isRead) {
    notification.isRead = true;
  }
  return notification;
}

describe('Admin Notification Read Status', () => {
  it('marks an unread notification as read', async () => {
    const id = '507f1f77bcf86cd799439011';
    const store = new Map([[id, { _id: id, isRead: false }]]);

    const result = await markNotificationReadLogic(id, store);
    assert.equal(result.isRead, true);
  });

  it('is idempotent on repeated mark-as-read requests', async () => {
    const id = '507f1f77bcf86cd799439011';
    const store = new Map([[id, { _id: id, isRead: true }]]);

    const result = await markNotificationReadLogic(id, store);
    assert.equal(result.isRead, true);
  });

  it('rejects invalid notification ID with 400', async () => {
    await assert.rejects(
      () => markNotificationReadLogic('bad-id', new Map()),
      (err) => err.statusCode === 400
    );
  });

  it('returns 404 when notification is not found', async () => {
    await assert.rejects(
      () => markNotificationReadLogic('507f1f77bcf86cd799439011', new Map()),
      (err) => err.statusCode === 404
    );
  });
});
