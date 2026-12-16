export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === 'production' && !secret) {
    throw new Error('Missing required environment variable: JWT_SECRET');
  }
  return secret || 'fallback-secret-for-dev';
};

export const validateEnv = () => {
  getJwtSecret();
};
