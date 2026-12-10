import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware';
import {
  handleGetCurrentUser,
  handleUpdateCurrentUser,
  handleChangePassword,
  handleDeleteCurrentUser,
} from '../controllers/userController';

const router = Router();

router.use(authMiddleware);

router.get('/me', handleGetCurrentUser);
router.patch('/me', handleUpdateCurrentUser);
router.put('/me/password', handleChangePassword);
router.delete('/me', handleDeleteCurrentUser);

export default router;
export { router as userRoutes };
