import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getTransactionById,
  getTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/categories', getCategories);
router.route('/').get(getTransactions).post(createTransaction);
router
  .route('/:id')
  .get(getTransactionById)
  .put(updateTransaction)
  .delete(deleteTransaction);

export default router;
