import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { PaymentStatus } from '../../common/enums/domain.enums';

@Schema({ collection: 'payments', timestamps: true })
export class Payment extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, index: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  @Prop({ default: 'RAZORPAY' })
  gateway: string;

  @Prop({ type: String, default: null })
  providerOrderId?: string | null;

  @Prop({ type: String, default: null })
  providerPaymentId?: string | null;

  @Prop({ required: true, min: 0 })
  amountPaise: number;

  @Prop({ default: 'INR' })
  currency: string;

  @Prop({ type: String, enum: Object.values(PaymentStatus), default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop({ required: true, unique: true })
  idempotencyKey: string;

  @Prop({ type: [String], default: [] })
  webhookEventIds: string[];

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;

  @Prop({ type: Date })
  createdAt: Date;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);
PaymentSchema.index(
  { providerPaymentId: 1 },
  { unique: true, partialFilterExpression: { providerPaymentId: { $type: 'string' } } },
);
PaymentSchema.index({ orderId: 1, createdAt: -1 });
