import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/auth.decorators';
import { OrderStatus, PaymentMethod } from '../../common/enums/domain.enums';
import { OrdersService } from './orders.service';

export class CheckoutDto {
  @IsString()
  addressId: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.ordersService.checkout(user, dto);
  }

  @Get('my-orders')
  listMyOrders(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ordersService.listMyOrders(
      user,
      page ? Number(page) : 1,
      limit ? Math.min(50, Number(limit)) : 20,
    );
  }

  @Get('restaurant/:restaurantId')
  listRestaurantOrders(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.ordersService.listRestaurantOrders(restaurantId, user, status);
  }

  @Get(':id')
  getOrder(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ordersService.getAuthorizedOrder(id, user);
  }

  @Get(':id/tracking')
  async tracking(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const { order } = await this.ordersService.getAuthorizedOrder(id, user);
    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      estimatedDeliveryAt: order.estimatedDeliveryAt,
      deliveredAt: order.deliveredAt,
      events: order.events,
    };
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.transitionOrder(id, dto.status, user, dto.reason || '');
  }
}
