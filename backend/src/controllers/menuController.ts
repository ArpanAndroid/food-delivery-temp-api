import { NextFunction, Request, Response } from 'express';
import { MenuItem } from '../models/MenuItem';
import { Restaurant } from '../models/Restaurant';

export async function createMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const {
      restaurantId,
      name,
      description,
      category,
      price,
      discountPrice,
      isVeg,
      isAvailable,
      preparationTimeMins,
      imageUrl,
      tags,
    } = req.body;

    if (!restaurantId || !name || !category || price === undefined) {
      res.status(400).json({ message: 'restaurantId, name, category, and price are required' });
      return;
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      res.status(404).json({ message: 'Restaurant not found' });
      return;
    }

    if (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({ message: 'Not authorized to add items to this restaurant' });
      return;
    }

    const item = await MenuItem.create({
      restaurantId,
      name,
      description,
      category,
      price,
      discountPrice,
      isVeg,
      isAvailable,
      preparationTimeMins,
      imageUrl,
      tags,
    });

    res.status(201).json({ message: 'Menu item created', item });
  } catch (error) {
    next(error);
  }
}

export async function getMenuByRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { category, isVeg, availableOnly } = req.query;
    const filter: Record<string, unknown> = { restaurantId: req.params.restaurantId };

    if (typeof category === 'string' && category.trim()) filter.category = category.trim();
    if (isVeg !== undefined) filter.isVeg = isVeg === 'true';
    if (availableOnly === 'true') filter.isAvailable = true;

    const items = await MenuItem.find(filter).sort({ category: 1, name: 1 });
    res.json({ count: items.length, items });
  } catch (error) {
    next(error);
  }
}

export async function getMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const item = await MenuItem.findById(req.params.id).populate('restaurantId', 'name isOpen');
    if (!item) {
      res.status(404).json({ message: 'Menu item not found' });
      return;
    }
    res.json({ item });
  } catch (error) {
    next(error);
  }
}

export async function updateMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      res.status(404).json({ message: 'Menu item not found' });
      return;
    }

    const restaurant = await Restaurant.findById(item.restaurantId);
    if (!restaurant || (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin')) {
      res.status(403).json({ message: 'Not authorized to update this menu item' });
      return;
    }

    const allowedFields = [
      'name',
      'description',
      'category',
      'price',
      'discountPrice',
      'isVeg',
      'isAvailable',
      'preparationTimeMins',
      'imageUrl',
      'tags',
    ] as const;

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        item.set(field, req.body[field]);
      }
    });

    await item.save();
    res.json({ message: 'Menu item updated', item });
  } catch (error) {
    next(error);
  }
}

export async function deleteMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      res.status(404).json({ message: 'Menu item not found' });
      return;
    }

    const restaurant = await Restaurant.findById(item.restaurantId);
    if (!restaurant || (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin')) {
      res.status(403).json({ message: 'Not authorized to delete this menu item' });
      return;
    }

    await item.deleteOne();
    res.json({ message: 'Menu item deleted' });
  } catch (error) {
    next(error);
  }
}
