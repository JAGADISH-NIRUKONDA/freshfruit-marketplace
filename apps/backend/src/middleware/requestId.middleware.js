import { randomUUID } from 'node:crypto';

const VALID_REQUEST_ID_REGEX = /^[a-zA-Z0-9._-]{1,128}$/;

export const isValidRequestId = (value) =>
  typeof value === 'string' && VALID_REQUEST_ID_REGEX.test(value.trim());

export const requestIdMiddleware = (req, res, next) => {
  const incomingId = req.headers?.['x-request-id'];
  const requestId = isValidRequestId(incomingId) ? incomingId.trim() : randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
};
