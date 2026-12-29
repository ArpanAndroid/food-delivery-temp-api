import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  MenuCategory,
  MenuCategorySchema,
  MenuItem,
  MenuItemSchema,
} from '../../database/schemas';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { MenuController } from './menu.controller';

@Module({
  imports: [
    RestaurantsModule,
    MongooseModule.forFeature([
      { name: MenuCategory.name, schema: MenuCategorySchema },
      { name: MenuItem.name, schema: MenuItemSchema },
    ]),
  ],
  controllers: [MenuController],
  exports: [MongooseModule],
})
export class MenuModule {}
