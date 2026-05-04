import { Router } from 'express';
import { listUsers, createUser, updateUser, deleteUser } from '../controllers/userController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorize('MANAGEMENT'));

router.get('/',       listUsers);
router.post('/',      createUser);
router.patch('/:id',  updateUser);
router.delete('/:id', deleteUser);

export default router;
