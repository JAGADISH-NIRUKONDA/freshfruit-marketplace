import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { getSupportStatus } from './support.controller.js';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPPORT_AGENT));

router.get('/status', getSupportStatus);

export default router;
