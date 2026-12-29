import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  CommissionRecord,
  CommissionRecordSchema,
  Coupon,
  CouponSchema,
  DeliveryAssignment,
  DeliveryAssignmentSchema,
  DeliveryPartner,
  DeliveryPartnerSchema,
  Order,
  OrderSchema,
  Payment,
  PaymentSchema,
  Restaurant,
  RestaurantSchema,
  Settlement,
  SettlementSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { OrdersModule } from '../orders/orders.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [
    OrdersModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Restaurant.name, schema: RestaurantSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: DeliveryPartner.name, schema: DeliveryPartnerSchema },
      { name: DeliveryAssignment.name, schema: DeliveryAssignmentSchema },
      { name: Coupon.name, schema: CouponSchema },
      { name: CommissionRecord.name, schema: CommissionRecordSchema },
      { name: Settlement.name, schema: SettlementSchema },
    ]),
  ],
  controllers: [AdminController],
})
export class AdminModule {}
