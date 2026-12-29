import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ _id: false })
export class GeoPoint {
  @Prop({ type: String, enum: ['Point'], default: 'Point' })
  type: 'Point';

  // GeoJSON order: [longitude, latitude]
  @Prop({ type: [Number], required: true })
  coordinates: [number, number];
}

export const GeoPointSchema = SchemaFactory.createForClass(GeoPoint);

@Schema({ collection: 'addresses', timestamps: true })
export class Address extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ trim: true, default: 'Home' })
  label: string;

  @Prop({ required: true, trim: true })
  receiverName: string;

  @Prop({ required: true, trim: true })
  receiverPhone: string;

  @Prop({ required: true, trim: true })
  addressLine: string;

  @Prop({ trim: true, default: '' })
  area: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  state: string;

  @Prop({ required: true, trim: true })
  pincode: string;

  @Prop({ type: GeoPointSchema, default: undefined })
  location?: GeoPoint;

  @Prop({ default: false })
  isDefault: boolean;
}

export const AddressSchema = SchemaFactory.createForClass(Address);
AddressSchema.index({ userId: 1, isDefault: -1 });
AddressSchema.index({ location: '2dsphere' }, { sparse: true });

@Schema({ collection: 'customer_profiles', timestamps: true })
export class CustomerProfile extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: [String], default: [] })
  dietaryPreferences: string[];

  @Prop({ default: true })
  smsOptIn: boolean;

  @Prop({ default: true })
  pushOptIn: boolean;
}

export const CustomerProfileSchema = SchemaFactory.createForClass(CustomerProfile);
