import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  CouponType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RestaurantApprovalStatus,
  RestaurantMemberRole,
  UserRole,
  UserStatus,
  VehicleType,
} from '../../common/enums/domain.enums';
import {
  AddressSchema,
  CouponSchema,
  DeliveryPartnerSchema,
  MenuCategorySchema,
  MenuItemSchema,
  OrderSchema,
  RestaurantMemberSchema,
  RestaurantSchema,
  UserSchema,
} from '../schemas';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/food_delivery_db';

async function seed() {
  await mongoose.connect(MONGODB_URI);
  const User = mongoose.model('User', UserSchema);
  const Address = mongoose.model('Address', AddressSchema);
  const Restaurant = mongoose.model('Restaurant', RestaurantSchema);
  const RestaurantMember = mongoose.model('RestaurantMember', RestaurantMemberSchema);
  const MenuCategory = mongoose.model('MenuCategory', MenuCategorySchema);
  const MenuItem = mongoose.model('MenuItem', MenuItemSchema);
  const DeliveryPartner = mongoose.model('DeliveryPartner', DeliveryPartnerSchema);
  const Coupon = mongoose.model('Coupon', CouponSchema);
  const Order = mongoose.model('Order', OrderSchema);

  const hash = await bcrypt.hash('password123', 10);

  const upsertUser = async (
    phone: string,
    name: string,
    email: string,
    roles: UserRole[],
  ) =>
    User.findOneAndUpdate(
      { phone },
      { $setOnInsert: { name, phone, email, passwordHash: hash, roles, status: UserStatus.ACTIVE, phoneVerified: true } },
      { upsert: true, new: true },
    );

  const admin = await upsertUser('+919000000001', 'Suruchi Super Admin', 'admin@suruchisadhan.in', [UserRole.SUPER_ADMIN, UserRole.ADMIN]);
  const owner = await upsertUser('+919000000002', 'Nahata Kitchen Owner', 'owner@suruchisadhan.in', [UserRole.RESTAURANT_OWNER]);
  const customer = await upsertUser('+919000000003', 'Ananya Sen', 'ananya@example.com', [UserRole.CUSTOMER]);
  const rider = await upsertUser('+919000000004', 'Suman Das', 'suman.rider@example.com', [UserRole.DELIVERY_PARTNER]);

  let address = await Address.findOne({ userId: customer._id });
  if (!address) {
    address = await Address.create({
      userId: customer._id,
      label: 'Home',
      receiverName: 'Ananya Sen',
      receiverPhone: '+919000000003',
      addressLine: 'Station Road, Near Nahata Bazar',
      area: 'Nahata',
      city: 'North 24 Parganas',
      state: 'West Bengal',
      pincode: '743290',
      location: { type: 'Point', coordinates: [88.705, 22.976] },
      isDefault: true,
    });
  }

  let restaurant = await Restaurant.findOne({ name: 'Suruchi Bangla Kitchen' });
  if (!restaurant) {
    restaurant = await Restaurant.create({
      ownerUserId: owner._id,
      name: 'Suruchi Bangla Kitchen',
      description: 'Fresh authentic Bengali meals, biryanis, and snacks delivered across Nahata.',
      cuisines: ['Bengali', 'Biryani', 'Snacks'],
      phone: '+919000000002',
      address: {
        line1: 'Main Road, Nahata Bazar',
        area: 'Nahata',
        city: 'North 24 Parganas',
        state: 'West Bengal',
        pincode: '743290',
      },
      location: { type: 'Point', coordinates: [88.706, 22.975] },
      approvalStatus: RestaurantApprovalStatus.APPROVED,
      approvalReason: 'Verified pilot partner',
      isOpen: true,
      deliveryRadiusKm: 5,
      minOrderPaise: 10000, // ₹100.00
      avgPrepMinutes: 25,
      commissionPercent: 15,
      rating: 4.7,
    });
  }

  await RestaurantMember.findOneAndUpdate(
    { restaurantId: restaurant._id, userId: owner._id },
    { $setOnInsert: { role: RestaurantMemberRole.OWNER, status: 'ACTIVE' } },
    { upsert: true },
  );

  let catMain = await MenuCategory.findOne({ restaurantId: restaurant._id, name: 'Main Course' });
  if (!catMain) {
    catMain = await MenuCategory.create({ restaurantId: restaurant._id, name: 'Main Course', sortOrder: 1 });
  }
  let catBiryani = await MenuCategory.findOne({ restaurantId: restaurant._id, name: 'Biryani & Rice' });
  if (!catBiryani) {
    catBiryani = await MenuCategory.create({ restaurantId: restaurant._id, name: 'Biryani & Rice', sortOrder: 2 });
  }

  const existingItems = await MenuItem.countDocuments({ restaurantId: restaurant._id });
  if (existingItems === 0) {
    await MenuItem.insertMany([
      {
        restaurantId: restaurant._id,
        categoryId: catMain._id,
        name: 'Shorshe Ilish Thali',
        description: 'Steamed hilsa in mustard gravy served with plain rice.',
        pricePaise: 26000, // ₹260.00
        discountPricePaise: 24000, // ₹240.00
        isVeg: false,
        isAvailable: true,
        preparationTimeMinutes: 20,
        tags: ['bengali', 'bestseller'],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catMain._id,
        name: 'Paneer Kosha',
        description: 'Rich spiced cottage cheese curry.',
        pricePaise: 18000, // ₹180.00
        isVeg: true,
        isAvailable: true,
        preparationTimeMinutes: 15,
        tags: ['veg', 'popular'],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catBiryani._id,
        name: 'Kolkata Chicken Biryani',
        description: 'Fragrant rice with spiced chicken, potato, and egg.',
        pricePaise: 19000, // ₹190.00
        isVeg: false,
        isAvailable: true,
        preparationTimeMinutes: 25,
        tags: ['biryani', 'kolkata'],
      },
    ]);
  }

  await DeliveryPartner.findOneAndUpdate(
    { userId: rider._id },
    {
      $setOnInsert: {
        vehicleType: VehicleType.BIKE,
        vehicleNumber: 'WB-24-AB-2027',
        verificationStatus: 'VERIFIED',
        isAvailable: true,
        currentLocation: { type: 'Point', coordinates: [88.7055, 22.9755] },
      },
    },
    { upsert: true },
  );

  await Coupon.findOneAndUpdate(
    { code: 'WELCOME50' },
    {
      $setOnInsert: {
        code: 'WELCOME50',
        description: '₹50 off on orders above ₹199',
        type: CouponType.FLAT,
        value: 5000,
        minOrderPaise: 19900,
        maxDiscountPaise: 5000,
        usageLimit: 1000,
        validFrom: new Date('2026-01-01T00:00:00Z'),
        validUntil: new Date('2028-12-31T23:59:59Z'),
        isActive: true,
      },
    },
    { upsert: true },
  );

  const sampleOrderExists = await Order.findOne({ orderNumber: 'SS-2027-000001' });
  if (!sampleOrderExists) {
    const firstItem = await MenuItem.findOne({ restaurantId: restaurant._id });
    if (firstItem) {
      await Order.create({
        orderNumber: 'SS-2027-000001',
        customerId: customer._id,
        restaurantId: restaurant._id,
        items: [
          {
            menuItemId: firstItem._id,
            nameSnapshot: firstItem.name,
            quantity: 1,
            unitPricePaise: firstItem.discountPricePaise ?? firstItem.pricePaise,
            totalPricePaise: firstItem.discountPricePaise ?? firstItem.pricePaise,
          },
        ],
        deliveryAddressSnapshot: {
          receiverName: address.receiverName,
          receiverPhone: address.receiverPhone,
          addressLine: address.addressLine,
          area: address.area,
          city: address.city,
          pincode: address.pincode,
          coordinates: address.location?.coordinates,
        },
        priceBreakdown: {
          itemTotalPaise: firstItem.discountPricePaise ?? firstItem.pricePaise,
          deliveryFeePaise: 3000,
          discountPaise: 0,
          taxPaise: 0,
          grandTotalPaise: (firstItem.discountPricePaise ?? firstItem.pricePaise) + 3000,
        },
        paymentMethod: PaymentMethod.COD,
        paymentStatus: PaymentStatus.COD_PENDING,
        orderStatus: OrderStatus.PLACED,
        deliveryOtp: '4829',
        events: [
          {
            status: OrderStatus.PLACED,
            actorId: customer._id,
            actorRole: UserRole.CUSTOMER,
            reason: 'Seeded pilot order',
            timestamp: new Date(),
          },
        ],
      });
    }
  }

  // eslint-disable-next-line no-console
  console.log('Suruchi Sadhan seed complete!');
  // eslint-disable-next-line no-console
  console.log('Admin:    admin@suruchisadhan.in / password123 (phone: +919000000001)');
  // eslint-disable-next-line no-console
  console.log('Owner:    owner@suruchisadhan.in / password123 (phone: +919000000002)');
  // eslint-disable-next-line no-console
  console.log('Customer: ananya@example.com / password123 (phone: +919000000003)');
  // eslint-disable-next-line no-console
  console.log('Rider:    suman.rider@example.com / password123 (phone: +919000000004)');
  await mongoose.disconnect();
  void admin;
}

seed().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Seed failed:', err);
  process.exit(1);
});
