import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Address,
  AddressSchema,
  Cart,
  CartSchema,
  CommissionRecord,
  CommissionRecordSchema,
  Coupon,
  CouponSchema,
  Order,
  OrderSchema,
  Restaurant,
  RestaurantSchema,
} from '../../database/schemas';
import { CartModule } from '../cart/cart.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { OrderStateService } from './order-state.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    CartModule,
    RestaurantsModule,
    RealtimeModule,
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Cart.name, schema: CartSchema },
      { name: Address.name, schema: AddressSchema },
      { name: Restaurant.name, schema: RestaurantSchema },
      { name: Coupon.name, schema: CouponSchema },
      { name: CommissionRecord.name, schema: CommissionRecordSchema },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrderStateService],
  exports: [OrdersService, OrderStateService, MongooseModule],
})
export class OrdersModule {}
