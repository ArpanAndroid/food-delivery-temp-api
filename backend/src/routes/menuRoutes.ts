import { Router } from 'express';
import * as menuController from '../controllers/menuController';
import { authenticateAny, authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

router.get('/restaurant/:restaurantId', authenticateAny, menuController.getMenuByRestaurant);
router.get('/:id', authenticateAny, menuController.getMenuItem);
router.post('/', authenticateUser, requireRole('restaurant_owner', 'admin'), menuController.createMenuItem);
router.patch('/:id', authenticateUser, requireRole('restaurant_owner', 'admin'), menuController.updateMenuItem);
router.delete('/:id', authenticateUser, requireRole('restaurant_owner', 'admin'), menuController.deleteMenuItem);

export default router;
