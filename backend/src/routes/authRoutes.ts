import { Router } from 'express';
import {
  handleRegister,
  handleLogin,
  handleRefresh,
  handleLogout,
} from '../controllers/authController';

const router = Router();

router.post('/register', handleRegister);
router.post('/login', handleLogin);
router.post('/refresh', handleRefresh);
router.post('/logout', handleLogout);

export default router;
export { router as authRoutes };
