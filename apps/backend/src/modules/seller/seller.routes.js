import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import * as sellerController from './seller.controller.js';
import documentRoutes from './seller.documents.js';
import imageRoutes from './seller.images.js';
import csvRoutes from './seller.csv.js';

const router = Router();

// Protect all seller routes with authentication and server-side seller/admin role check
router.use(authenticate, authorize('seller', 'admin'));
router.use('/documents', documentRoutes);
router.get('/account-status', authorize('seller'), sellerController.getAccountStatus);

// 1. Seller Profile
router.get('/profile', sellerController.getProfile);
router.put('/profile', sellerController.updateProfile);
router.put('/onboarding', authorize('seller'), sellerController.saveOnboarding(false));
router.post('/onboarding/submit', authorize('seller'), sellerController.saveOnboarding(true));

// 2. Dashboard KPIs & Metrics
router.get('/stats', authorize('seller'), sellerController.getStats);

// 3. Product Catalog Management (Scoped to Authenticated Seller)
router.use('/products', csvRoutes);
router.get('/products', authorize('seller'), sellerController.getProducts);
router.post('/products', authorize('seller'), sellerController.createProduct);
router.use('/products/:id/images', imageRoutes);
router.get('/products/:id', authorize('seller'), sellerController.getProductById);
router.get('/products/:id/approval-status', authorize('seller'), sellerController.getProductApproval);
router.post('/products/:id/resubmit', authorize('seller'), sellerController.resubmitProduct);
router.put('/products/:id', authorize('seller'), sellerController.updateProduct);
router.delete('/products/:id', authorize('seller'), sellerController.archiveProduct);
router.patch('/products/:id/archive', authorize('seller'), sellerController.archiveProduct);
router.patch('/products/:id/restore', authorize('seller'), sellerController.restoreProduct);

// 4. Quick Inventory & Stock Adjustment
router.patch('/inventory/:id/adjust', sellerController.adjustStock);
router.get('/inventory', authorize('seller'), sellerController.getInventory);

export default router;

