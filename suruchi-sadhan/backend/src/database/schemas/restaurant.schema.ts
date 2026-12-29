import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  RestaurantApprovalStatus,
  RestaurantMemberRole,
} from '../../common/enums/domain.enums';
import { GeoPoint, GeoPointSchema } from './address.schema';

@Schema({ _id: false })
export class RestaurantAddress {
  @Prop({ required: true, trim: true })
  line1: string;

  @Prop({ trim: true, default: '' })
  area: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  state: string;

  @Prop({ required: true, trim: true })
  pincode: string;
}

@Schema({ collection: 'restaurants', timestamps: true })
export class Restaurant extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerUserId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true, default: '' })
  description: string;

  @Prop({ type: [String], default: [] })
  cuisines: string[];

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ type: RestaurantAddress, required: true })
  address: RestaurantAddress;

  @Prop({ type: GeoPointSchema, required: true })
  location: GeoPoint;

  @Prop({
    type: String,
    enum: Object.values(RestaurantApprovalStatus),
    default: RestaurantApprovalStatus.PENDING,
  })
  approvalStatus: RestaurantApprovalStatus;

  @Prop({ default: '' })
  approvalReason: string;

  @Prop({ default: false })
  isOpen: boolean;

  @Prop({ default: 4, min: 0.5, max: 30 })
  deliveryRadiusKm: number;

  @Prop({ default: 0, min: 0 })
  minOrderPaise: number;

  @Prop({ default: 30, min: 5 })
  avgPrepMinutes: number;

  @Prop({ default: 15, min: 0, max: 50 })
  commissionPercent: number;

  @Prop({ default: 0, min: 0, max: 5 })
  rating: number;

  @Prop({ type: String, default: null })
  imageUrl?: string | null;

  @Prop({ type: String, default: null })
  fssaiNumber?: string | null;

  @Prop({ type: Date })
  createdAt: Date;

  @Prop({ type: Date })
  updatedAt: Date;
}

export const RestaurantSchema = SchemaFactory.createForClass(Restaurant);
RestaurantSchema.index({ location: '2dsphere' });
RestaurantSchema.index({ approvalStatus: 1, isOpen: 1 });

@Schema({ collection: 'restaurant_members', timestamps: true })
export class RestaurantMember extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true })
  restaurantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(RestaurantMemberRole),
    default: RestaurantMemberRole.STAFF,
  })
  role: RestaurantMemberRole;

  @Prop({ type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  status: 'ACTIVE' | 'INACTIVE';
}

export const RestaurantMemberSchema = SchemaFactory.createForClass(RestaurantMember);
RestaurantMemberSchema.index({ restaurantId: 1, userId: 1 }, { unique: true });
RestaurantMemberSchema.index({ userId: 1, status: 1 });

@Schema({ collection: 'restaurant_hours', timestamps: true })
export class RestaurantHours extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true, index: true })
  restaurantId: Types.ObjectId;

  // 0 = Sunday ... 6 = Saturday
  @Prop({ required: true, min: 0, max: 6 })
  dayOfWeek: number;

  @Prop({ required: true })
  openTime: string; // "09:00"

  @Prop({ required: true })
  closeTime: string; // "22:30"

  @Prop({ default: false })
  isClosed: boolean;
}

export const RestaurantHoursSchema = SchemaFactory.createForClass(RestaurantHours);
RestaurantHoursSchema.index({ restaurantId: 1, dayOfWeek: 1 }, { unique: true });
