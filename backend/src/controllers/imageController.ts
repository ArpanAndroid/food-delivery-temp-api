import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import { Image, ImageCategory } from '../models/Image';
import { UPLOADS_DIR } from '../middleware/upload';

const VALID_CATEGORIES: ImageCategory[] = [
  'menu_item',
  'restaurant',
  'profile',
  'delivery_proof',
  'general',
];

export async function uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ message: 'Image file is required (multipart field name: "image")' });
      return;
    }

    const uploadedBy = req.user?._id || req.deliveryPartner?._id;
    const uploadedByType = req.user ? 'user' : 'delivery_partner';

    if (!uploadedBy) {
      res.status(401).json({ message: 'Authentication required to upload images' });
      return;
    }

    const rawCategory = String(req.body.category || 'general') as ImageCategory;
    const category: ImageCategory = VALID_CATEGORIES.includes(rawCategory) ? rawCategory : 'general';
    const relatedId = typeof req.body.relatedId === 'string' && req.body.relatedId.trim()
      ? req.body.relatedId.trim()
      : undefined;

    const relativeUrl = `/uploads/${req.file.filename}`;
    const fullUrl = `${req.protocol}://${req.get('host')}${relativeUrl}`;

    const image = await Image.create({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      url: relativeUrl,
      category,
      uploadedBy,
      uploadedByType,
      relatedId,
    });

    res.status(201).json({
      message: 'Image uploaded successfully',
      image: {
        ...image.toObject(),
        fullUrl,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listImages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { category, relatedId, page = '1', limit = '20' } = req.query;
    const filter: Record<string, unknown> = {};

    if (typeof category === 'string' && category.trim()) {
      filter.category = category.trim();
    }
    if (typeof relatedId === 'string' && relatedId.trim()) {
      filter.relatedId = relatedId.trim();
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [images, total] = await Promise.all([
      Image.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Image.countDocuments(filter),
    ]);

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const items = images.map((img) => ({
      ...img.toObject(),
      fullUrl: `${baseUrl}${img.url}`,
    }));

    res.json({
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      images: items,
    });
  } catch (error) {
    next(error);
  }
}

export async function getImageById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      res.status(404).json({ message: 'Image not found' });
      return;
    }

    const fullUrl = `${req.protocol}://${req.get('host')}${image.url}`;
    res.json({
      image: {
        ...image.toObject(),
        fullUrl,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteImage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      res.status(404).json({ message: 'Image not found' });
      return;
    }

    const requesterId = (req.user?._id || req.deliveryPartner?._id)?.toString();
    const isAdmin = req.user?.role === 'admin';
    if (!isAdmin && image.uploadedBy.toString() !== requesterId) {
      res.status(403).json({ message: 'Not authorized to delete this image' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, image.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await image.deleteOne();
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
}
