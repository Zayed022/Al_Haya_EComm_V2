import crypto from 'node:crypto';
import { processShiprocketWebhook } from '../services/shiprocketService.js';

export async function shiprocketWebhook(req, res) {
  const expected = String(process.env.SHIPROCKET_WEBHOOK_TOKEN || '');
  const supplied = String(req.get('x-api-key') || '');
  if (!expected) return res.status(503).json({ message: 'Shiprocket webhook authentication is not configured.' });
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  if (!supplied || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ message: 'Invalid webhook token.' });
  await processShiprocketWebhook(req.body || {});
  return res.json({ received: true });
}
