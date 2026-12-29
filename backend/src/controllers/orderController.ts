import { NextFunction, Request, Response } from 'express';
import { Order, OrderStatus } from '../models/Order';
import { MenuItem } from '../models/MenuItem';
import { Restaurant } from '../models/Restaurant';
import { DeliveryPartner } from '../models/DeliveryPartner';

function generateOrderNumber(): string {
  const random = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${Date.now()}-${random}`;
}

export async function placeOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { restaurantId, items, deliveryAddress, paymentMethod, deliveryFee = 0 } = req.body;
    if (
      !restaurantId ||
      !Array.isArray(items) ||
      items.length === 0 ||
      !deliveryAddress?.street ||
      !deliveryAddress?.city
    ) {
      res.status(400).json({
        message: 'restaurantId, non-empty items, and deliveryAddress (street, city) are required',
      });
      return;
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      res.status(404).json({ message: 'Restaurant not found' });
      return;
    }
    if (!restaurant.isOpen) {
      res.status(400).json({ message: 'Restaurant is currently closed' });
      return;
    }

    const menuItemIds = items.map((i: { menuItemId: string }) => i.menuItemId);
    const dbItems = await MenuItem.find({ _id: { $in: menuItemIds }, restaurantId });
    const dbItemMap = new Map(dbItems.map((item) => [item._id.toString(), item]));

    let itemsSubtotal = 0;
    const orderItems = [];

    for (const reqItem of items) {
      const dbItem = dbItemMap.get(String(reqItem.menuItemId));
      if (!dbItem) {
        res.status(400).json({ message: `Menu item ${reqItem.menuItemId} does not belong to this restaurant` });
        return;
      }
      if (!dbItem.isAvailable) {
        res.status(400).json({ message: `Menu item "${dbItem.name}" is currently unavailable` });
        return;
      }

      const quantity = Math.max(1, Number(reqItem.quantity) || 1);
      const effectivePrice = dbItem.discountPrice !== undefined ? dbItem.discountPrice : dbItem.price;
      const subtotal = effectivePrice * quantity;
      itemsSubtotal += subtotal;

      orderItems.push({
        menuItemId: dbItem._id,
        name: dbItem.name,
        price: effectivePrice,
        quantity,
        subtotal,
      });
    }

    const totalAmount = itemsSubtotal + Number(deliveryFee);
    const estimatedDeliveryTime = new Date(Date.now() + (restaurant.deliveryTimeEstimateMins || 35) * 60000);

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      userId: req.user._id,
      restaurantId: restaurant._id,
      items: orderItems,
      itemsSubtotal,
      deliveryFee: Number(deliveryFee),
      totalAmount,
      deliveryAddress,
      paymentMethod: paymentMethod || 'cash_on_delivery',
      status: 'placed',
      estimatedDeliveryTime,
      trackingHistory: [
        {
          status: 'placed',
          note: 'Order placed by customer',
          updatedBy: 'customer',
          timestamp: new Date(),
        },
      ],
    });

    res.status(201).json({ message: 'Order placed successfully', order });
  } catch (error) {
    next(error);
  }
}

export async function getUserOrderHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const filter: Record<string, unknown> = { userId: req.user._id };
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }

    const orders = await Order.find(filter)
      .populate('restaurantId', 'name address phone')
      .populate('deliveryPartnerId', 'name phone vehicleType vehicleNumber currentLocation')
      .sort({ createdAt: -1 });

    res.json({ count: orders.length, orders });
  } catch (error) {
    next(error);
  }
}

export async function trackOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const query = id.startsWith('ORD-') ? { orderNumber: id } : { _id: id };

    const order = await Order.findOne(query)
      .populate('restaurantId', 'name address phone')
      .populate('deliveryPartnerId', 'name phone vehicleType vehicleNumber currentLocation');

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    res.json({
      orderNumber: order.orderNumber,
      status: order.status,
      estimatedDeliveryTime: order.estimatedDeliveryTime,
      deliveredAt: order.deliveredAt,
      deliveryPartner: order.deliveryPartnerId,
      trackingHistory: order.trackingHistory,
      order,
    });
  } catch (error) {
    next(error);
  }
}

export async function assignDeliveryPartner(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { deliveryPartnerId } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    const partner = deliveryPartnerId
      ? await DeliveryPartner.findById(deliveryPartnerId)
      : await DeliveryPartner.findOne({ isAvailable: true, activeOrderId: null });

    if (!partner) {
      res.status(404).json({ message: 'No available delivery partner found' });
      return;
    }

    order.deliveryPartnerId = partner._id;
    order.trackingHistory.push({
      status: order.status,
      note: `Assigned to delivery partner ${partner.name}`,
      updatedBy: 'system',
      timestamp: new Date(),
    });
    await order.save();

    partner.activeOrderId = order._id;
    partner.isAvailable = false;
    await partner.save();

    res.json({ message: 'Delivery partner assigned', order });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatusByRestaurant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { status, note } = req.body as { status: OrderStatus; note?: string };
    const allowedRestaurantStatuses: OrderStatus[] = ['confirmed', 'preparing', 'ready_for_pickup', 'cancelled'];
    if (!allowedRestaurantStatuses.includes(status)) {
      res.status(400).json({
        message: `Restaurant can only set status to: ${allowedRestaurantStatuses.join(', ')}`,
      });
      return;
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    const restaurant = await Restaurant.findById(order.restaurantId);
    if (!restaurant || (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin')) {
      res.status(403).json({ message: 'Not authorized to update this order' });
      return;
    }

    order.status = status;
    if (status === 'cancelled' && note) {
      order.cancellationReason = note;
    }
    order.trackingHistory.push({
      status,
      note: note || `Order marked as ${status}`,
      updatedBy: 'restaurant',
      timestamp: new Date(),
    });

    await order.save();
    res.json({ message: 'Order status updated', order });
  } catch (error) {
    next(error);
  }
}

export async function updateDeliveryStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.deliveryPartner) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { status, note, lat, lng } = req.body as {
      status: OrderStatus;
      note?: string;
      lat?: number;
      lng?: number;
    };
    const allowedDeliveryStatuses: OrderStatus[] = ['picked_up', 'out_for_delivery', 'delivered'];
    if (!allowedDeliveryStatuses.includes(status)) {
      res.status(400).json({
        message: `Delivery partner can only set status to: ${allowedDeliveryStatuses.join(', ')}`,
      });
      return;
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (!order.deliveryPartnerId || order.deliveryPartnerId.toString() !== req.deliveryPartner._id.toString()) {
      res.status(403).json({ message: 'This order is not assigned to you' });
      return;
    }

    order.status = status;
    if (status === 'delivered') {
      order.deliveredAt = new Date();
      order.paymentStatus = 'paid';
      req.deliveryPartner.activeOrderId = null;
      req.deliveryPartner.isAvailable = true;
    }

    if (lat !== undefined && lng !== undefined) {
      req.deliveryPartner.currentLocation = {
        lat: Number(lat),
        lng: Number(lng),
        updatedAt: new Date(),
      };
    }

    order.trackingHistory.push({
      status,
      note: note || `Delivery status updated to ${status}`,
      updatedBy: 'delivery_partner',
      location: lat !== undefined && lng !== undefined ? { lat: Number(lat), lng: Number(lng) } : undefined,
      timestamp: new Date(),
    });

    await Promise.all([order.save(), req.deliveryPartner.save()]);
    res.json({ message: 'Delivery status updated', order });
  } catch (error) {
    next(error);
  }
}

export async function getDeliveryPartnerOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.deliveryPartner) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const filter: Record<string, unknown> = { deliveryPartnerId: req.deliveryPartner._id };
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }

    const orders = await Order.find(filter)
      .populate('restaurantId', 'name address phone')
      .populate('userId', 'name phone')
      .sort({ createdAt: -1 });

    res.json({ count: orders.length, orders });
  } catch (error) {
    next(error);
  }
}
