import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CouponType } from '../../common/enums/domain.enums';
import { Cart, Coupon, MenuItem, Restaurant } from '../../database/schemas';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private readonly cartModel: Model<Cart>,
    @InjectModel(MenuItem.name) private readonly menuItemModel: Model<MenuItem>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
    @InjectModel(Coupon.name) private readonly couponModel: Model<Coupon>,
    private readonly config: ConfigService,
  ) {}

  async calculatePricing(
    restaurantId: Types.ObjectId,
    rawItems: Array<{ menuItemId: Types.ObjectId; quantity: number }>,
    couponCode?: string | null,
  ) {
    const ids = rawItems.map((i) => i.menuItemId);
    const dbItems = await this.menuItemModel.find({ _id: { $in: ids }, restaurantId });
    const map = new Map(dbItems.map((m) => [m._id.toString(), m]));

    let itemTotalPaise = 0;
    const snapshots = [];

    for (const entry of rawItems) {
      const dbItem = map.get(entry.menuItemId.toString());
      if (!dbItem) {
        throw new BadRequestException(`Menu item ${entry.menuItemId.toString()} not found in restaurant`);
      }
      if (!dbItem.isAvailable) {
        throw new BadRequestException(`"${dbItem.name}" is currently unavailable`);
      }
      const unitPricePaise =
        dbItem.discountPricePaise !== null && dbItem.discountPricePaise !== undefined
          ? dbItem.discountPricePaise
          : dbItem.pricePaise;
      const totalPricePaise = unitPricePaise * entry.quantity;
      itemTotalPaise += totalPricePaise;
      snapshots.push({
        menuItemId: dbItem._id,
        nameSnapshot: dbItem.name,
        quantity: entry.quantity,
        unitPricePaise,
        totalPricePaise,
      });
    }

    const deliveryFeePaise = this.config.get<number>('business.defaultDeliveryFeePaise') || 3000;
    const taxPercent = this.config.get<number>('business.defaultTaxPercent') || 0;
    let discountPaise = 0;

    if (couponCode) {
      const now = new Date();
      const coupon = await this.couponModel.findOne({
        code: couponCode.toUpperCase().trim(),
        isActive: true,
        validFrom: { $lte: now },
        validUntil: { $gte: now },
      });
      if (coupon) {
        const matchesRestaurant =
          !coupon.restaurantId || coupon.restaurantId.toString() === restaurantId.toString();
        const withinLimit =
          coupon.usageLimit === null ||
          coupon.usageLimit === undefined ||
          coupon.usedCount < coupon.usageLimit;
        if (matchesRestaurant && withinLimit && itemTotalPaise >= coupon.minOrderPaise) {
          if (coupon.type === CouponType.FLAT) {
            discountPaise = Math.min(coupon.value, itemTotalPaise);
          } else {
            discountPaise = Math.floor((itemTotalPaise * coupon.value) / 100);
            if (coupon.maxDiscountPaise) {
              discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
            }
          }
        }
      }
    }

    const taxable = Math.max(0, itemTotalPaise - discountPaise);
    const taxPaise = Math.floor((taxable * taxPercent) / 100);
    const grandTotalPaise = Math.max(0, taxable + deliveryFeePaise + taxPaise);

    return {
      items: snapshots,
      priceBreakdown: {
        itemTotalPaise,
        deliveryFeePaise,
        discountPaise,
        taxPaise,
        grandTotalPaise,
      },
    };
  }

  async getCart(customerId: string) {
    const cart = await this.cartModel
      .findOne({ customerId: new Types.ObjectId(customerId) })
      .populate('restaurantId', 'name isOpen approvalStatus minOrderPaise avgPrepMinutes');
    if (!cart || cart.items.length === 0) {
      return { cart: null, pricing: null };
    }
    const restaurantId = (cart.restaurantId as unknown as { _id: Types.ObjectId })._id || cart.restaurantId;
    const pricing = await this.calculatePricing(restaurantId, cart.items, cart.couponCode);
    return { cart, pricing };
  }

  async upsertItem(
    customerId: string,
    payload: {
      restaurantId: string;
      menuItemId: string;
      quantity: number;
      replaceCart?: boolean;
      couponCode?: string;
    },
  ) {
    const cid = new Types.ObjectId(customerId);
    const rid = new Types.ObjectId(payload.restaurantId);
    const mid = new Types.ObjectId(payload.menuItemId);

    const restaurant = await this.restaurantModel.findById(rid);
    if (!restaurant) throw new NotFoundException('Restaurant not found');

    const item = await this.menuItemModel.findOne({ _id: mid, restaurantId: rid });
    if (!item) throw new NotFoundException('Menu item does not belong to this restaurant');
    if (payload.quantity > 0 && !item.isAvailable) {
      throw new BadRequestException(`"${item.name}" is currently unavailable`);
    }

    let cart = await this.cartModel.findOne({ customerId: cid });
    if (cart && cart.restaurantId.toString() !== rid.toString()) {
      if (!payload.replaceCart) {
        throw new ConflictException(
          'Your cart contains items from another restaurant. Pass replaceCart: true to start a new cart.',
        );
      }
      cart.restaurantId = rid;
      cart.items = [];
      cart.couponCode = null;
    }

    if (!cart) {
      cart = await this.cartModel.create({
        customerId: cid,
        restaurantId: rid,
        items: [],
        couponCode: payload.couponCode || null,
      });
    }

    const idx = cart.items.findIndex((i) => i.menuItemId.toString() === mid.toString());
    if (payload.quantity <= 0) {
      if (idx >= 0) cart.items.splice(idx, 1);
    } else if (idx >= 0) {
      cart.items[idx].quantity = payload.quantity;
    } else {
      cart.items.push({ menuItemId: mid, quantity: payload.quantity });
    }

    if (payload.couponCode !== undefined) {
      cart.couponCode = payload.couponCode ? payload.couponCode.toUpperCase().trim() : null;
    }

    if (cart.items.length === 0) {
      await cart.deleteOne();
      return { cart: null, pricing: null };
    }

    await cart.save();
    return this.getCart(customerId);
  }

  async clearCart(customerId: string) {
    await this.cartModel.deleteOne({ customerId: new Types.ObjectId(customerId) });
    return { cleared: true };
  }
}
