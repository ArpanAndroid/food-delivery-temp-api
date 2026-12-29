import mongoose, { Document, Schema, Types } from 'mongoose';

export type ImageCategory = 'menu_item' | 'restaurant' | 'profile' | 'delivery_proof' | 'general';

export interface IImage {
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  category: ImageCategory;
  uploadedBy: Types.ObjectId;
  uploadedByType: 'user' | 'delivery_partner';
  relatedId?: Types.ObjectId | string;
}

export interface IImageDocument extends IImage, Document {
  createdAt: Date;
  updatedAt: Date;
}

const imageSchema = new Schema<IImageDocument>(
  {
    filename: { type: String, required: true, unique: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    category: {
      type: String,
      enum: ['menu_item', 'restaurant', 'profile', 'delivery_proof', 'general'],
      default: 'general',
      index: true,
    },
    uploadedBy: { type: Schema.Types.ObjectId, required: true, index: true },
    uploadedByType: {
      type: String,
      enum: ['user', 'delivery_partner'],
      required: true,
    },
    relatedId: { type: Schema.Types.ObjectId, index: true },
  },
  { timestamps: true }
);

imageSchema.index({ category: 1, createdAt: -1 });

export const Image = mongoose.model<IImageDocument>('Image', imageSchema);
