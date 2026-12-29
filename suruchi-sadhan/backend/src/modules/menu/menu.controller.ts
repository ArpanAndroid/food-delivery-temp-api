import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { MenuCategory, MenuItem } from '../../database/schemas';
import { RestaurantsService } from '../restaurants/restaurants.service';

export class CreateCategoryDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class CreateMenuItemDto {
  @IsString()
  categoryId: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(0)
  pricePaise: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  discountPricePaise?: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  isVeg?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  preparationTimeMinutes?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class UpdateMenuItemDto {
  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  pricePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  discountPricePaise?: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  isVeg?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  preparationTimeMinutes?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

@ApiTags('Menu')
@Controller('restaurants/:restaurantId')
export class MenuController {
  constructor(
    @InjectModel(MenuCategory.name) private readonly categoryModel: Model<MenuCategory>,
    @InjectModel(MenuItem.name) private readonly itemModel: Model<MenuItem>,
    private readonly restaurantsService: RestaurantsService,
  ) {}

  @Public()
  @Get('menu')
  async getMenu(
    @Param('restaurantId') restaurantId: string,
    @Query('categoryId') categoryId?: string,
    @Query('isVeg') isVeg?: string,
    @Query('availableOnly') availableOnly?: string,
  ) {
    const rid = new Types.ObjectId(restaurantId);
    const filter: Record<string, unknown> = { restaurantId: rid };
    if (categoryId) filter.categoryId = new Types.ObjectId(categoryId);
    if (isVeg !== undefined) filter.isVeg = isVeg === 'true';
    if (availableOnly === 'true') filter.isAvailable = true;

    const [categories, items] = await Promise.all([
      this.categoryModel.find({ restaurantId: rid, isActive: true }).sort({ sortOrder: 1 }),
      this.itemModel.find(filter).sort({ name: 1 }),
    ]);

    return { categories, items, count: items.length };
  }

  @ApiBearerAuth()
  @Post('menu-categories')
  async createCategory(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCategoryDto,
  ) {
    await this.restaurantsService.assertMemberOrAdmin(restaurantId, user);
    const category = await this.categoryModel.create({
      restaurantId: new Types.ObjectId(restaurantId),
      name: dto.name.trim(),
      sortOrder: dto.sortOrder ?? 0,
      isActive: true,
    });
    return { category };
  }

  @ApiBearerAuth()
  @Post('menu-items')
  async createItem(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMenuItemDto,
  ) {
    await this.restaurantsService.assertMemberOrAdmin(restaurantId, user);
    const category = await this.categoryModel.findOne({
      _id: dto.categoryId,
      restaurantId: new Types.ObjectId(restaurantId),
    });
    if (!category) throw new NotFoundException('Menu category not found for this restaurant');

    const item = await this.itemModel.create({
      restaurantId: new Types.ObjectId(restaurantId),
      categoryId: category._id,
      name: dto.name.trim(),
      description: dto.description || '',
      pricePaise: dto.pricePaise,
      discountPricePaise: dto.discountPricePaise ?? null,
      imageUrl: dto.imageUrl || null,
      isVeg: dto.isVeg ?? true,
      isAvailable: dto.isAvailable ?? true,
      preparationTimeMinutes: dto.preparationTimeMinutes ?? 15,
      tags: dto.tags || [],
    });
    return { item };
  }

  @ApiBearerAuth()
  @Patch('menu-items/:itemId')
  async updateItem(
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateMenuItemDto,
  ) {
    await this.restaurantsService.assertMemberOrAdmin(restaurantId, user);
    const item = await this.itemModel.findOneAndUpdate(
      { _id: itemId, restaurantId: new Types.ObjectId(restaurantId) },
      { $set: dto },
      { new: true },
    );
    if (!item) throw new NotFoundException('Menu item not found');
    return { item };
  }

  @ApiBearerAuth()
  @Delete('menu-items/:itemId')
  async deleteItem(
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.restaurantsService.assertMemberOrAdmin(restaurantId, user);
    const deleted = await this.itemModel.deleteOne({
      _id: itemId,
      restaurantId: new Types.ObjectId(restaurantId),
    });
    if (!deleted.deletedCount) throw new NotFoundException('Menu item not found');
    return { deleted: true };
  }
}
