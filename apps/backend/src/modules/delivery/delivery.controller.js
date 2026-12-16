import { successResponse } from '../../utils/response.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const getDeliveryStatus = (req, res) => {
  return successResponse(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Delivery partner module operational',
    data: {
      partnerId: req.user._id,
      role: req.user.role,
    },
  });
};
