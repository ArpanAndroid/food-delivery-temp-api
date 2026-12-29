import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { OrderStatus } from '../../common/enums/domain.enums';
import { Order, Restaurant, Review } from '../../database/schemas';

export class CreateReviewDto {
  @IsString()
  orderId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  comment?: string;
}

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
  ) {}

  @ApiBearerAuth()
  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    const order = await this.orderModel.findOne({
      _id: dto.orderId,
      customerId: new Types.ObjectId(user.sub),
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.orderStatus !== OrderStatus.DELIVERED) {
      throw new BadRequestException('Only delivered orders can be reviewed');
    }

    const review = await this.reviewModel.create({
      orderId: order._id,
      customerId: new Types.ObjectId(user.sub),
      restaurantId: order.restaurantId,
      rating: dto.rating,
      comment: dto.comment || '',
    });

    const stats = await this.reviewModel.aggregate([
      { $match: { restaurantId: order.restaurantId, moderationStatus: 'VISIBLE' } },
      { $group: { _id: null, avg: { $avg: '$rating' } } },
    ]);
    if (stats[0]?.avg) {
      await this.restaurantModel.updateOne(
        { _id: order.restaurantId },
        { $set: { rating: Math.round(stats[0].avg * 10) / 10 } },
      );
    }

    return { review };
  }

  @Public()
  @Get('restaurant/:restaurantId')
  async listByRestaurant(@Param('restaurantId') restaurantId: string) {
    const items = await this.reviewModel
      .find({ restaurantId: new Types.ObjectId(restaurantId), moderationStatus: 'VISIBLE' })
      .populate('customerId', 'name')
      .sort({ createdAt: -1 })
      .limit(50);
    return { count: items.length, items };
  }
}
