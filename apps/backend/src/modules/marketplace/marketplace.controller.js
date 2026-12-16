import { successResponse, AppError } from '../../utils/response.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

const newsletterSubscribers = new Set();

export const subscribeNewsletter = (req, res, next) => {
  const { email } = req.body || {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return next(new AppError('Please provide a valid email address.', HTTP_STATUS.BAD_REQUEST));
  }

  const normalizedEmail = email.toLowerCase();
  newsletterSubscribers.add(normalizedEmail);
  return successResponse(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Thank you! You have been subscribed to FreshFruit weekly harvest alerts.',
    data: { email: normalizedEmail },
  });
};
