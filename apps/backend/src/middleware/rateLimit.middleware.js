import { AppError } from '../utils/response.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

export const createRateLimiter = ({
  windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max = Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || req.headers?.['x-forwarded-for'] || 'unknown';
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now >= record.resetAt) {
      const resetAt = now + windowMs;
      hits.set(key, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - 1)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      return next();
    }

    record.count += 1;
    const remaining = Math.max(0, max - record.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(record.resetAt / 1000)));

    if (record.count > max) {
      return next(
        new AppError(
          'Too many authentication attempts. Please try again later.',
          HTTP_STATUS.TOO_MANY_REQUESTS
        )
      );
    }

    return next();
  };
};

export const authRateLimiter = createRateLimiter();
