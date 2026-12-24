import { Router } from 'express';
import { shiprocketWebhook } from '../controllers/shiprocketController.js';
const router = Router();
router.post('/webhook', (req, res, next) => Promise.resolve(shiprocketWebhook(req, res)).catch(next));
export default router;
