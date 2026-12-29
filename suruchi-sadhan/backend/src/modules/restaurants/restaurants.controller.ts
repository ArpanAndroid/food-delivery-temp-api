import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import {
  AddMemberDto,
  CreateRestaurantDto,
  SetHoursDto,
  UpdateRestaurantDto,
} from './dto/restaurant.dto';
import { RestaurantsService } from './restaurants.service';

@ApiTags('Restaurants')
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Public()
  @Get()
  listNearby(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('search') search?: string,
    @Query('cuisine') cuisine?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.restaurantsService.listNearby({
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      search,
      cuisine,
      radiusKm: radiusKm ? Number(radiusKm) : undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @ApiBearerAuth()
  @Get('mine')
  listMine(@CurrentUser() user: AuthUser) {
    return this.restaurantsService.listMine(user);
  }

  @Public()
  @Get(':id')
  getById(@Param('id') id: string) {
    return this.restaurantsService.getById(id);
  }

  @ApiBearerAuth()
  @Post()
  submitOnboarding(@CurrentUser() user: AuthUser, @Body() dto: CreateRestaurantDto) {
    return this.restaurantsService.submitOnboarding(user, dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateRestaurantDto,
  ) {
    return this.restaurantsService.update(id, user, dto);
  }

  @ApiBearerAuth()
  @Post(':id/members')
  addMember(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AddMemberDto,
  ) {
    return this.restaurantsService.addMember(id, user, dto);
  }

  @ApiBearerAuth()
  @Put(':id/hours')
  setHours(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SetHoursDto,
  ) {
    return this.restaurantsService.setHours(id, user, dto);
  }
}
