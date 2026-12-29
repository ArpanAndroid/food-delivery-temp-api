import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  NotFoundException,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { PaymentStatus } from '../../common/enums/domain.enums';
import { Order, Payment } from '../../database/schemas';

export class CreatePaymentOrderDto {
  @IsString()
  orderId: string;

  @IsString()
  idempotencyKey: string;
}

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    @InjectModel(Payment.name) private readonly paymentModel: Model<Payment>,
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    private readonly config: ConfigService,
  ) {}

  @ApiBearerAuth()
  @Post('create')
  async createPayment(@CurrentUser() user: AuthUser, @Body() dto: CreatePaymentOrderDto) {
    const existing = await this.paymentModel.findOne({ idempotencyKey: dto.idempotencyKey });
    if (existing) return { payment: existing, idempotentReplay: true };

    const order = await this.orderModel.findOne({
      _id: dto.orderId,
      customerId: new Types.ObjectId(user.sub),
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('Order is already paid');
    }

    const keyId = this.config.get<string>('razorpay.keyId');
    // Server-side Razorpay order ID creation goes here once merchant keys are configured.
    // Never expose RAZORPAY_KEY_SECRET to mobile clients.
    const providerOrderId = keyId ? `order_rzp_${Date.now()}` : `order_mock_${Date.now()}`;

    const payment = await this.paymentModel.create({
      orderId: order._id,
      customerId: new Types.ObjectId(user.sub),
      gateway: 'RAZORPAY',
      providerOrderId,
      amountPaise: order.priceBreakdown.grandTotalPaise,
      currency: 'INR',
      status: PaymentStatus.PENDING,
      idempotencyKey: dto.idempotencyKey,
    });

    return {
      payment,
      razorpayKeyId: keyId || null,
      amountPaise: payment.amountPaise,
      currency: 'INR',
    };
  }

  @Public()
  @Post('webhook')
  async handleRazorpayWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Headers('x-razorpay-event-id') eventId: string | undefined,
    @Body() body: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } } } },
  ) {
    const webhookSecret = this.config.get<string>('razorpay.webhookSecret');
    if (!webhookSecret) {
      throw new BadRequestException('RAZORPAY_WEBHOOK_SECRET is not configured');
    }
    if (!signature || !req.rawBody) {
      throw new UnauthorizedException('Missing webhook signature or raw body');
    }

    const expected = createHmac('sha256', webhookSecret).update(req.rawBody).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature');
    }

    const entity = body?.payload?.payment?.entity;
    if (!entity?.order_id) return { received: true };

    const payment = await this.paymentModel.findOne({ providerOrderId: entity.order_id });
    if (!payment) return { received: true };

    // Idempotent event handling
    if (eventId && payment.webhookEventIds.includes(eventId)) {
      return { received: true, duplicate: true };
    }

    if (eventId) payment.webhookEventIds.push(eventId);
    if (entity.id) payment.providerPaymentId = entity.id;

    if (body.event === 'payment.captured') {
      payment.status = PaymentStatus.PAID;
      await this.orderModel.updateOne(
        { _id: payment.orderId },
        { $set: { paymentStatus: PaymentStatus.PAID } },
      );
    } else if (body.event === 'payment.failed') {
      payment.status = PaymentStatus.FAILED;
      await this.orderModel.updateOne(
        { _id: payment.orderId },
        { $set: { paymentStatus: PaymentStatus.FAILED } },
      );
    }

    await payment.save();
    return { received: true };
  }
}
