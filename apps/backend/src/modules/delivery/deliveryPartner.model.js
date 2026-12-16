import mongoose from 'mongoose';

const deliveryPartnerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      unique: true,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [250, 'Address cannot exceed 250 characters'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [100, 'City cannot exceed 100 characters'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [100, 'State cannot exceed 100 characters'],
    },
    pincode: {
      type: String,
      required: [true, 'PIN code is required'],
      trim: true,
      match: [/^\d{6}$/, 'PIN code must be a valid 6-digit number'],
    },
    vehicleType: {
      type: String,
      required: [true, 'Vehicle type is required'],
      enum: {
        values: ['bicycle', 'motorcycle', 'scooter', 'van', 'mini_truck'],
        message: '{VALUE} is not a valid vehicle type',
      },
    },
    vehicleRegistrationNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      trim: true,
      uppercase: true,
      maxlength: [20, 'Vehicle registration number cannot exceed 20 characters'],
    },
    drivingLicenceNumber: {
      type: String,
      required: [true, 'Driving licence number is required'],
      trim: true,
      uppercase: true,
      maxlength: [25, 'Driving licence number cannot exceed 25 characters'],
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    isAvailable: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

deliveryPartnerSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const DeliveryPartner = mongoose.model(
  'DeliveryPartner',
  deliveryPartnerSchema,
  'delivery_partners'
);
