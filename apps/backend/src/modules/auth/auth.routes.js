import { Router } from 'express';
import {
  registerUser,
  registerDeliveryPartner,
  loginUser,
  getMe,
  getAuthStatus,
} from './auth.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authRateLimiter } from '../../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/register', authRateLimiter, registerUser);
router.post('/register/delivery-partner', authRateLimiter, registerDeliveryPartner);
router.post('/login', authRateLimiter, loginUser);
router.get('/me', authenticate, getMe);
router.get('/status', authenticate, getAuthStatus);

export default router;

