import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  DeliveryAssignment,
  DeliveryAssignmentSchema,
  DeliveryLocation,
  DeliveryLocationSchema,
  DeliveryPartner,
  DeliveryPartnerSchema,
  Order,
  OrderSchema,
} from '../../database/schemas';
import { OrdersModule } from '../orders/orders.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { DeliveryController } from './delivery.controller';

@Module({
  imports: [
    OrdersModule,
    RealtimeModule,
    MongooseModule.forFeature([
      { name: DeliveryPartner.name, schema: DeliveryPartnerSchema },
      { name: DeliveryAssignment.name, schema: DeliveryAssignmentSchema },
      { name: DeliveryLocation.name, schema: DeliveryLocationSchema },
      { name: Order.name, schema: OrderSchema },
    ]),
  ],
  controllers: [DeliveryController],
  exports: [MongooseModule],
})
export class DeliveryModule {}
