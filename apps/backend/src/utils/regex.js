export const escapeRegex = (value) => {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
