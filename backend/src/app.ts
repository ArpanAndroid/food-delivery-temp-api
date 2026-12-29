import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';

import authRoutes from './routes/authRoutes';
import restaurantRoutes from './routes/restaurantRoutes';
import menuRoutes from './routes/menuRoutes';
import deliveryAuthRoutes from './routes/deliveryAuthRoutes';
import orderRoutes from './routes/orderRoutes';
import adminRoutes from './routes/adminRoutes';
import imageRoutes from './routes/imageRoutes';
import { UPLOADS_DIR } from './middleware/upload';

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'food-delivery-backend-ts' });
});

// Mobile & general API routes
app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/delivery-auth', deliveryAuthRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/images', imageRoutes);

// Admin panel API routes
app.use('/api/admin', adminRoutes);

app.use((req: Request, res: Response) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err: Error & { statusCode?: number; code?: number }, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (err instanceof multer.MulterError) {
    res.status(400).json({ message: `Upload error: ${err.message}` });
    return;
  }
  if (err.name === 'ValidationError') {
    res.status(400).json({ message: err.message });
    return;
  }
  if (err.name === 'CastError') {
    res.status(400).json({ message: 'Invalid ID format' });
    return;
  }
  if (err.code === 11000) {
    res.status(409).json({ message: 'Duplicate value for unique field' });
    return;
  }
  res.status(err.statusCode || 500).json({ message: err.message || 'Internal server error' });
});

export default app;
