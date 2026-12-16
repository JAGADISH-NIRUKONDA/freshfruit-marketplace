import { Notification } from '../admin/models/platform.model.js';

export async function createOrderNotification({
  customerId,
  notificationPreferences = {},
  title,
  message,
  orderId = '',
}) {
  if (notificationPreferences?.orderUpdates === false) {
    return null;
  }

  return Notification.create({
    title,
    message,
    type: 'order',
    targetRole: 'customer',
    recipientId: customerId,
    isRead: false,
    link: orderId ? `/customer/dashboard?tab=orders&orderId=${orderId}` : '/customer/dashboard?tab=orders',
  });
}
