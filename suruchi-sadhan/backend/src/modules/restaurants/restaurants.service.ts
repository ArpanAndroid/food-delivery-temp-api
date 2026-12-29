import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthUser } from '../../common/decorators/auth.decorators';
import {
  ADMIN_ROLES,
  RestaurantApprovalStatus,
  RestaurantMemberRole,
} from '../../common/enums/domain.enums';
import {
  Restaurant,
  RestaurantHours,
  RestaurantMember,
} from '../../database/schemas';
import {
  AddMemberDto,
  CreateRestaurantDto,
  SetHoursDto,
  UpdateRestaurantDto,
} from './dto/restaurant.dto';

@Injectable()
export class RestaurantsService {
  constructor(
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
    @InjectModel(RestaurantMember.name) private readonly memberModel: Model<RestaurantMember>,
    @InjectModel(RestaurantHours.name) private readonly hoursModel: Model<RestaurantHours>,
  ) {}

  async assertMemberOrAdmin(
    restaurantId: string,
    user: AuthUser,
    allowedMemberRoles: RestaurantMemberRole[] = [
      RestaurantMemberRole.OWNER,
      RestaurantMemberRole.MANAGER,
      RestaurantMemberRole.STAFF,
    ],
  ): Promise<Restaurant> {
    const restaurant = await this.restaurantModel.findById(restaurantId);
    if (!restaurant) throw new NotFoundException('Restaurant not found');

    if (user.roles.some((r) => ADMIN_ROLES.includes(r))) {
      return restaurant;
    }

    const member = await this.memberModel.findOne({
      restaurantId: restaurant._id,
      userId: new Types.ObjectId(user.sub),
      status: 'ACTIVE',
    });

    if (!member || !allowedMemberRoles.includes(member.role)) {
      throw new ForbiddenException('You do not have access to this restaurant');
    }
    return restaurant;
  }

  async submitOnboarding(user: AuthUser, dto: CreateRestaurantDto) {
    const restaurant = await this.restaurantModel.create({
      ownerUserId: new Types.ObjectId(user.sub),
      name: dto.name.trim(),
      description: dto.description || '',
      cuisines: dto.cuisines || [],
      phone: dto.phone.trim(),
      address: dto.address,
      location: { type: 'Point', coordinates: [dto.lng, dto.lat] },
      approvalStatus: RestaurantApprovalStatus.PENDING,
      isOpen: false,
      deliveryRadiusKm: dto.deliveryRadiusKm ?? 4,
      minOrderPaise: dto.minOrderPaise ?? 0,
      avgPrepMinutes: dto.avgPrepMinutes ?? 30,
      imageUrl: dto.imageUrl || null,
      fssaiNumber: dto.fssaiNumber || null,
    });

    await this.memberModel.create({
      restaurantId: restaurant._id,
      userId: new Types.ObjectId(user.sub),
      role: RestaurantMemberRole.OWNER,
      status: 'ACTIVE',
    });

    return { restaurant };
  }

  async listNearby(params: {
    lat?: number;
    lng?: number;
    search?: string;
    cuisine?: string;
    radiusKm?: number;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 20));
    const filter: Record<string, unknown> = {
      approvalStatus: RestaurantApprovalStatus.APPROVED,
    };

    if (params.search?.trim()) {
      filter.name = { $regex: params.search.trim(), $options: 'i' };
    }
    if (params.cuisine?.trim()) {
      filter.cuisines = { $in: [new RegExp(params.cuisine.trim(), 'i')] };
    }
    if (params.lat !== undefined && params.lng !== undefined) {
      const maxMeters = (params.radiusKm || 10) * 1000;
      filter.location = {
        $near: {
          $geometry: { type: 'Point', coordinates: [params.lng, params.lat] },
          $maxDistance: maxMeters,
        },
      };
    }

    const items = await this.restaurantModel
      .find(filter)
      .skip((page - 1) * limit)
      .limit(limit);

    return { count: items.length, page, limit, items };
  }

  async getById(id: string) {
    const restaurant = await this.restaurantModel.findById(id);
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    const hours = await this.hoursModel.find({ restaurantId: restaurant._id }).sort({ dayOfWeek: 1 });
    return { restaurant, hours };
  }

  async listMine(user: AuthUser) {
    const memberships = await this.memberModel
      .find({ userId: new Types.ObjectId(user.sub), status: 'ACTIVE' })
      .populate('restaurantId');
    return { count: memberships.length, items: memberships };
  }

  async update(id: string, user: AuthUser, dto: UpdateRestaurantDto) {
    const restaurant = await this.assertMemberOrAdmin(id, user, [
      RestaurantMemberRole.OWNER,
      RestaurantMemberRole.MANAGER,
    ]);

    if (dto.name !== undefined) restaurant.name = dto.name.trim();
    if (dto.description !== undefined) restaurant.description = dto.description;
    if (dto.cuisines !== undefined) restaurant.cuisines = dto.cuisines;
    if (dto.phone !== undefined) restaurant.phone = dto.phone;
    if (dto.address !== undefined) restaurant.address = dto.address;
    if (dto.lat !== undefined && dto.lng !== undefined) {
      restaurant.location = { type: 'Point', coordinates: [dto.lng, dto.lat] };
    }
    if (dto.isOpen !== undefined) restaurant.isOpen = dto.isOpen;
    if (dto.deliveryRadiusKm !== undefined) restaurant.deliveryRadiusKm = dto.deliveryRadiusKm;
    if (dto.minOrderPaise !== undefined) restaurant.minOrderPaise = dto.minOrderPaise;
    if (dto.avgPrepMinutes !== undefined) restaurant.avgPrepMinutes = dto.avgPrepMinutes;
    if (dto.imageUrl !== undefined) restaurant.imageUrl = dto.imageUrl;

    await restaurant.save();
    return { restaurant };
  }

  async addMember(restaurantId: string, user: AuthUser, dto: AddMemberDto) {
    await this.assertMemberOrAdmin(restaurantId, user, [RestaurantMemberRole.OWNER]);
    const member = await this.memberModel.findOneAndUpdate(
      {
        restaurantId: new Types.ObjectId(restaurantId),
        userId: new Types.ObjectId(dto.userId),
      },
      { $set: { role: dto.role, status: 'ACTIVE' } },
      { upsert: true, new: true },
    );
    return { member };
  }

  async setHours(restaurantId: string, user: AuthUser, dto: SetHoursDto) {
    await this.assertMemberOrAdmin(restaurantId, user, [
      RestaurantMemberRole.OWNER,
      RestaurantMemberRole.MANAGER,
    ]);
    const ops = dto.hours.map((h) => ({
      updateOne: {
        filter: { restaurantId: new Types.ObjectId(restaurantId), dayOfWeek: h.dayOfWeek },
        update: {
          $set: {
            openTime: h.openTime,
            closeTime: h.closeTime,
            isClosed: Boolean(h.isClosed),
          },
        },
        upsert: true,
      },
    }));
    await this.hoursModel.bulkWrite(ops);
    const hours = await this.hoursModel
      .find({ restaurantId: new Types.ObjectId(restaurantId) })
      .sort({ dayOfWeek: 1 });
    return { hours };
  }
}
