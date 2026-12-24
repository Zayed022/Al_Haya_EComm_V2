import { Router } from 'express';
import { createCodOrder, trackPublicOrder } from '../controllers/orderController.js';
const router = Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
router.post('/track', asyncRoute(trackPublicOrder));
router.post('/', asyncRoute(createCodOrder));
export default router;
