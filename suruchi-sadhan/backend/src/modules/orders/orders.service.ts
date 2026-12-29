import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthUser } from '../../common/decorators/auth.decorators';
import {
  ADMIN_ROLES,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RestaurantApprovalStatus,
} from '../../common/enums/domain.enums';
import {
  Address,
  Cart,
  CommissionRecord,
  Coupon,
  Order,
  Restaurant,
} from '../../database/schemas';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CartService } from '../cart/cart.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { OrderStateService } from './order-state.service';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(Cart.name) private readonly cartModel: Model<Cart>,
    @InjectModel(Address.name) private readonly addressModel: Model<Address>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
    @InjectModel(Coupon.name) private readonly couponModel: Model<Coupon>,
    @InjectModel(CommissionRecord.name) private readonly commissionModel: Model<CommissionRecord>,
    private readonly cartService: CartService,
    private readonly restaurantsService: RestaurantsService,
    private readonly stateService: OrderStateService,
    private readonly auditLogs: AuditLogsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async generateOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.orderModel.countDocuments();
    const seq = String(count + 1).padStart(6, '0');
    const suffix = Math.floor(10 + Math.random() * 89);
    return `SS-${year}-${seq}${suffix}`;
  }

  async checkout(
    user: AuthUser,
    payload: {
      addressId: string;
      paymentMethod: PaymentMethod;
      couponCode?: string;
      idempotencyKey?: string;
    },
  ) {
    const customerId = new Types.ObjectId(user.sub);

    // Idempotent retry protection
    if (payload.idempotencyKey) {
      const existing = await this.orderModel.findOne({
        customerId,
        idempotencyKey: payload.idempotencyKey,
      });
      if (existing) return { order: existing, idempotentReplay: true };
    }

    const cart = await this.cartModel.findOne({ customerId });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    const restaurant = await this.restaurantModel.findById(cart.restaurantId);
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    if (restaurant.approvalStatus !== RestaurantApprovalStatus.APPROVED) {
      throw new BadRequestException('Restaurant is not approved for orders');
    }
    if (!restaurant.isOpen) {
      throw new BadRequestException('Restaurant is currently closed');
    }

    const address = await this.addressModel.findOne({ _id: payload.addressId, userId: customerId });
    if (!address) throw new NotFoundException('Delivery address not found');

    const effectiveCoupon = payload.couponCode ?? cart.couponCode ?? null;
    // Authoritative server-side pricing from MongoDB
    const { items, priceBreakdown } = await this.cartService.calculatePricing(
      restaurant._id,
      cart.items,
      effectiveCoupon,
    );

    if (priceBreakdown.itemTotalPaise < restaurant.minOrderPaise) {
      throw new BadRequestException(
        `Minimum order for this restaurant is ₹${(restaurant.minOrderPaise / 100).toFixed(2)}`,
      );
    }

    const orderNumber = await this.generateOrderNumber();
    const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));
    const paymentStatus =
      payload.paymentMethod === PaymentMethod.COD
        ? PaymentStatus.COD_PENDING
        : PaymentStatus.PENDING;

    const order = await this.orderModel.create({
      orderNumber,
      customerId,
      restaurantId: restaurant._id,
      items,
      deliveryAddressSnapshot: {
        receiverName: address.receiverName,
        receiverPhone: address.receiverPhone,
        addressLine: address.addressLine,
        area: address.area,
        city: address.city,
        pincode: address.pincode,
        coordinates: address.location?.coordinates,
      },
      priceBreakdown,
      couponCode: priceBreakdown.discountPaise > 0 && effectiveCoupon ? effectiveCoupon.toUpperCase() : null,
      paymentMethod: payload.paymentMethod,
      paymentStatus,
      orderStatus: OrderStatus.PLACED,
      idempotencyKey: payload.idempotencyKey || null,
      deliveryOtp,
      estimatedDeliveryAt: new Date(Date.now() + (restaurant.avgPrepMinutes + 20) * 60000),
      events: [
        {
          status: OrderStatus.PLACED,
          actorId: customerId,
          actorRole: 'CUSTOMER',
          reason: 'Order placed by customer',
          timestamp: new Date(),
        },
      ],
    });

    if (order.couponCode) {
      await this.couponModel.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
    }
    await cart.deleteOne();

    this.realtime.emitOrderUpdate(order, 'order.created');
    return { order };
  }

  async listMyOrders(user: AuthUser, page = 1, limit = 20) {
    const filter = { customerId: new Types.ObjectId(user.sub) };
    const [items, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .populate('restaurantId', 'name phone address')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.orderModel.countDocuments(filter),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async listRestaurantOrders(restaurantId: string, user: AuthUser, status?: string) {
    await this.restaurantsService.assertMemberOrAdmin(restaurantId, user);
    const filter: Record<string, unknown> = { restaurantId: new Types.ObjectId(restaurantId) };
    if (status) filter.orderStatus = status;
    const items = await this.orderModel
      .find(filter)
      .populate('customerId', 'name phone')
      .populate('deliveryPartnerId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(100);
    return { count: items.length, items };
  }

  async getAuthorizedOrder(orderId: string, user: AuthUser) {
    const query = orderId.startsWith('SS-') ? { orderNumber: orderId } : { _id: orderId };
    const order = await this.orderModel
      .findOne(query)
      .populate('restaurantId', 'name phone address location')
      .populate('customerId', 'name phone')
      .populate('deliveryPartnerId', 'name phone');
    if (!order) throw new NotFoundException('Order not found');

    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const isCustomer = (order.customerId as unknown as { _id: Types.ObjectId })._id?.toString() === user.sub
      || order.customerId.toString() === user.sub;
    const isPartner = order.deliveryPartnerId
      && ((order.deliveryPartnerId as unknown as { _id: Types.ObjectId })._id?.toString() === user.sub
        || order.deliveryPartnerId.toString() === user.sub);

    if (!isAdmin && !isCustomer && !isPartner) {
      const rid = (order.restaurantId as unknown as { _id: Types.ObjectId })._id?.toString()
        || order.restaurantId.toString();
      await this.restaurantsService.assertMemberOrAdmin(rid, user);
    }

    return { order };
  }

  async transitionOrder(
    orderId: string,
    targetStatus: OrderStatus,
    user: AuthUser,
    reason = '',
    options: { isAdminOverride?: boolean } = {},
  ) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');

    if (!options.isAdminOverride) {
      const allowedRestaurantActions = [
        OrderStatus.CONFIRMED,
        OrderStatus.PREPARING,
        OrderStatus.READY_FOR_PICKUP,
        OrderStatus.REJECTED,
        OrderStatus.CANCELLED,
      ];
      if (!allowedRestaurantActions.includes(targetStatus)) {
        throw new ForbiddenException(`Cannot set status ${targetStatus} from this endpoint`);
      }
      await this.restaurantsService.assertMemberOrAdmin(order.restaurantId.toString(), user);
    }

    this.stateService.assertCanTransition(order.orderStatus, targetStatus, options.isAdminOverride);
    const previousStatus = order.orderStatus;
    order.orderStatus = targetStatus;

    if (targetStatus === OrderStatus.DELIVERED) {
      order.deliveredAt = new Date();
      if (order.paymentMethod === PaymentMethod.COD && order.paymentStatus === PaymentStatus.COD_PENDING) {
        order.paymentStatus = PaymentStatus.COD_COLLECTED;
      }
      await this.createCommissionRecord(order);
    }

    order.events.push({
      status: targetStatus,
      actorId: new Types.ObjectId(user.sub),
      actorRole: user.roles[0] || 'USER',
      reason: reason || `Status moved ${previousStatus} -> ${targetStatus}`,
      timestamp: new Date(),
    });
    await order.save();

    if (options.isAdminOverride) {
      await this.auditLogs.record({
        actorId: user.sub,
        actorRole: user.roles[0] || 'ADMIN',
        action: 'ORDER_STATUS_OVERRIDE',
        targetType: 'ORDER',
        targetId: order._id.toString(),
        reason,
        metadata: { from: previousStatus, to: targetStatus, orderNumber: order.orderNumber },
      });
    }

    this.realtime.emitOrderUpdate(order, 'order.updated');
    return { order };
  }

  async createCommissionRecord(order: Order) {
    const exists = await this.commissionModel.findOne({ orderId: order._id });
    if (exists) return exists;
    const restaurant = await this.restaurantModel.findById(order.restaurantId);
    const commissionPercent = restaurant?.commissionPercent ?? 15;
    const orderTotalPaise = order.priceBreakdown.itemTotalPaise - order.priceBreakdown.discountPaise;
    const commissionPaise = Math.floor((Math.max(0, orderTotalPaise) * commissionPercent) / 100);
    const restaurantPayablePaise = Math.max(0, orderTotalPaise - commissionPaise);

    return this.commissionModel.create({
      orderId: order._id,
      restaurantId: order.restaurantId,
      orderTotalPaise: Math.max(0, orderTotalPaise),
      commissionPercent,
      commissionPaise,
      restaurantPayablePaise,
    });
  }
}
