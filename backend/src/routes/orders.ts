import { Router } from 'express';
import { listOrders, getOrder, createOrder, updateOrderStatus, deleteOrder } from '../controllers/orderController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/',               listOrders);
router.get('/:id',            getOrder);
router.post('/',              authorize('DINING_ROOM', 'MANAGEMENT'), createOrder);
router.patch('/:id/status',   authorize('KITCHEN', 'MANAGEMENT'), updateOrderStatus);
router.delete('/:id',         authorize('MANAGEMENT'), deleteOrder);

export default router;
