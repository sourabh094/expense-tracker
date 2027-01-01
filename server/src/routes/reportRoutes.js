import { Router } from 'express';
import {
  getDailyReport,
  getMonthlyReport,
  getWeeklyReport,
} from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/daily', getDailyReport);
router.get('/weekly', getWeeklyReport);
router.get('/monthly', getMonthlyReport);

export default router;
