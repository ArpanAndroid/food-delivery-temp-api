import { NextFunction, Request, Response } from 'express';
import { User } from '../models/User';
import { Restaurant } from '../models/Restaurant';
import { MenuItem } from '../models/MenuItem';
import { DeliveryPartner } from '../models/DeliveryPartner';
import { Order, ORDER_STATUSES, OrderStatus } from '../models/Order';

export async function getDashboardStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [totalUsers, totalRestaurants, totalMenuItems, totalDeliveryPartners, totalOrders, revenueAgg] =
      await Promise.all([
        User.countDocuments(),
        Restaurant.countDocuments(),
        MenuItem.countDocuments(),
        DeliveryPartner.countDocuments(),
        Order.countDocuments(),
        Order.aggregate([
          { $match: { status: { $ne: 'cancelled' } } },
          { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } },
        ]),
      ]);

    const ordersByStatus = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.json({
      stats: {
        totalUsers,
        totalRestaurants,
        totalMenuItems,
        totalDeliveryPartners,
        totalOrders,
        totalRevenue: revenueAgg[0]?.totalRevenue || 0,
        ordersByStatus,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = {};
    if (typeof req.query.role === 'string' && req.query.role.trim()) {
      filter.role = req.query.role.trim();
    }
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (error) {
    next(error);
  }
}

export async function toggleUserActive(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    user.isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !user.isActive;
    await user.save();
    res.json({ message: 'User status updated', user });
  } catch (error) {
    next(error);
  }
}

export async function listDeliveryPartners(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.isAvailable !== undefined) {
      filter.isAvailable = req.query.isAvailable === 'true';
    }
    const partners = await DeliveryPartner.find(filter).sort({ createdAt: -1 });
    res.json({ count: partners.length, partners });
  } catch (error) {
    next(error);
  }
}

export async function listAllOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.restaurantId === 'string' && req.query.restaurantId.trim()) {
      filter.restaurantId = req.query.restaurantId.trim();
    }

    const orders = await Order.find(filter)
      .populate('userId', 'name email phone')
      .populate('restaurantId', 'name phone')
      .populate('deliveryPartnerId', 'name phone vehicleNumber')
      .sort({ createdAt: -1 });

    res.json({ count: orders.length, orders });
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateOrderStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { status, note } = req.body as { status: OrderStatus; note?: string };
    if (!ORDER_STATUSES.includes(status)) {
      res.status(400).json({ message: `Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}` });
      return;
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    order.status = status;
    if (status === 'delivered') {
      order.deliveredAt = new Date();
      order.paymentStatus = 'paid';
    }
    order.trackingHistory.push({
      status,
      note: note || `Admin updated status to ${status}`,
      updatedBy: 'admin',
      timestamp: new Date(),
    });

    await order.save();
    res.json({ message: 'Order updated by admin', order });
  } catch (error) {
    next(error);
  }
}
