import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  ADMIN_ROLES,
  CouponType,
  DeliveryAssignmentStatus,
  OrderStatus,
  RestaurantApprovalStatus,
  UserRole,
  UserStatus,
} from '../../common/enums/domain.enums';
import {
  CommissionRecord,
  Coupon,
  DeliveryAssignment,
  DeliveryPartner,
  Order,
  Payment,
  Restaurant,
  Settlement,
  User,
} from '../../database/schemas';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { OrdersService } from '../orders/orders.service';

export class RestaurantApprovalDto {
  @IsEnum(RestaurantApprovalStatus)
  approvalStatus: RestaurantApprovalStatus;

  @IsString()
  reason: string;
}

export class AdminOrderOverrideDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @IsString()
  reason: string;
}

export class AssignDeliveryDto {
  @IsOptional()
  @IsString()
  deliveryPartnerId?: string;
}

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status: UserStatus;

  @IsString()
  reason: string;
}

export class CreateCouponDto {
  @IsString()
  code: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(CouponType)
  type: CouponType;

  @IsInt()
  @Min(1)
  value: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxDiscountPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @IsDateString()
  validFrom: string;

  @IsDateString()
  validUntil: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(...ADMIN_ROLES)
@Controller('admin')
export class AdminController {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<Payment>,
    @InjectModel(DeliveryPartner.name) private readonly partnerModel: Model<DeliveryPartner>,
    @InjectModel(DeliveryAssignment.name) private readonly assignmentModel: Model<DeliveryAssignment>,
    @InjectModel(Coupon.name) private readonly couponModel: Model<Coupon>,
    @InjectModel(CommissionRecord.name) private readonly commissionModel: Model<CommissionRecord>,
    @InjectModel(Settlement.name) private readonly settlementModel: Model<Settlement>,
    private readonly ordersService: OrdersService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  @Get('dashboard')
  async dashboard() {
    const [
      totalUsers,
      totalRestaurants,
      pendingRestaurants,
      approvedRestaurants,
      totalOrders,
      totalDeliveryPartners,
      gmvAgg,
      commissionAgg,
      ordersByStatus,
    ] = await Promise.all([
      this.userModel.countDocuments(),
      this.restaurantModel.countDocuments(),
      this.restaurantModel.countDocuments({ approvalStatus: RestaurantApprovalStatus.PENDING }),
      this.restaurantModel.countDocuments({ approvalStatus: RestaurantApprovalStatus.APPROVED }),
      this.orderModel.countDocuments(),
      this.partnerModel.countDocuments(),
      this.orderModel.aggregate([
        { $match: { orderStatus: { $nin: [OrderStatus.CANCELLED, OrderStatus.REJECTED] } } },
        { $group: { _id: null, gmvPaise: { $sum: '$priceBreakdown.grandTotalPaise' } } },
      ]),
      this.commissionModel.aggregate([
        { $group: { _id: null, totalCommissionPaise: { $sum: '$commissionPaise' }, totalPayablePaise: { $sum: '$restaurantPayablePaise' } } },
      ]),
      this.orderModel.aggregate([
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
    ]);

    return {
      kpis: {
        totalUsers,
        totalRestaurants,
        pendingRestaurants,
        approvedRestaurants,
        totalOrders,
        totalDeliveryPartners,
        gmvPaise: gmvAgg[0]?.gmvPaise || 0,
        totalCommissionPaise: commissionAgg[0]?.totalCommissionPaise || 0,
        totalRestaurantPayablePaise: commissionAgg[0]?.totalPayablePaise || 0,
      },
      ordersByStatus,
    };
  }

  @Get('restaurants')
  async listRestaurants(@Query('approvalStatus') approvalStatus?: string) {
    const filter: Record<string, unknown> = {};
    if (approvalStatus) filter.approvalStatus = approvalStatus;
    const items = await this.restaurantModel
      .find(filter)
      .populate('ownerUserId', 'name phone email')
      .sort({ createdAt: -1 });
    return { count: items.length, items };
  }

  @Patch('restaurants/:id/approval')
  @Roles(UserRole.OPS_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateApproval(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: RestaurantApprovalDto,
  ) {
    const restaurant = await this.restaurantModel.findById(id);
    if (!restaurant) throw new NotFoundException('Restaurant not found');

    const previous = restaurant.approvalStatus;
    restaurant.approvalStatus = dto.approvalStatus;
    restaurant.approvalReason = dto.reason;
    if (dto.approvalStatus !== RestaurantApprovalStatus.APPROVED) {
      restaurant.isOpen = false;
    }
    await restaurant.save();

    await this.auditLogs.record({
      actorId: user.sub,
      actorRole: user.roles[0],
      action: 'RESTAURANT_APPROVAL_UPDATED',
      targetType: 'RESTAURANT',
      targetId: restaurant._id.toString(),
      reason: dto.reason,
      metadata: { from: previous, to: dto.approvalStatus, name: restaurant.name },
    });

    return { restaurant };
  }

  @Get('users')
  async listUsers(@Query('role') role?: string) {
    const filter: Record<string, unknown> = {};
    if (role) filter.roles = role;
    const items = await this.userModel.find(filter).sort({ createdAt: -1 }).limit(200);
    return { count: items.length, items };
  }

  @Patch('users/:id/status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateUserStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const target = await this.userModel.findByIdAndUpdate(
      id,
      { $set: { status: dto.status } },
      { new: true },
    );
    if (!target) throw new NotFoundException('User not found');

    await this.auditLogs.record({
      actorId: user.sub,
      actorRole: user.roles[0],
      action: 'USER_STATUS_UPDATED',
      targetType: 'USER',
      targetId: id,
      reason: dto.reason,
      metadata: { status: dto.status },
    });

    return { user: target };
  }

  @Get('delivery-partners')
  async listDeliveryPartners() {
    const items = await this.partnerModel
      .find()
      .populate('userId', 'name phone email status')
      .sort({ createdAt: -1 });
    return { count: items.length, items };
  }

  @Get('orders')
  async listOrders(@Query('status') status?: string, @Query('search') search?: string) {
    const filter: Record<string, unknown> = {};
    if (status) filter.orderStatus = status;
    if (search?.trim()) filter.orderNumber = { $regex: search.trim(), $options: 'i' };
    const items = await this.orderModel
      .find(filter)
      .populate('customerId', 'name phone')
      .populate('restaurantId', 'name phone')
      .populate('deliveryPartnerId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(100);
    return { count: items.length, items };
  }

  @Patch('orders/:id/override-status')
  @Roles(UserRole.OPS_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  overrideOrderStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AdminOrderOverrideDto,
  ) {
    return this.ordersService.transitionOrder(id, dto.status, user, dto.reason, {
      isAdminOverride: true,
    });
  }

  @Patch('orders/:id/assign-delivery')
  @Roles(UserRole.OPS_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async assignDelivery(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AssignDeliveryDto,
  ) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');

    const partner = dto.deliveryPartnerId
      ? await this.partnerModel.findOne({ userId: new Types.ObjectId(dto.deliveryPartnerId) })
      : await this.partnerModel.findOne({ isAvailable: true, activeOrderId: null });

    if (!partner) throw new NotFoundException('No available delivery partner found');

    order.deliveryPartnerId = partner.userId;
    order.events.push({
      status: order.orderStatus,
      actorId: new Types.ObjectId(user.sub),
      actorRole: user.roles[0],
      reason: 'Assigned delivery partner',
      timestamp: new Date(),
    });
    await order.save();

    partner.activeOrderId = order._id;
    partner.isAvailable = false;
    await partner.save();

    const assignment = await this.assignmentModel.create({
      orderId: order._id,
      deliveryPartnerId: partner.userId,
      status: DeliveryAssignmentStatus.ACCEPTED,
      acceptedAt: new Date(),
    });

    await this.auditLogs.record({
      actorId: user.sub,
      actorRole: user.roles[0],
      action: 'DELIVERY_ASSIGNED',
      targetType: 'ORDER',
      targetId: order._id.toString(),
      reason: 'Admin delivery assignment',
      metadata: { deliveryPartnerId: partner.userId.toString(), assignmentId: assignment._id.toString() },
    });

    return { order, assignment };
  }

  @Get('coupons')
  async listCoupons() {
    const items = await this.couponModel.find().sort({ createdAt: -1 });
    return { count: items.length, items };
  }

  @Post('coupons')
  @Roles(UserRole.OPS_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createCoupon(@CurrentUser() user: AuthUser, @Body() dto: CreateCouponDto) {
    const coupon = await this.couponModel.create({
      ...dto,
      code: dto.code.toUpperCase().trim(),
      validFrom: new Date(dto.validFrom),
      validUntil: new Date(dto.validUntil),
      isActive: dto.isActive ?? true,
    });
    await this.auditLogs.record({
      actorId: user.sub,
      actorRole: user.roles[0],
      action: 'COUPON_CREATED',
      targetType: 'COUPON',
      targetId: coupon._id.toString(),
      reason: `Created coupon ${coupon.code}`,
    });
    return { coupon };
  }

  @Get('payments')
  @Roles(UserRole.FINANCE, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listPayments() {
    const items = await this.paymentModel
      .find()
      .populate('orderId', 'orderNumber orderStatus paymentStatus')
      .sort({ createdAt: -1 })
      .limit(100);
    return { count: items.length, items };
  }

  @Get('commissions')
  @Roles(UserRole.FINANCE, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listCommissions() {
    const [records, settlements] = await Promise.all([
      this.commissionModel
        .find()
        .populate('orderId', 'orderNumber deliveredAt')
        .populate('restaurantId', 'name')
        .sort({ createdAt: -1 })
        .limit(100),
      this.settlementModel
        .find()
        .populate('restaurantId', 'name')
        .sort({ createdAt: -1 })
        .limit(50),
    ]);
    return { records, settlements };
  }

  @Get('audit-logs')
  listAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
  ) {
    return this.auditLogs.list(
      page ? Number(page) : 1,
      limit ? Math.min(100, Number(limit)) : 50,
      action,
    );
  }
}
