import { AppError } from '../utils/response.js';

export const normalizeOrigin = (origin) =>
  typeof origin === 'string' ? origin.trim().replace(/\/+$/, '') : '';

export const buildAllowedOrigins = (clientUrl = process.env.CLIENT_URL) => {
  const configured = (clientUrl || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(
    new Set([
      ...configured,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ])
  );
};

export const createCorsOriginValidator = (
  allowedOrigins = buildAllowedOrigins(),
  isProduction = process.env.NODE_ENV === 'production'
) => {
  const allowedSet = new Set(allowedOrigins.map(normalizeOrigin).filter(Boolean));

  return (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = normalizeOrigin(origin);
    if (allowedSet.has(normalized)) {
      return callback(null, true);
    }
    if (isProduction) {
      return callback(new AppError('Not allowed by CORS', 403));
    }
    return callback(null, true);
  };
};
