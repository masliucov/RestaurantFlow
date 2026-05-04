import { Router } from 'express';
import { listProducts, createProduct, updateProduct, deleteProduct } from '../controllers/productController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/',       listProducts);
router.post('/',      authorize('MANAGEMENT'), createProduct);
router.patch('/:id',  authorize('MANAGEMENT'), updateProduct);
router.delete('/:id', authorize('MANAGEMENT'), deleteProduct);

export default router;
