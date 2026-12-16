import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { getDeliveryStatus } from './delivery.controller.js';

const router = Router();

router.use(authenticate, authorize(ROLES.DELIVERY_PARTNER));

router.get('/status', getDeliveryStatus);

export default router;
