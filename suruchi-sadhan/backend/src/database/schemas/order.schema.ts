import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '../../common/enums/domain.enums';

@Schema({ _id: false })
export class OrderItemSnapshot {
  @Prop({ type: Types.ObjectId, ref: 'MenuItem', required: true })
  menuItemId: Types.ObjectId;

  @Prop({ required: true })
  nameSnapshot: string;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  unitPricePaise: number;

  @Prop({ required: true, min: 0 })
  totalPricePaise: number;
}

@Schema({ _id: false })
export class DeliveryAddressSnapshot {
  @Prop({ required: true })
  receiverName: string;

  @Prop({ required: true })
  receiverPhone: string;

  @Prop({ required: true })
  addressLine: string;

  @Prop({ default: '' })
  area: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  pincode: string;

  @Prop({ type: [Number], default: undefined })
  coordinates?: [number, number];
}

@Schema({ _id: false })
export class PriceBreakdown {
  @Prop({ required: true, min: 0 })
  itemTotalPaise: number;

  @Prop({ required: true, min: 0 })
  deliveryFeePaise: number;

  @Prop({ required: true, min: 0 })
  discountPaise: number;

  @Prop({ required: true, min: 0 })
  taxPaise: number;

  @Prop({ required: true, min: 0 })
  grandTotalPaise: number;
}

@Schema({ _id: false })
export class OrderEvent {
  @Prop({ type: String, enum: Object.values(OrderStatus), required: true })
  status: OrderStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorId: Types.ObjectId;

  @Prop({ required: true })
  actorRole: string;

  @Prop({ default: '' })
  reason: string;

  @Prop({ type: Date, default: () => new Date() })
  timestamp: Date;
}

@Schema({ collection: 'orders', timestamps: true })
export class Order extends Document {
  @Prop({ required: true, unique: true })
  orderNumber: string;

  @Prop({ type: String, enum: Object.values(OrderType), default: OrderType.FOOD })
  orderType: OrderType;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true })
  restaurantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  deliveryPartnerId?: Types.ObjectId | null;

  @Prop({ type: [OrderItemSnapshot], required: true })
  items: OrderItemSnapshot[];

  @Prop({ type: DeliveryAddressSnapshot, required: true })
  deliveryAddressSnapshot: DeliveryAddressSnapshot;

  @Prop({ type: PriceBreakdown, required: true })
  priceBreakdown: PriceBreakdown;

  @Prop({ type: String, default: null })
  couponCode?: string | null;

  @Prop({ type: String, enum: Object.values(PaymentMethod), required: true })
  paymentMethod: PaymentMethod;

  @Prop({ type: String, enum: Object.values(PaymentStatus), default: PaymentStatus.PENDING })
  paymentStatus: PaymentStatus;

  @Prop({ type: String, enum: Object.values(OrderStatus), default: OrderStatus.PLACED })
  orderStatus: OrderStatus;

  @Prop({ type: [OrderEvent], default: [] })
  events: OrderEvent[];

  @Prop({ type: String, default: null })
  idempotencyKey?: string | null;

  @Prop({ type: String, default: null })
  deliveryOtp?: string | null;

  @Prop({ type: Date, default: null })
  estimatedDeliveryAt?: Date | null;

  @Prop({ type: Date, default: null })
  deliveredAt?: Date | null;

  @Prop({ type: Date })
  createdAt: Date;

  @Prop({ type: Date })
  updatedAt: Date;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, orderStatus: 1, createdAt: -1 });
OrderSchema.index({ deliveryPartnerId: 1, orderStatus: 1 });
OrderSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
