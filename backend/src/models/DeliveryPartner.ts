import mongoose, { Document, Schema, Types } from 'mongoose';
import bcrypt from 'bcryptjs';

export type VehicleType = 'bike' | 'scooter' | 'bicycle' | 'car';

export interface IDeliveryPartner {
  name: string;
  email: string;
  password: string;
  phone: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  isAvailable: boolean;
  isVerified: boolean;
  currentLocation: {
    lat: number;
    lng: number;
    updatedAt?: Date;
  };
  activeOrderId: Types.ObjectId | null;
}

export interface IDeliveryPartnerDocument extends IDeliveryPartner, Document {
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const deliveryPartnerSchema = new Schema<IDeliveryPartnerDocument>(
  {
    name: { type: String, required: [true, 'Delivery partner name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    phone: { type: String, required: [true, 'Phone number is required'], trim: true },
    vehicleType: {
      type: String,
      enum: ['bike', 'scooter', 'bicycle', 'car'],
      default: 'bike',
    },
    vehicleNumber: { type: String, required: [true, 'Vehicle number is required'], trim: true },
    isAvailable: { type: Boolean, default: true, index: true },
    isVerified: { type: Boolean, default: true },
    currentLocation: {
      lat: { type: Number, default: 0 },
      lng: { type: Number, default: 0 },
      updatedAt: { type: Date },
    },
    activeOrderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
  },
  { timestamps: true }
);

deliveryPartnerSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

deliveryPartnerSchema.methods.comparePassword = function comparePassword(
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

export const DeliveryPartner = mongoose.model<IDeliveryPartnerDocument>(
  'DeliveryPartner',
  deliveryPartnerSchema
);
