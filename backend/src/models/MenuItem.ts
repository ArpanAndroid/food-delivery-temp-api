import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMenuItem {
  restaurantId: Types.ObjectId;
  name: string;
  description: string;
  category: string;
  price: number;
  discountPrice?: number;
  isVeg: boolean;
  isAvailable: boolean;
  preparationTimeMins: number;
  imageUrl?: string;
  tags: string[];
}

export interface IMenuItemDocument extends IMenuItem, Document {
  createdAt: Date;
  updatedAt: Date;
}

const menuItemSchema = new Schema<IMenuItemDocument>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Restaurant ID is required'],
      index: true,
    },
    name: { type: String, required: [true, 'Item name is required'], trim: true },
    description: { type: String, trim: true, default: '' },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    discountPrice: { type: Number, min: [0, 'Discount price cannot be negative'] },
    isVeg: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
    preparationTimeMins: { type: Number, default: 15 },
    imageUrl: { type: String, trim: true },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

menuItemSchema.index({ restaurantId: 1, category: 1 });

export const MenuItem = mongoose.model<IMenuItemDocument>('MenuItem', menuItemSchema);
