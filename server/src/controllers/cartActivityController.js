import mongoose from 'mongoose';
import { z } from 'zod';
import CartActivity from '../models/CartActivity.js';
import Product from '../models/Product.js';

const itemSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  variantId: z.string().min(1).max(64),
  quantity: z.number().int().min(1).max(20),
});
const bodySchema = z.object({
  visitorId: z.string().uuid(),
  stage: z.enum(['cart', 'checkout', 'cleared']),
  items: z.array(itemSchema).max(30),
  contactConsent: z.boolean().optional().default(false),
  customer: z.object({
    name: z.string().trim().max(100).optional().default(''),
    email: z.string().trim().email().max(254).optional().or(z.literal('')).default(''),
    phone: z.string().trim().max(15).optional().default(''),
  }).optional().default({}),
});

export async function upsertCartActivity(req, res) {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Could not save this cart activity.' });
  const data = parsed.data;
  if (data.stage === 'cleared') {
    await CartActivity.deleteOne({ visitorId: data.visitorId, convertedOrderNumber: '' });
    return res.status(202).json({ saved: true, cleared: true });
  }
  if (!data.items.length) return res.status(400).json({ message: 'Add at least one product to save cart activity.' });
  const validLines = data.items.filter((line) => mongoose.isValidObjectId(line.productId));
  const uniqueProductIds = [...new Set(validLines.map((line) => String(line.productId)))];
  const products = await Product.find({ _id: { $in: uniqueProductIds }, active: true })
    .select('name slug price mainImage variants colorGalleries')
    .lean();
  const productById = new Map(products.map((product) => [String(product._id), product]));
  const snapshots = [];
  let estimatedValue = 0;
  for (const line of validLines) {
    const product = productById.get(String(line.productId));
    if (!product) continue;
    const variant = product.variants?.find((item) => String(item._id) === String(line.variantId));
    if (!variant) continue;
    const gallery = product.colorGalleries?.find((item) => String(item.color).toLowerCase() === String(variant.color || '').toLowerCase());
    snapshots.push({
      productId: String(product._id), variantId: String(variant._id), slug: product.slug, name: product.name,
      sku: variant.sku || '', color: variant.color || '', bust: variant.bust || '', length: variant.length || '',
      quantity: line.quantity, image: gallery?.images?.[0]?.url || variant.image?.url || product.mainImage?.url || '',
    });
    estimatedValue += (Number(product.price) || 0) * line.quantity;
  }
  if (!snapshots.length) return res.status(200).json({ saved: false, reason: 'no_active_items' });
  let customer = { name: '', email: '', phone: '' };
  if (data.contactConsent) {
    const name = data.customer.name.trim();
    const email = data.customer.email.trim().toLowerCase();
    const phone = data.customer.phone.replace(/\D/g, '').slice(-10);
    if (name.length < 2 || !email || !/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: 'To request follow-up, complete your name, email and valid mobile number.' });
    customer = { name, email, phone };
  }
  const now = new Date();
  const itemCount = snapshots.reduce((sum, item) => sum + item.quantity, 0);
  await CartActivity.findOneAndUpdate(
    { visitorId: data.visitorId },
    {
      $set: {
        stage: data.stage, items: snapshots, itemCount, estimatedValue,
        customer, contactConsent: Boolean(data.contactConsent), lastActivityAt: now,
        expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      },
      $setOnInsert: { firstSeenAt: now, followUpStatus: 'new', convertedOrderNumber: '' },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return res.status(202).json({ saved: true });
}

export async function listAdminCartActivity(req, res) {
  const status = String(req.query.status || '').trim();
  const filter = {};
  if (req.query.demo === 'exclude') filter.demoData = { $ne: true };
  if (req.query.demo === 'only') filter.demoData = true;
  if (['new', 'contacted', 'converted', 'dismissed'].includes(status)) filter.followUpStatus = status;
  const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit || '100', 10) || 100));
  const activities = await CartActivity.find(filter).sort({ lastActivityAt: -1 }).limit(limit).lean();
  return res.json({ activities, count: activities.length });
}

export async function updateAdminCartActivity(req, res) {
  const status = String(req.body?.status || '');
  if (!['new', 'contacted', 'dismissed'].includes(status)) return res.status(400).json({ message: 'Choose a valid lead status.' });
  const activity = await CartActivity.findById(req.params.id);
  if (!activity) return res.status(404).json({ message: 'Cart activity not found or expired.' });
  if (activity.demoData) return res.status(409).json({ message: 'Demo sample activity cannot be used for real customer follow-up.' });
  activity.followUpStatus = status;
  await activity.save();
  return res.json({ activity });
}
