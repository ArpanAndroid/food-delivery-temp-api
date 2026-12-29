import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  DeliveryAssignmentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  UserRole,
  VehicleType,
} from '../../common/enums/domain.enums';
import {
  DeliveryAssignment,
  DeliveryLocation,
  DeliveryPartner,
  Order,
} from '../../database/schemas';
import { OrderStateService } from '../orders/order-state.service';
import { OrdersService } from '../orders/orders.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export class RegisterPartnerProfileDto {
  @IsEnum(VehicleType)
  vehicleType: VehicleType;

  @IsString()
  vehicleNumber: string;
}

export class UpdatePartnerStatusDto {
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsNumber()
  lat?: number;

  @IsOptional()
  @IsNumber()
  lng?: number;
}

export class DeliveryProgressDto {
  @IsEnum([
    OrderStatus.PICKED_UP,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
    OrderStatus.DELIVERY_FAILED,
  ])
  status: OrderStatus;

  @IsOptional()
  @IsString()
  otp?: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsNumber()
  lat?: number;

  @IsOptional()
  @IsNumber()
  lng?: number;
}

@ApiTags('Delivery')
@ApiBearerAuth()
@Controller('delivery')
export class DeliveryController {
  constructor(
    @InjectModel(DeliveryPartner.name) private readonly partnerModel: Model<DeliveryPartner>,
    @InjectModel(DeliveryAssignment.name) private readonly assignmentModel: Model<DeliveryAssignment>,
    @InjectModel(DeliveryLocation.name) private readonly locationModel: Model<DeliveryLocation>,
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    private readonly stateService: OrderStateService,
    private readonly ordersService: OrdersService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Post('profile')
  @Roles(UserRole.DELIVERY_PARTNER)
  async upsertProfile(@CurrentUser() user: AuthUser, @Body() dto: RegisterPartnerProfileDto) {
    const partner = await this.partnerModel.findOneAndUpdate(
      { userId: new Types.ObjectId(user.sub) },
      { $set: { vehicleType: dto.vehicleType, vehicleNumber: dto.vehicleNumber.trim() } },
      { upsert: true, new: true },
    );
    return { partner };
  }

  @Patch('status')
  @Roles(UserRole.DELIVERY_PARTNER)
  async updateStatus(@CurrentUser() user: AuthUser, @Body() dto: UpdatePartnerStatusDto) {
    const update: Record<string, unknown> = {};
    if (dto.isAvailable !== undefined) update.isAvailable = dto.isAvailable;
    if (dto.lat !== undefined && dto.lng !== undefined) {
      update.currentLocation = { type: 'Point', coordinates: [dto.lng, dto.lat] };
    }
    const partner = await this.partnerModel.findOneAndUpdate(
      { userId: new Types.ObjectId(user.sub) },
      { $set: update },
      { new: true },
    );
    if (!partner) throw new NotFoundException('Delivery partner profile not found');
    return { partner };
  }

  @Get('assignments/me')
  @Roles(UserRole.DELIVERY_PARTNER)
  async myAssignments(@CurrentUser() user: AuthUser) {
    const items = await this.assignmentModel
      .find({ deliveryPartnerId: new Types.ObjectId(user.sub) })
      .populate({
        path: 'orderId',
        populate: { path: 'restaurantId', select: 'name phone address location' },
      })
      .sort({ createdAt: -1 })
      .limit(50);
    return { count: items.length, items };
  }

  @Patch('orders/:orderId/progress')
  @Roles(UserRole.DELIVERY_PARTNER)
  async updateProgress(
    @Param('orderId') orderId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: DeliveryProgressDto,
  ) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    if (!order.deliveryPartnerId || order.deliveryPartnerId.toString() !== user.sub) {
      throw new ForbiddenException('This order is not assigned to you');
    }

    if (dto.status === OrderStatus.DELIVERED && order.deliveryOtp && dto.otp !== order.deliveryOtp) {
      throw new BadRequestException('Invalid delivery OTP');
    }

    this.stateService.assertCanTransition(order.orderStatus, dto.status);
    order.orderStatus = dto.status;

    const assignment = await this.assignmentModel.findOne({
      orderId: order._id,
      deliveryPartnerId: new Types.ObjectId(user.sub),
    });

    if (dto.status === OrderStatus.PICKED_UP && assignment) {
      assignment.status = DeliveryAssignmentStatus.PICKED_UP;
      assignment.pickedUpAt = new Date();
      await assignment.save();
    } else if (dto.status === OrderStatus.OUT_FOR_DELIVERY && assignment) {
      assignment.status = DeliveryAssignmentStatus.OUT_FOR_DELIVERY;
      await assignment.save();
    } else if (dto.status === OrderStatus.DELIVERED) {
      order.deliveredAt = new Date();
      if (order.paymentMethod === PaymentMethod.COD && order.paymentStatus === PaymentStatus.COD_PENDING) {
        order.paymentStatus = PaymentStatus.COD_COLLECTED;
      }
      if (assignment) {
        assignment.status = DeliveryAssignmentStatus.DELIVERED;
        assignment.deliveredAt = new Date();
        await assignment.save();
      }
      await this.partnerModel.updateOne(
        { userId: new Types.ObjectId(user.sub) },
        { $set: { activeOrderId: null, isAvailable: true } },
      );
      await this.ordersService.createCommissionRecord(order);
    }

    if (dto.lat !== undefined && dto.lng !== undefined && assignment) {
      await this.locationModel.create({
        assignmentId: assignment._id,
        orderId: order._id,
        location: { type: 'Point', coordinates: [dto.lng, dto.lat] },
        timestamp: new Date(),
      });
      await this.partnerModel.updateOne(
        { userId: new Types.ObjectId(user.sub) },
        { $set: { currentLocation: { type: 'Point', coordinates: [dto.lng, dto.lat] } } },
      );
      this.realtime.emitLocation(order._id.toString(), dto.lat, dto.lng);
    }

    order.events.push({
      status: dto.status,
      actorId: new Types.ObjectId(user.sub),
      actorRole: UserRole.DELIVERY_PARTNER,
      reason: dto.reason || `Delivery partner updated status to ${dto.status}`,
      timestamp: new Date(),
    });
    await order.save();
    this.realtime.emitOrderUpdate(order, 'order.updated');

    return { order };
  }
}
