import { Router } from 'express';
import * as adminController from '../controllers/adminController';
import * as orderController from '../controllers/orderController';
import { authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticateUser, requireRole('admin'));

router.get('/stats', adminController.getDashboardStats);
router.get('/users', adminController.listUsers);
router.patch('/users/:id/toggle-active', adminController.toggleUserActive);
router.get('/delivery-partners', adminController.listDeliveryPartners);
router.get('/orders', adminController.listAllOrders);
router.patch('/orders/:id/status', adminController.adminUpdateOrderStatus);
router.patch('/orders/:id/assign-delivery', orderController.assignDeliveryPartner);

export default router;
