import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { CouponType } from '../../common/enums/domain.enums';

@Schema({ collection: 'coupons', timestamps: true })
export class Coupon extends Document {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ trim: true, default: '' })
  description: string;

  @Prop({ type: String, enum: Object.values(CouponType), required: true })
  type: CouponType;

  // For PERCENTAGE: 1..100; For FLAT: integer paise
  @Prop({ required: true, min: 1 })
  value: number;

  @Prop({ default: 0, min: 0 })
  minOrderPaise: number;

  @Prop({ type: Number, default: null, min: 0 })
  maxDiscountPaise?: number | null;

  @Prop({ type: Number, default: null })
  usageLimit?: number | null;

  @Prop({ default: 0 })
  usedCount: number;

  @Prop({ type: Types.ObjectId, ref: 'Restaurant', default: null })
  restaurantId?: Types.ObjectId | null;

  @Prop({ required: true })
  validFrom: Date;

  @Prop({ required: true })
  validUntil: Date;

  @Prop({ default: true })
  isActive: boolean;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);

@Schema({ collection: 'reviews', timestamps: true })
export class Review extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, unique: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true })
  restaurantId: Types.ObjectId;

  @Prop({ required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ trim: true, default: '' })
  comment: string;

  @Prop({ type: String, enum: ['VISIBLE', 'HIDDEN', 'FLAGGED'], default: 'VISIBLE' })
  moderationStatus: 'VISIBLE' | 'HIDDEN' | 'FLAGGED';
}

export const ReviewSchema = SchemaFactory.createForClass(Review);
ReviewSchema.index({ restaurantId: 1, createdAt: -1 });
