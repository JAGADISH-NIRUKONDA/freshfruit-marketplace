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

const requiredPhoneRegex = /^\+?[0-9][0-9\s-]{8,16}[0-9]$/;
const pincodeRegex = /^[A-Za-z0-9\s-]{4,10}$/;

export const addressSchema = z.object({
  label: z.string().trim().min(2, 'Label is required').max(30).default('Home'),
  recipientName: z
    .string({ required_error: 'Recipient name is required' })
    .trim()
    .min(2, 'Recipient name must be at least 2 characters')
    .max(80, 'Recipient name cannot exceed 80 characters'),
  phone: z
    .string({ required_error: 'Phone is required' })
    .trim()
    .regex(requiredPhoneRegex, 'Enter a valid phone number (10–18 digits)'),
  street: z
    .string({ required_error: 'Street address is required' })
    .trim()
    .min(5, 'Street address must be at least 5 characters')
    .max(200),
  city: z.string({ required_error: 'City is required' }).trim().min(2, 'City is required').max(80),
  state: z.string({ required_error: 'State is required' }).trim().min(2, 'State is required').max(80),
  pincode: z
    .string({ required_error: 'Pincode is required' })
    .trim()
    .regex(pincodeRegex, 'Enter a valid 4–10 character postal/pincode'),
  landmark: z.string().trim().max(120).optional().default(''),
  isDefault: z.boolean().optional().default(false),
});

export const updateAddressSchema = addressSchema
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one address field must be provided',
  });

export const deleteAccountSchema = z.object({
  password: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
  confirmation: z.literal('DELETE', {
    errorMap: () => ({ message: "Confirmation must be exact text 'DELETE'" }),
  }),
  reason: z.string().trim().max(300, 'Reason cannot exceed 300 characters').optional().default(''),
});

export const updateNotificationPreferencesSchema = z
  .object({
    orderUpdates: z.boolean().optional(),
    promotionsAndOffers: z.boolean().optional(),
    priceDropsAndRestocks: z.boolean().optional(),
    emailAlerts: z.boolean().optional(),
    smsAlerts: z.boolean().optional(),
    pushAlerts: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one notification preference must be provided',
  });

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const cartItemSchema = z.object({
  productId: z
    .string({ required_error: 'Product ID is required' })
    .trim()
    .regex(objectIdRegex, 'Invalid product ID format'),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(50, 'Maximum 50 units per item allowed')
    .default(1),
});

export const updateCartQuantitySchema = z.object({
  productId: z
    .string({ required_error: 'Product ID is required' })
    .trim()
    .regex(objectIdRegex, 'Invalid product ID format'),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(0, 'Quantity cannot be negative')
    .max(50, 'Maximum 50 units per item allowed'),
});

export const checkoutDeliveryAddressSchema = z.object({
  label: z.string().trim().max(30).optional().default('Home'),
  recipientName: z.string({ required_error: 'Recipient name is required' }).trim().min(2, 'Recipient name is required').max(80),
  phone: z.string({ required_error: 'Phone is required' }).trim().regex(requiredPhoneRegex, 'Valid phone number required'),
  street: z.string({ required_error: 'Street address is required' }).trim().min(5, 'Street address must be at least 5 characters').max(200),
  city: z.string({ required_error: 'City is required' }).trim().min(2, 'City is required').max(80),
  state: z.string({ required_error: 'State is required' }).trim().min(2, 'State is required').max(80),
  pincode: z.string({ required_error: 'Pincode is required' }).trim().regex(pincodeRegex, 'Valid 4–10 character pincode required'),
  landmark: z.string().trim().max(120).optional().default(''),
});

export const checkoutOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().regex(objectIdRegex, 'Invalid product ID in checkout items'),
        productName: z.string().optional(),
        unit: z.string().optional(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, 'Order must contain at least one item'),
  deliveryAddress: checkoutDeliveryAddressSchema,
  paymentMethod: z.enum(['cod', 'razorpay', 'upi', 'card']).optional().default('cod'),
  deliverySlot: z.enum(['morning', 'afternoon', 'evening', 'anytime']).optional().default('anytime'),
  couponCode: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

export const cancelOrderSchema = z.object({
  reason: z
    .string({ required_error: 'Cancellation reason is required' })
    .trim()
    .min(3, 'Please provide a cancellation reason (min 3 characters)')
    .max(300, 'Reason cannot exceed 300 characters'),
  note: z.string().trim().max(300).optional().default(''),
});

export const returnRequestSchema = z.object({
  reason: z
    .string({ required_error: 'Return reason is required' })
    .trim()
    .min(3, 'Please provide a return reason (min 3 characters)')
    .max(300, 'Reason cannot exceed 300 characters'),
  resolution: z.enum(['refund', 'replacement']).optional().default('refund'),
  note: z.string().trim().max(400, 'Note cannot exceed 400 characters').optional().default(''),
});
