import { Router } from 'express';
import * as orderController from '../controllers/orderController';
import { authenticateDeliveryPartner, authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

// Customer mobile app endpoints
router.post('/', authenticateUser, orderController.placeOrder);
router.get('/history', authenticateUser, orderController.getUserOrderHistory);
router.get('/track/:id', authenticateUser, orderController.trackOrder);

// Restaurant / Admin endpoints
router.patch('/:id/assign-delivery', authenticateUser, requireRole('restaurant_owner', 'admin'), orderController.assignDeliveryPartner);
router.patch('/:id/restaurant-status', authenticateUser, requireRole('restaurant_owner', 'admin'), orderController.updateOrderStatusByRestaurant);

// Delivery partner mobile app endpoints
router.get('/delivery/my-orders', authenticateDeliveryPartner, orderController.getDeliveryPartnerOrders);
router.patch('/:id/delivery-status', authenticateDeliveryPartner, orderController.updateDeliveryStatus);

export default router;
