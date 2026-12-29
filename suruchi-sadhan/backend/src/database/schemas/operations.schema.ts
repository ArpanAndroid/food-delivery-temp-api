import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ collection: 'commission_records', timestamps: true })
export class CommissionRecord extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, unique: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true, index: true })
  restaurantId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  orderTotalPaise: number;

  @Prop({ required: true, min: 0, max: 50 })
  commissionPercent: number;

  @Prop({ required: true, min: 0 })
  commissionPaise: number;

  @Prop({ required: true, min: 0 })
  restaurantPayablePaise: number;

  @Prop({ type: Types.ObjectId, ref: 'Settlement', default: null })
  settlementId?: Types.ObjectId | null;
}

export const CommissionRecordSchema = SchemaFactory.createForClass(CommissionRecord);

@Schema({ collection: 'settlements', timestamps: true })
export class Settlement extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true, index: true })
  restaurantId: Types.ObjectId;

  @Prop({ required: true })
  periodStart: Date;

  @Prop({ required: true })
  periodEnd: Date;

  @Prop({ required: true, min: 0 })
  totalPayablePaise: number;

  @Prop({ required: true, min: 0 })
  commissionPaise: number;

  @Prop({ type: String, enum: ['PENDING', 'PROCESSING', 'PAID'], default: 'PENDING' })
  status: 'PENDING' | 'PROCESSING' | 'PAID';

  @Prop({ type: String, default: null })
  payoutReference?: string | null;
}

export const SettlementSchema = SchemaFactory.createForClass(Settlement);
SettlementSchema.index({ restaurantId: 1, status: 1 });

@Schema({ collection: 'notifications', timestamps: true })
export class Notification extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: ['PUSH', 'SMS', 'EMAIL', 'IN_APP'], default: 'IN_APP' })
  channel: 'PUSH' | 'SMS' | 'EMAIL' | 'IN_APP';

  @Prop({ required: true })
  type: string;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  body: string;

  @Prop({ type: String, enum: ['QUEUED', 'SENT', 'FAILED', 'READ'], default: 'QUEUED' })
  deliveryStatus: 'QUEUED' | 'SENT' | 'FAILED' | 'READ';

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;

  @Prop({ type: Date })
  createdAt: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, createdAt: -1 });

@Schema({ collection: 'audit_logs', timestamps: { createdAt: true, updatedAt: false } })
export class AuditLog extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  actorId: Types.ObjectId;

  @Prop({ required: true })
  actorRole: string;

  @Prop({ required: true, index: true })
  action: string;

  @Prop({ required: true })
  targetType: string;

  @Prop({ required: true, index: true })
  targetId: string;

  @Prop({ default: '' })
  reason: string;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;

  @Prop({ type: Date })
  createdAt: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.index({ createdAt: -1 });
