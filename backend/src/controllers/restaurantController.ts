import { NextFunction, Request, Response } from 'express';
import { Restaurant } from '../models/Restaurant';
import { MenuItem } from '../models/MenuItem';

export async function createRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { name, description, cuisine, address, phone, email, deliveryTimeEstimateMins, imageUrl } = req.body;
    if (!name || !address?.street || !address?.city || !phone) {
      res.status(400).json({ message: 'name, address (street, city), and phone are required' });
      return;
    }

    const restaurant = await Restaurant.create({
      name,
      description,
      cuisine,
      address,
      phone,
      email,
      deliveryTimeEstimateMins,
      imageUrl,
      ownerId: req.user._id,
    });

    res.status(201).json({ message: 'Restaurant created', restaurant });
  } catch (error) {
    next(error);
  }
}

export async function listRestaurants(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { search, cuisine, isOpen } = req.query;
    const filter: Record<string, unknown> = {};

    if (typeof search === 'string' && search.trim()) {
      filter.name = { $regex: search.trim(), $options: 'i' };
    }
    if (typeof cuisine === 'string' && cuisine.trim()) {
      filter.cuisine = { $in: [new RegExp(cuisine.trim(), 'i')] };
    }
    if (isOpen !== undefined) {
      filter.isOpen = isOpen === 'true';
    }

    const restaurants = await Restaurant.find(filter).sort({ rating: -1, createdAt: -1 });
    res.json({ count: restaurants.length, restaurants });
  } catch (error) {
    next(error);
  }
}

export async function getRestaurantWithMenu(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      res.status(404).json({ message: 'Restaurant not found' });
      return;
    }

    const menuItems = await MenuItem.find({ restaurantId: restaurant._id }).sort({ category: 1, name: 1 });
    res.json({ restaurant, menuItems });
  } catch (error) {
    next(error);
  }
}

export async function updateRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      res.status(404).json({ message: 'Restaurant not found' });
      return;
    }

    if (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({ message: 'Not authorized to update this restaurant' });
      return;
    }

    const allowedFields = [
      'name',
      'description',
      'cuisine',
      'address',
      'phone',
      'email',
      'deliveryTimeEstimateMins',
      'isOpen',
      'imageUrl',
    ] as const;

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        restaurant.set(field, req.body[field]);
      }
    });

    await restaurant.save();
    res.json({ message: 'Restaurant updated', restaurant });
  } catch (error) {
    next(error);
  }
}
