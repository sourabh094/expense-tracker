import { Router } from 'express';
import {
  getMe,
  login,
  register,
  updateInitialBalance,
  updateProfile,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/initial-balance', protect, updateInitialBalance);

export default router;
