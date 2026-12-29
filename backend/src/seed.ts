import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { User } from './models/User';
import { Restaurant } from './models/Restaurant';
import { MenuItem } from './models/MenuItem';
import { DeliveryPartner } from './models/DeliveryPartner';
import { Order } from './models/Order';

async function seedDatabase(): Promise<void> {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Restaurant.deleteMany({}),
    MenuItem.deleteMany({}),
    DeliveryPartner.deleteMany({}),
    Order.deleteMany({}),
  ]);

  await User.create({
    name: 'Platform Admin',
    email: 'admin@foodapp.com',
    password: 'password123',
    phone: '+91-9000000000',
    role: 'admin',
  });

  const owner = await User.create({
    name: 'Spice Garden Owner',
    email: 'owner@spicegarden.com',
    password: 'password123',
    phone: '+91-9876543210',
    role: 'restaurant_owner',
  });

  const customer = await User.create({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'password123',
    phone: '+91-9123456780',
    role: 'customer',
    addresses: [
      {
        label: 'Home',
        street: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        coordinates: { lat: 12.9716, lng: 77.5946 },
        isDefault: true,
      },
    ],
  });

  const restaurant = await Restaurant.create({
    name: 'Spice Garden Kitchen',
    description: 'Authentic North & South Indian cuisine with fast delivery.',
    cuisine: ['Indian', 'Biryani', 'Tandoor'],
    address: {
      street: '100 Indiranagar 100ft Rd',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560038',
      coordinates: { lat: 12.9784, lng: 77.6408 },
    },
    phone: '+91-80-41234567',
    email: 'contact@spicegarden.com',
    rating: 4.6,
    deliveryTimeEstimateMins: 30,
    isOpen: true,
    ownerId: owner._id,
  });

  const menuItems = await MenuItem.insertMany([
    {
      restaurantId: restaurant._id,
      name: 'Paneer Butter Masala',
      description: 'Cottage cheese cubes simmered in rich tomato and butter gravy.',
      category: 'Main Course',
      price: 280,
      discountPrice: 250,
      isVeg: true,
      isAvailable: true,
      preparationTimeMins: 15,
      tags: ['bestseller', 'creamy'],
    },
    {
      restaurantId: restaurant._id,
      name: 'Hyderabadi Chicken Biryani',
      description: 'Aromatic basmati rice slow-cooked with spiced chicken and saffron.',
      category: 'Biryani',
      price: 340,
      isVeg: false,
      isAvailable: true,
      preparationTimeMins: 20,
      tags: ['spicy', 'popular'],
    },
    {
      restaurantId: restaurant._id,
      name: 'Garlic Naan',
      description: 'Tandoor-baked flatbread brushed with garlic butter.',
      category: 'Breads',
      price: 65,
      isVeg: true,
      isAvailable: true,
      preparationTimeMins: 8,
    },
  ]);

  const deliveryPartner = await DeliveryPartner.create({
    name: 'Ravi Kumar',
    email: 'ravi.delivery@example.com',
    password: 'password123',
    phone: '+91-9988776655',
    vehicleType: 'bike',
    vehicleNumber: 'KA-01-AB-1234',
    isAvailable: false,
    currentLocation: { lat: 12.975, lng: 77.62, updatedAt: new Date() },
  });

  const order = await Order.create({
    orderNumber: `ORD-${Date.now()}-1001`,
    userId: customer._id,
    restaurantId: restaurant._id,
    deliveryPartnerId: deliveryPartner._id,
    items: [
      {
        menuItemId: menuItems[0]._id,
        name: menuItems[0].name,
        price: 250,
        quantity: 1,
        subtotal: 250,
      },
      {
        menuItemId: menuItems[2]._id,
        name: menuItems[2].name,
        price: 65,
        quantity: 2,
        subtotal: 130,
      },
    ],
    itemsSubtotal: 380,
    deliveryFee: 30,
    totalAmount: 410,
    deliveryAddress: customer.addresses[0],
    paymentMethod: 'upi',
    paymentStatus: 'paid',
    status: 'out_for_delivery',
    estimatedDeliveryTime: new Date(Date.now() + 20 * 60000),
    trackingHistory: [
      { status: 'placed', note: 'Order placed by customer', updatedBy: 'customer' },
      { status: 'confirmed', note: 'Restaurant confirmed order', updatedBy: 'restaurant' },
      { status: 'preparing', note: 'Chef started preparing', updatedBy: 'restaurant' },
      { status: 'picked_up', note: 'Picked up by Ravi Kumar', updatedBy: 'delivery_partner' },
      {
        status: 'out_for_delivery',
        note: 'On the way to 42 MG Road',
        updatedBy: 'delivery_partner',
        location: { lat: 12.975, lng: 77.62 },
      },
    ],
  });

  deliveryPartner.activeOrderId = order._id;
  await deliveryPartner.save();

  console.log('Seed completed successfully:');
  console.log('- Admin: admin@foodapp.com / password123');
  console.log('- Owner: owner@spicegarden.com / password123');
  console.log('- Customer: aarav@example.com / password123');
  console.log('- Delivery Partner: ravi.delivery@example.com / password123');
  console.log(`- Sample Order: ${order.orderNumber} (${order.status})`);

  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
