import { NextFunction, Request, Response } from 'express';
import { User } from '../models/User';
import { signToken } from '../utils/jwt';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password, phone, role, addresses } = req.body;
    if (!name || !email || !password || !phone) {
      res.status(400).json({ message: 'name, email, password, and phone are required' });
      return;
    }

    const existing = await User.findOne({ email: String(email).toLowerCase() });
    if (existing) {
      res.status(409).json({ message: 'Email is already registered' });
      return;
    }

    const allowedRole = ['customer', 'restaurant_owner'].includes(role) ? role : 'customer';
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: allowedRole,
      addresses: Array.isArray(addresses) ? addresses : [],
    });

    const token = signToken({
      id: user._id.toString(),
      accountType: 'user',
      role: user.role,
    });

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: 'email and password are required' });
      return;
    }

    const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ message: 'Account is deactivated' });
      return;
    }

    const token = signToken({
      id: user._id.toString(),
      accountType: 'user',
      role: user.role,
    });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProfile(req: Request, res: Response): Promise<void> {
  res.json({ user: req.user });
}

export async function addAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { label, street, city, state, postalCode, coordinates, isDefault } = req.body;
    if (!street || !city) {
      res.status(400).json({ message: 'street and city are required' });
      return;
    }

    if (isDefault) {
      req.user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    req.user.addresses.push({ label, street, city, state, postalCode, coordinates, isDefault });
    await req.user.save();

    res.status(201).json({
      message: 'Address added',
      addresses: req.user.addresses,
    });
  } catch (error) {
    next(error);
  }
}
