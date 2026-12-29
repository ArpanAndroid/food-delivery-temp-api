import mongoose, { Document, Schema, Types } from 'mongoose';

export const ORDER_STATUSES = [
  'placed',
  'confirmed',
  'preparing',
  'ready_for_pickup',
  'picked_up',
  'out_for_delivery',
  'delivered',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentMethod = 'cash_on_delivery' | 'card' | 'upi' | 'wallet';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface IOrderItem {
  menuItemId: Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface ITrackingEvent {
  status: OrderStatus;
  note: string;
  updatedBy: 'customer' | 'restaurant' | 'delivery_partner' | 'admin' | 'system';
  location?: {
    lat: number;
    lng: number;
  };
  timestamp: Date;
}

export interface IOrder {
  orderNumber: string;
  userId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  deliveryPartnerId: Types.ObjectId | null;
  items: IOrderItem[];
  itemsSubtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryAddress: {
    label?: string;
    street: string;
    city: string;
    state?: string;
    postalCode?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  trackingHistory: ITrackingEvent[];
  estimatedDeliveryTime?: Date;
  deliveredAt?: Date;
  cancellationReason?: string;
}

export interface IOrderDocument extends IOrder, Document {
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const trackingEventSchema = new Schema<ITrackingEvent>(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, trim: true, default: '' },
    updatedBy: {
      type: String,
      enum: ['customer', 'restaurant', 'delivery_partner', 'admin', 'system'],
      default: 'system',
    },
    location: {
      lat: { type: Number },
      lng: { type: Number },
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrderDocument>(
  {
    orderNumber: { type: String, unique: true, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    deliveryPartnerId: {
      type: Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      default: null,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr: IOrderItem[]) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    itemsSubtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    deliveryAddress: {
      label: { type: String, default: 'Home' },
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String },
      postalCode: { type: String },
      coordinates: {
        lat: { type: Number },
        lng: { type: Number },
      },
    },
    paymentMethod: {
      type: String,
      enum: ['cash_on_delivery', 'card', 'upi', 'wallet'],
      default: 'cash_on_delivery',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    status: { type: String, enum: ORDER_STATUSES, default: 'placed', index: true },
    trackingHistory: { type: [trackingEventSchema], default: [] },
    estimatedDeliveryTime: { type: Date },
    deliveredAt: { type: Date },
    cancellationReason: { type: String, trim: true },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ deliveryPartnerId: 1, createdAt: -1 });

export const Order = mongoose.model<IOrderDocument>('Order', orderSchema);
