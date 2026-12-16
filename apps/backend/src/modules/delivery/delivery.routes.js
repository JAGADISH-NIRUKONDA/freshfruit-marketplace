import { Router } from 'express';
import { z } from 'zod';
import { DeliveryPartner } from './deliveryPartner.model.js';
import { DeliveryAssignment } from '../admin/models/delivery.model.js';
import { User } from '../auth/user.model.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { AppError, successResponse } from '../../utils/response.js';

const router = Router();

const availabilitySchema = z.object({
  isAvailable: z.boolean({ required_error: 'isAvailable must be a boolean' }),
});

const profileUpdateSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  phone: z
    .string({ required_error: 'Mobile number is required' })
    .trim()
    .transform((val) => val.replace(/[\s\-()]/g, '').replace(/^\+91/, ''))
    .refine((val) => /^[6-9]\d{9}$/.test(val), {
      message: 'Mobile number must be a valid 10-digit Indian mobile number',
    }),
  address: z
    .string({ required_error: 'Address is required' })
    .trim()
    .min(5, 'Address must be at least 5 characters')
    .max(250, 'Address cannot exceed 250 characters'),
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

router.get(
  '/profile',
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
        message: 'Delivery partner profile retrieved successfully',
        data: {
          user: req.user.toJSON(),
          deliveryPartner: partner.toJSON(),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/profile',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const { name, phone, address } = profileUpdateSchema.parse(req.body);

      const existingPhoneUser = await User.findOne({
        phone,
        _id: { $ne: req.user._id },
      });
      if (existingPhoneUser) {
        throw new AppError('A user with this mobile number already exists', 409);
      }

      const [updatedUser, updatedPartner] = await Promise.all([
        User.findByIdAndUpdate(
          req.user._id,
          { name, phone },
          { new: true, runValidators: true }
        ),
        DeliveryPartner.findOneAndUpdate(
          { userId: req.user._id },
          { address },
          { new: true, runValidators: true }
        ),
      ]);

      if (!updatedPartner) {
        throw new AppError('Delivery partner profile not found.', 404);
      }

      return successResponse(res, {
        statusCode: 200,
        message: 'Profile updated successfully',
        data: {
          user: updatedUser.toJSON(),
          deliveryPartner: updatedPartner.toJSON(),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/today-completed',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);

      const count = await DeliveryAssignment.countDocuments({
        partnerId: req.user._id,
        status: 'delivered',
        deliveredAt: { $gte: startOfToday, $lte: endOfToday },
      });

      return successResponse(res, {
        statusCode: 200,
        message: "Today's completed deliveries retrieved successfully",
        data: { todayCompletedDeliveries: count },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/today-earnings',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);

      const assignments = await DeliveryAssignment.find({
        partnerId: req.user._id,
        status: 'delivered',
        deliveredAt: { $gte: startOfToday, $lte: endOfToday },
      }).populate('orderId', 'deliveryCharge');

      const todayEarnings = assignments.reduce(
        (sum, item) => sum + (Number(item.orderId?.deliveryCharge) || 0),
        0
      );

      return successResponse(res, {
        statusCode: 200,
        message: "Today's earnings retrieved successfully",
        data: { todayEarnings },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/pending-assignments',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const count = await DeliveryAssignment.countDocuments({
        partnerId: req.user._id,
        status: 'assigned',
      });

      return successResponse(res, {
        statusCode: 200,
        message: 'Pending assignments count retrieved successfully',
        data: { pendingAssignments: count },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/recent-activity',
  authenticate,
  authorize('delivery_partner'),
  async (req, res, next) => {
    try {
      const assignments = await DeliveryAssignment.find({ partnerId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('orderId', 'orderNumber customerName');

      const activities = assignments.map((item) => ({
        _id: item._id,
        orderNumber: item.orderNumber || item.orderId?.orderNumber || '',
        customerName: item.orderId?.customerName || 'Customer',
        status: item.status,
        dateTime: item.deliveredAt || item.updatedAt || item.createdAt,
      }));

      return successResponse(res, {
        statusCode: 200,
        message: 'Recent delivery activity retrieved successfully',
        data: { activities },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
