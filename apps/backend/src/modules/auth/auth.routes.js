import { Router } from 'express';
import {
  registerUser,
  registerDeliveryPartner,
  loginUser,
  getMe,
  getAuthStatus,
} from './auth.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

const router = Router();

router.post('/register', registerUser);
router.post('/register/delivery-partner', registerDeliveryPartner);
router.post('/login', loginUser);
router.get('/me', authenticate, getMe);
router.get('/status', authenticate, getAuthStatus);

export default router;

