import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRestaurant {
  name: string;
  description: string;
  cuisine: string[];
  address: {
    street: string;
    city: string;
    state?: string;
    postalCode?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  phone: string;
  email?: string;
  rating: number;
  deliveryTimeEstimateMins: number;
  isOpen: boolean;
  imageUrl?: string;
  ownerId: Types.ObjectId;
}

export interface IRestaurantDocument extends IRestaurant, Document {
  createdAt: Date;
  updatedAt: Date;
}

const restaurantSchema = new Schema<IRestaurantDocument>(
  {
    name: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
      index: true,
    },
    description: { type: String, trim: true, default: '' },
    cuisine: { type: [String], default: [], index: true },
    address: {
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      coordinates: {
        lat: { type: Number },
        lng: { type: Number },
      },
    },
    phone: { type: String, required: [true, 'Restaurant phone is required'], trim: true },
    email: { type: String, lowercase: true, trim: true },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    deliveryTimeEstimateMins: { type: Number, default: 30 },
    isOpen: { type: Boolean, default: true },
    imageUrl: { type: String, trim: true },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

export const Restaurant = mongoose.model<IRestaurantDocument>('Restaurant', restaurantSchema);
