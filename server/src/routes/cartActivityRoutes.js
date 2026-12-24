import { Router } from 'express';
import { upsertCartActivity } from '../controllers/cartActivityController.js';
const router = Router();
router.post('/', (req, res, next) => Promise.resolve(upsertCartActivity(req, res)).catch(next));
export default router;
