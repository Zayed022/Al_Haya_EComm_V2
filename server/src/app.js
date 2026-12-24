import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/authRoutes.js';
import catalogRoutes from './routes/catalogRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import promotionRoutes from './routes/promotionRoutes.js';
import shiprocketRoutes from './routes/shiprocketRoutes.js';
import storefrontRoutes from './routes/storefrontRoutes.js';
import cartActivityRoutes from './routes/cartActivityRoutes.js';
import { razorpayWebhook } from './controllers/paymentController.js';

const app = express();
app.disable('x-powered-by');
// Trust one proxy hop only in Vercel; local deployments should not trust arbitrary forwarded headers.
app.set('trust proxy', process.env.VERCEL === '1' ? 1 : false);
app.use(helmet());
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use((req, res, next) => cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    try {
      // Same-origin frontend/API deployments also work on Vercel preview URLs.
      if (new URL(origin).host === req.get('host')) return callback(null, true);
    } catch { /* Invalid origins are rejected below. */ }
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
})(req, res, next));
// Razorpay signature verification requires the original raw request body.
app.post('/api/payments/razorpay/webhook', express.raw({ type: 'application/json', limit: '1mb' }), (req, res, next) => Promise.resolve(razorpayWebhook(req, res)).catch(next));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth/bootstrap-admin', rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/orders', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/orders/track', rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many tracking attempts. Please try again in 15 minutes.' } }));
app.use('/api/payments', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/contact', rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/cart-activity', rateLimit({ windowMs: 15 * 60 * 1000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/promotions/quote', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/shipping', shiprocketRoutes);
app.use('/api/storefront', storefrontRoutes);
app.use('/api/cart-activity', cartActivityRoutes);
app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  const status = Number(error.status) >= 400 && Number(error.status) < 600 ? Number(error.status) : 500;
  res.status(status).json({ message: process.env.NODE_ENV === 'production' && status === 500 ? 'Unexpected server error.' : error.message || 'Unexpected server error.' });
});
export default app;
