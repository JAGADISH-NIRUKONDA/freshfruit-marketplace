import { z } from 'zod';

const phoneRegex = /^(\+?[0-9][0-9\s-]{8,16}[0-9])?$/;

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Please enter a valid phone number (10–18 digits)')
      .optional(),
    avatar: z
      .string()
      .trim()
      .refine(
        (val) =>
          val === '' ||
          /^https?:\/\/.+/i.test(val) ||
          /^\/.+/.test(val),
        'Avatar must be a valid http(s) URL or local path'
      )
      .optional(),
    bio: z
      .string()
      .trim()
      .max(300, 'Bio cannot exceed 300 characters')
      .optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.phone !== undefined ||
      data.avatar !== undefined ||
      data.bio !== undefined,
    { message: 'At least one profile field must be provided' }
  );

export const updatePreferencesSchema = z
  .object({
    dietaryPreference: z.enum(['all', 'organic_only', 'seasonal', 'vegan']).optional(),
    preferredLanguage: z.enum(['en', 'hi', 'te', 'ta', 'kn']).optional(),
    currency: z.enum(['INR', 'USD']).optional(),
    deliverySlotPreference: z.enum(['morning', 'afternoon', 'evening', 'anytime']).optional(),
    ecoPackaging: z.boolean().optional(),
    substituteIfOutOfStock: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one preference field must be provided',
  });
