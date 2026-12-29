import { Router } from 'express';
import * as deliveryAuthController from '../controllers/deliveryAuthController';
import { authenticateDeliveryPartner } from '../middleware/auth';

const router = Router();

router.post('/register', deliveryAuthController.register);
router.post('/login', deliveryAuthController.login);
router.get('/me', authenticateDeliveryPartner, deliveryAuthController.getProfile);
router.patch('/status', authenticateDeliveryPartner, deliveryAuthController.updateAvailabilityAndLocation);

export default router;
