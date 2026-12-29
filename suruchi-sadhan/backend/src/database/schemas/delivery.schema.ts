import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { DeliveryAssignmentStatus, VehicleType } from '../../common/enums/domain.enums';
import { GeoPoint, GeoPointSchema } from './address.schema';

@Schema({ collection: 'delivery_partners', timestamps: true })
export class DeliveryPartner extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(VehicleType), default: VehicleType.BIKE })
  vehicleType: VehicleType;

  @Prop({ required: true, trim: true })
  vehicleNumber: string;

  @Prop({ type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED'], default: 'PENDING' })
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';

  @Prop({ default: false })
  isAvailable: boolean;

  @Prop({ type: GeoPointSchema, default: undefined })
  currentLocation?: GeoPoint;

  @Prop({ type: Types.ObjectId, ref: 'Order', default: null })
  activeOrderId?: Types.ObjectId | null;
}

export const DeliveryPartnerSchema = SchemaFactory.createForClass(DeliveryPartner);
DeliveryPartnerSchema.index({ isAvailable: 1, verificationStatus: 1 });
DeliveryPartnerSchema.index({ currentLocation: '2dsphere' }, { sparse: true });

@Schema({ collection: 'delivery_assignments', timestamps: true })
export class DeliveryAssignment extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  deliveryPartnerId: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(DeliveryAssignmentStatus),
    default: DeliveryAssignmentStatus.OFFERED,
  })
  status: DeliveryAssignmentStatus;

  @Prop({ type: Date, default: null })
  acceptedAt?: Date | null;

  @Prop({ type: Date, default: null })
  pickedUpAt?: Date | null;

  @Prop({ type: Date, default: null })
  deliveredAt?: Date | null;

  @Prop({ default: '' })
  failureReason: string;
}

export const DeliveryAssignmentSchema = SchemaFactory.createForClass(DeliveryAssignment);
DeliveryAssignmentSchema.index({ deliveryPartnerId: 1, status: 1 });
DeliveryAssignmentSchema.index({ orderId: 1, status: 1 });

@Schema({ collection: 'delivery_locations', timestamps: false })
export class DeliveryLocation extends Document {
  @Prop({ type: Types.ObjectId, ref: 'DeliveryAssignment', required: true, index: true })
  assignmentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, index: true })
  orderId: Types.ObjectId;

  @Prop({ type: GeoPointSchema, required: true })
  location: GeoPoint;

  @Prop({ type: Date, default: () => new Date() })
  timestamp: Date;
}

export const DeliveryLocationSchema = SchemaFactory.createForClass(DeliveryLocation);
// Short retention: auto-delete tracking points after 7 days
DeliveryLocationSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 });
