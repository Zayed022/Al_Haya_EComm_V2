import { Router } from 'express';
import { quotePromotions } from '../controllers/promotionController.js';
const router = Router();
router.post('/quote', (req, res, next) => Promise.resolve(quotePromotions(req, res)).catch(next));
export default router;
