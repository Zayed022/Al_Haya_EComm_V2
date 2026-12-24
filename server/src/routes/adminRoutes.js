import { Router } from 'express';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { getAdminStorefront, updateAdminStorefront } from '../controllers/storefrontController.js';
import { summary } from '../controllers/adminController.js';
import { listContactMessages, updateContactMessageStatus } from '../controllers/contactController.js';
import { listAdminOrders, updateAdminOrderStatus, syncAdminOrderToShiprocket, syncAdminOrdersBatch, exportAdminOrdersCsv, assignAdminOrderAwb, scheduleAdminOrderPickup, generateAdminOrderManifest } from '../controllers/adminOrderController.js';
import { listAdminCartActivity, updateAdminCartActivity } from '../controllers/cartActivityController.js';
import { listAdminCoupons, createAdminCoupon, updateAdminCoupon, listAdminReferralPartners, createAdminReferralPartner, updateAdminReferralPartner, markReferralCommissionsPaid } from '../controllers/adminPromotionController.js';
import {
  archiveAdminCategory,
  archiveAdminProduct,
  createAdminCategory,
  createAdminProduct,
  createCloudinarySignature,
  listAdminCategories,
  listAdminProducts,
  updateAdminProduct,
  updateAdminCategory,
  restoreAdminCategory,
} from '../controllers/adminCatalogController.js';
const router = Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
router.use(requireAdmin);
router.get('/summary', asyncRoute(summary));
router.get('/storefront/config', asyncRoute(getAdminStorefront));
router.put('/storefront/config', asyncRoute(updateAdminStorefront));
router.get('/orders/export.csv', asyncRoute(exportAdminOrdersCsv));
router.get('/orders', asyncRoute(listAdminOrders));
router.patch('/orders/:id/status', asyncRoute(updateAdminOrderStatus));
router.post('/orders/:id/shiprocket', asyncRoute(syncAdminOrderToShiprocket));
router.post('/orders/:id/shiprocket/assign-awb', asyncRoute(assignAdminOrderAwb));
router.post('/orders/:id/shiprocket/schedule-pickup', asyncRoute(scheduleAdminOrderPickup));
router.post('/orders/:id/shiprocket/generate-manifest', asyncRoute(generateAdminOrderManifest));
router.post('/orders/shiprocket/sync-batch', asyncRoute(syncAdminOrdersBatch));
router.get('/promotions/coupons', asyncRoute(listAdminCoupons));
router.post('/promotions/coupons', asyncRoute(createAdminCoupon));
router.put('/promotions/coupons/:id', asyncRoute(updateAdminCoupon));
router.get('/promotions/referrals', asyncRoute(listAdminReferralPartners));
router.post('/promotions/referrals', asyncRoute(createAdminReferralPartner));
router.put('/promotions/referrals/:id', asyncRoute(updateAdminReferralPartner));
router.post('/promotions/referrals/:id/mark-paid', asyncRoute(markReferralCommissionsPaid));
router.get('/products', asyncRoute(listAdminProducts));
router.post('/products', asyncRoute(createAdminProduct));
router.put('/products/:id', asyncRoute(updateAdminProduct));
router.delete('/products/:id', asyncRoute(archiveAdminProduct));
router.get('/cart-activity', asyncRoute(listAdminCartActivity));
router.patch('/cart-activity/:id', asyncRoute(updateAdminCartActivity));
router.get('/contact-messages', asyncRoute(listContactMessages));
router.patch('/contact-messages/:id', asyncRoute(updateContactMessageStatus));
router.get('/categories', asyncRoute(listAdminCategories));
router.post('/categories', asyncRoute(createAdminCategory));
router.put('/categories/:id', asyncRoute(updateAdminCategory));
router.patch('/categories/:id/restore', asyncRoute(restoreAdminCategory));
router.delete('/categories/:id', asyncRoute(archiveAdminCategory));
router.post('/media/signature', asyncRoute(createCloudinarySignature));
export default router;
