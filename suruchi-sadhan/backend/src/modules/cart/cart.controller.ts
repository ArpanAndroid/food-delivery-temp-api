import { Body, Controller, Delete, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/auth.decorators';
import { CartService } from './cart.service';

export class UpsertCartItemDto {
  @IsString()
  restaurantId: string;

  @IsString()
  menuItemId: string;

  @IsInt()
  @Min(0)
  @Max(50)
  quantity: number;

  @IsOptional()
  @IsBoolean()
  replaceCart?: boolean;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthUser) {
    return this.cartService.getCart(user.sub);
  }

  @Post('items')
  upsertItem(@CurrentUser() user: AuthUser, @Body() dto: UpsertCartItemDto) {
    return this.cartService.upsertItem(user.sub, dto);
  }

  @Delete()
  clearCart(@CurrentUser() user: AuthUser) {
    return this.cartService.clearCart(user.sub);
  }
}
