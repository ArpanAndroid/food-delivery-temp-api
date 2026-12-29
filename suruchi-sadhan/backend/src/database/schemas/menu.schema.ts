import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ collection: 'menu_categories', timestamps: true })
export class MenuCategory extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true, index: true })
  restaurantId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ default: true })
  isActive: boolean;
}

export const MenuCategorySchema = SchemaFactory.createForClass(MenuCategory);
MenuCategorySchema.index({ restaurantId: 1, sortOrder: 1 });

@Schema({ collection: 'menu_items', timestamps: true })
export class MenuItem extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true })
  restaurantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'MenuCategory', required: true })
  categoryId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true, default: '' })
  description: string;

  // Integer paise: ₹180.00 = 18000
  @Prop({ required: true, min: 0 })
  pricePaise: number;

  @Prop({ type: Number, min: 0, default: null })
  discountPricePaise?: number | null;

  @Prop({ type: String, default: null })
  imageUrl?: string | null;

  @Prop({ default: true })
  isVeg: boolean;

  @Prop({ default: true })
  isAvailable: boolean;

  @Prop({ default: 15, min: 1 })
  preparationTimeMinutes: number;

  @Prop({ type: [String], default: [] })
  tags: string[];
}

export const MenuItemSchema = SchemaFactory.createForClass(MenuItem);
MenuItemSchema.index({ restaurantId: 1, categoryId: 1, isAvailable: 1 });
MenuItemSchema.index({ name: 'text', description: 'text', tags: 'text' });
