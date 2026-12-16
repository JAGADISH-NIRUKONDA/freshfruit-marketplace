import { Router } from 'express';
import { z } from 'zod';
import { DeliveryPartner } from './deliveryPartner.model.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { AppError, successResponse } from '../../utils/response.js';

const router = Router();

const availabilitySchema = z.object({
  isAvailable: z.boolean({ required_error: 'isAvailable must be a boolean' }),
});

router.get(
  '/availability',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const partner = await DeliveryPartner.findOne({ userId: req.user._id });
      if (!partner) {
        throw new AppError('Delivery partner profile not found.', 404);
      }

      return successResponse(res, {
        statusCode: 200,
        message: 'Availability status retrieved successfully',
        data: { isAvailable: Boolean(partner.isAvailable) },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/availability',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const { isAvailable } = availabilitySchema.parse(req.body);

      const partner = await DeliveryPartner.findOneAndUpdate(
        { userId: req.user._id },
        { isAvailable },
        { new: true }
      );

      if (!partner) {
        throw new AppError('Delivery partner profile not found.', 404);
      }

      return successResponse(res, {
        statusCode: 200,
        message: `You are now ${partner.isAvailable ? 'Online' : 'Offline'}`,
        data: { isAvailable: Boolean(partner.isAvailable) },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
