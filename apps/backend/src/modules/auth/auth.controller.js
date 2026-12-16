import * as authService from './auth.service.js';
import {
  registerSchema,
  deliveryPartnerRegisterSchema,
  loginSchema,
} from './auth.validation.js';
import { successResponse } from '../../utils/response.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const registerUser = async (req, res, next) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const result = await authService.register(validatedData);

    return successResponse(res, {
      statusCode: HTTP_STATUS.CREATED,
      message: 'User registered successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const registerDeliveryPartner = async (req, res, next) => {
  try {
    const validatedData = deliveryPartnerRegisterSchema.parse(req.body);
    const result = await authService.registerDeliveryPartner(validatedData);

    return successResponse(res, {
      statusCode: HTTP_STATUS.CREATED,
      message: 'Delivery partner registered successfully. Account verification is pending.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const validatedData = loginSchema.parse(req.body);
    const result = await authService.login(validatedData);

    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'User logged in successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const profile = await authService.getProfile(req.user._id);

    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Current user profile retrieved successfully',
      data: { user: profile },
    });
  } catch (error) {
    next(error);
  }
};

export const getAuthStatus = (req, res) => {
  return successResponse(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Authenticated',
    data: {
      authenticated: true,
      user: {
        id: req.user._id,
        role: req.user.role,
      },
    },
  });
};

