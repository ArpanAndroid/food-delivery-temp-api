import { NextFunction, Request, Response } from 'express';
import { DeliveryPartner } from '../models/DeliveryPartner';
import { signToken } from '../utils/jwt';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password, phone, vehicleType, vehicleNumber } = req.body;
    if (!name || !email || !password || !phone || !vehicleNumber) {
      res.status(400).json({
        message: 'name, email, password, phone, and vehicleNumber are required',
      });
      return;
    }

    const existing = await DeliveryPartner.findOne({ email: String(email).toLowerCase() });
    if (existing) {
      res.status(409).json({ message: 'Delivery partner email already registered' });
      return;
    }

    const partner = await DeliveryPartner.create({
      name,
      email,
      password,
      phone,
      vehicleType,
      vehicleNumber,
    });

    const token = signToken({
      id: partner._id.toString(),
      accountType: 'delivery_partner',
    });

    res.status(201).json({
      message: 'Delivery partner registered successfully',
      token,
      partner: {
        id: partner._id,
        name: partner.name,
        email: partner.email,
        phone: partner.phone,
        vehicleType: partner.vehicleType,
        vehicleNumber: partner.vehicleNumber,
        isAvailable: partner.isAvailable,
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

    const partner = await DeliveryPartner.findOne({ email: String(email).toLowerCase() }).select('+password');
    if (!partner || !(await partner.comparePassword(password))) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    const token = signToken({
      id: partner._id.toString(),
      accountType: 'delivery_partner',
    });

    res.json({
      message: 'Delivery partner login successful',
      token,
      partner: {
        id: partner._id,
        name: partner.name,
        email: partner.email,
        phone: partner.phone,
        vehicleType: partner.vehicleType,
        vehicleNumber: partner.vehicleNumber,
        isAvailable: partner.isAvailable,
        activeOrderId: partner.activeOrderId,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProfile(req: Request, res: Response): Promise<void> {
  res.json({ partner: req.deliveryPartner });
}

export async function updateAvailabilityAndLocation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.deliveryPartner) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { isAvailable, lat, lng } = req.body;

    if (isAvailable !== undefined) {
      req.deliveryPartner.isAvailable = Boolean(isAvailable);
    }

    if (lat !== undefined && lng !== undefined) {
      req.deliveryPartner.currentLocation = {
        lat: Number(lat),
        lng: Number(lng),
        updatedAt: new Date(),
      };
    }

    await req.deliveryPartner.save();
    res.json({
      message: 'Delivery partner status updated',
      partner: req.deliveryPartner,
    });
  } catch (error) {
    next(error);
  }
}
