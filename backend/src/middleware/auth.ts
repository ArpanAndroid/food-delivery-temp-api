import { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../utils/jwt';
import { User, UserRole } from '../models/User';
import { DeliveryPartner } from '../models/DeliveryPartner';

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

export async function authenticateUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ message: 'Authentication token missing' });
      return;
    }

    const decoded = verifyToken(token);
    if (decoded.accountType !== 'user') {
      res.status(403).json({ message: 'User account token required' });
      return;
    }

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      res.status(401).json({ message: 'User not found or inactive' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export async function authenticateDeliveryPartner(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ message: 'Authentication token missing' });
      return;
    }

    const decoded = verifyToken(token);
    if (decoded.accountType !== 'delivery_partner') {
      res.status(403).json({ message: 'Delivery partner token required' });
      return;
    }

    const partner = await DeliveryPartner.findById(decoded.id);
    if (!partner) {
      res.status(401).json({ message: 'Delivery partner not found' });
      return;
    }

    req.deliveryPartner = partner;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export async function authenticateAny(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ message: 'Authentication token missing' });
      return;
    }

    const decoded = verifyToken(token);
    if (decoded.accountType === 'user') {
      const user = await User.findById(decoded.id);
      if (!user || !user.isActive) {
        res.status(401).json({ message: 'User not found or inactive' });
        return;
      }
      req.user = user;
      next();
      return;
    }

    if (decoded.accountType === 'delivery_partner') {
      const partner = await DeliveryPartner.findById(decoded.id);
      if (!partner) {
        res.status(401).json({ message: 'Delivery partner not found' });
        return;
      }
      req.deliveryPartner = partner;
      next();
      return;
    }

    res.status(401).json({ message: 'Invalid token account type' });
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Insufficient permissions' });
      return;
    }
    next();
  };
}
