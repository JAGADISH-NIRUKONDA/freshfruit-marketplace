import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Invalid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password cannot exceed 100 characters'),
  role: z
    .enum(['customer', 'seller', 'admin', 'delivery_partner', 'support_agent'], {
      errorMap: () => ({ message: "Role must be 'customer', 'seller', 'admin', 'delivery_partner', or 'support_agent'" }),
    })
    .optional()
    .default('customer'),
  phone: z.string().trim().optional().default(''),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Invalid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const deliveryPartnerRegisterSchema = z
  .object({
    name: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string({ required_error: 'Email address is required' })
      .trim()
      .email('Invalid email address')
      .toLowerCase(),
    phone: z
      .string({ required_error: 'Mobile number is required' })
      .trim()
      .transform((val) => val.replace(/[\s\-()]/g, '').replace(/^\+91/, ''))
      .refine((val) => /^[6-9]\d{9}$/.test(val), {
        message: 'Mobile number must be a valid 10-digit Indian mobile number',
      }),
    password: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters')
      .max(100, 'Password cannot exceed 100 characters'),
    confirmPassword: z
      .string({ required_error: 'Confirm password is required' })
      .min(1, 'Confirm password is required'),
    address: z
      .string({ required_error: 'Address is required' })
      .trim()
      .min(5, 'Address must be at least 5 characters')
      .max(250, 'Address cannot exceed 250 characters'),
    city: z
      .string({ required_error: 'City is required' })
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City cannot exceed 100 characters'),
    state: z
      .string({ required_error: 'State is required' })
      .trim()
      .min(2, 'State must be at least 2 characters')
      .max(100, 'State cannot exceed 100 characters'),
    pincode: z
      .string({ required_error: 'PIN code is required' })
      .trim()
      .regex(/^\d{6}$/, 'PIN code must be a valid 6-digit number'),
    vehicleType: z.enum(['bicycle', 'motorcycle', 'scooter', 'van', 'mini_truck'], {
      errorMap: () => ({
        message: "Vehicle type must be 'bicycle', 'motorcycle', 'scooter', 'van', or 'mini_truck'",
      }),
    }),
    vehicleRegistrationNumber: z
      .string({ required_error: 'Vehicle registration number is required' })
      .trim()
      .toUpperCase()
      .min(4, 'Vehicle registration number must be at least 4 characters')
      .max(20, 'Vehicle registration number cannot exceed 20 characters'),
    drivingLicenceNumber: z
      .string({ required_error: 'Driving licence number is required' })
      .trim()
      .toUpperCase()
      .min(6, 'Driving licence number must be at least 6 characters')
      .max(25, 'Driving licence number cannot exceed 25 characters'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

