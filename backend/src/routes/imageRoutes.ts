import { Router } from 'express';
import { authenticateAny } from '../middleware/auth';
import { uploadSingleImage } from '../middleware/upload';
import * as imageController from '../controllers/imageController';

const router = Router();

router.use(authenticateAny);

router.post('/upload', uploadSingleImage, imageController.uploadImage);
router.get('/', imageController.listImages);
router.get('/:id', imageController.getImageById);
router.delete('/:id', imageController.deleteImage);

export default router;
