import { Router } from 'express';
import { customerController } from './customer.controller.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';

const router = Router();

// Protect all customer routes with JWT authentication & role authorization
router.use(authenticate);
router.use(authorize('customer', 'admin'));

// 1. Dashboard Overview Stats & Analytics
router.get('/dashboard-stats', customerController.getDashboardStats);
router.get('/analytics', customerController.getAnalytics);

// 2. Orders & Tracking
router.get('/orders', customerController.getOrders);
router.get('/orders/:id', customerController.getOrderById);
router.get('/orders/:id/tracking', customerController.getOrderTracking);
router.post('/checkout/validate', customerController.validateCheckout);
router.post('/checkout/delivery-fee', customerController.getDeliveryFeeQuote);
router.post('/orders', customerController.createOrder);
router.patch('/orders/:id/cancel', customerController.cancelOrder);
router.post('/orders/:id/return-refund', customerController.requestReturnRefund);

// 3. Cart
router.get('/cart', customerController.getCart);
router.get('/cart/validate-stock', customerController.validateCartStock);
router.post('/cart/recalculate', customerController.recalculateCart);
router.post('/cart', customerController.addToCart);
router.post('/cart/sync', customerController.syncCart);
router.put('/cart/:productId', customerController.updateCartQuantity);
router.delete('/cart/:productId', customerController.removeFromCart);
router.delete('/cart', customerController.clearCart);

// 4. Wishlist
router.get('/wishlist', customerController.getWishlist);
router.post('/wishlist/sync', customerController.syncWishlist);
router.post('/wishlist/move-all-to-cart', customerController.moveAllWishlistToCart);
router.post('/wishlist/:productId/move-to-cart', customerController.moveWishlistItemToCart);
router.post('/wishlist/:productId', customerController.toggleWishlist);
router.delete('/wishlist', customerController.clearWishlist);

// 5. Addresses
router.get('/addresses', customerController.getAddresses);
router.get('/addresses/default', customerController.getDefaultAddress);
router.post('/addresses', customerController.addAddress);
router.put('/addresses/:id', customerController.updateAddress);
router.delete('/addresses/:id', customerController.deleteAddress);
router.patch('/addresses/:id/default', customerController.setDefaultAddress);

// 6. Reviews
router.get('/reviews', customerController.getReviews);
router.post('/reviews', customerController.createReview);

// 7. Offers & Coupons
router.get('/offers', customerController.getOffers);
router.post('/coupons/validate', customerController.validateCoupon);

// 8. Notifications
router.get('/notifications', customerController.getNotifications);
router.get('/notifications/preferences', customerController.getNotificationPreferences);
router.put('/notifications/preferences', customerController.updateNotificationPreferences);
router.patch('/notifications/:id/read', customerController.markNotificationRead);
router.patch('/notifications/read-all', customerController.markAllNotificationsRead);

// 9. Support Tickets
router.get('/tickets', customerController.getTickets);
router.post('/tickets', customerController.createTicket);
router.post('/tickets/:id/messages', customerController.addTicketMessage);

// 10. Profile & Preferences
router.get('/profile', customerController.getProfile);
router.put('/profile', customerController.updateProfile);
router.put('/password', customerController.changePassword);
router.get('/preferences', customerController.getPreferences);
router.put('/preferences', customerController.updatePreferences);
router.delete('/account', customerController.deleteAccount);

// 11. Recently Viewed Products
router.get('/recently-viewed', customerController.getRecentlyViewed);
router.post('/recently-viewed/:productId', customerController.trackRecentlyViewed);
router.delete('/recently-viewed', customerController.clearRecentlyViewed);

export default router;
