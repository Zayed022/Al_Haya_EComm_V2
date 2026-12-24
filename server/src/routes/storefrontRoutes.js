import { Router } from 'express';
import { getPublicStorefront } from '../controllers/storefrontController.js';
const router = Router();
router.get('/config', (req, res, next) => Promise.resolve(getPublicStorefront(req, res)).catch(next));
export default router;
