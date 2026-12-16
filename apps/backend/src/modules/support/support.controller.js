import { successResponse } from '../../utils/response.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const getSupportStatus = (req, res) => {
  return successResponse(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Support agent module operational',
    data: {
      agentId: req.user._id,
      role: req.user.role,
    },
  });
};
