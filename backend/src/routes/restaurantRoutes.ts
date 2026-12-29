import { Router } from 'express';
import * as restaurantController from '../controllers/restaurantController';
import { authenticateAny, authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', authenticateAny, restaurantController.listRestaurants);
router.get('/:id', authenticateAny, restaurantController.getRestaurantWithMenu);
router.post('/', authenticateUser, requireRole('restaurant_owner', 'admin'), restaurantController.createRestaurant);
router.patch('/:id', authenticateUser, requireRole('restaurant_owner', 'admin'), restaurantController.updateRestaurant);

export default router;
