import { z } from 'zod';
import StorefrontConfig from '../models/StorefrontConfig.js';
import { getStorefrontConfig, publicStorefrontConfig, getTrendingProducts } from '../services/storefrontService.js';
import { presentProduct } from '../utils/presentProduct.js';

const imageUrl = z.string().trim().max(2000).refine((value) => value === '' || value.startsWith('/demo-assets/') || /^https?:\/\//i.test(value), 'Use an HTTPS image URL or a local demo asset path.').default('');
const internalPath = z.preprocess((value) => value == null || value === '' ? '/shop' : value, z.string().trim().max(300).refine((value) => value.startsWith('/') && !value.startsWith('//'), 'Use a same-site path beginning with a single /.'));
const heroSchema = z.object({
  active: z.boolean().default(false), title: z.string().trim().max(140).default(''),
  subtitle: z.string().trim().max(400).default(''), imageUrl,
  ctaText: z.string().trim().max(40).default('Shop now'), ctaUrl: internalPath,
});
const promoCardSchema = z.object({
  id: z.string().trim().max(50).default(''), active: z.boolean().default(true),
  title: z.string().trim().max(100).default(''), description: z.string().trim().max(240).default(''),
  imageUrl, ctaText: z.string().trim().max(40).default('Explore'), ctaUrl: internalPath,
});
const chargeSchema = z.object({
  key: z.string().trim().regex(/^[a-z0-9_-]{2,40}$/i), label: z.string().trim().min(2).max(80),
  calculationType: z.enum(['fixed', 'percentage']), value: z.coerce.number().min(0).max(1000000),
  calculationBase: z.enum(['subtotal', 'afterDiscount']).default('afterDiscount'),
  freeAbove: z.preprocess((v) => v === '' || v === null || v === undefined ? null : Number(v), z.number().min(0).nullable()).default(null),
  active: z.boolean().default(true), sortOrder: z.coerce.number().int().min(0).max(10000).default(100),
}).superRefine((v, ctx) => { if (v.calculationType === 'percentage' && v.value > 100) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Percentage charges cannot exceed 100%.' }); });
const storefrontSchema = z.object({
  home: z.object({ demoMode: z.boolean().default(false), heroBanner: heroSchema, promoCards: z.array(promoCardSchema).max(3) }),
  loadingScreen: z.object({ active: z.boolean().default(false), imageUrl, title: z.string().trim().max(80).default('NOOR'), message: z.string().trim().max(180).default('A little more you.') }),
  checkoutCharges: z.array(chargeSchema).max(20),
}).superRefine((value, ctx) => {
  const keys = value.checkoutCharges.map((charge) => charge.key.toLowerCase());
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: 'custom', path: ['checkoutCharges'], message: 'Each checkout charge must have a unique key.' });
  const cardIds = value.home.promoCards.map((card) => card.id).filter(Boolean);
  if (new Set(cardIds).size !== cardIds.length) ctx.addIssue({ code: 'custom', path: ['home', 'promoCards'], message: 'Supporting cards must have unique IDs.' });
  if (value.home.heroBanner.active && (!value.home.heroBanner.title || !value.home.heroBanner.imageUrl)) {
    ctx.addIssue({ code: 'custom', path: ['home', 'heroBanner'], message: 'A published hero banner needs a headline and an image.' });
  }
  value.home.promoCards.forEach((card, index) => {
    if (card.active && (card.title.length < 2 || !card.imageUrl)) {
      ctx.addIssue({ code: 'custom', path: ['home', 'promoCards', index], message: `Supporting card ${index + 1} needs a title and image before it can be published.` });
    }
  });
});

export async function getPublicStorefront(_req, res) {
  const config = await getStorefrontConfig();
  const [trending] = await Promise.all([getTrendingProducts()]);
  return res.json({ ...publicStorefrontConfig(config), trendingProducts: trending.map(presentProduct) });
}

export async function getAdminStorefront(_req, res) {
  // Admin needs inactive charge rows too so they can be re-enabled or edited.
  const config = await getStorefrontConfig();
  return res.json({ config: { home: config?.home || { heroBanner: { active: false }, promoCards: [] }, loadingScreen: config?.loadingScreen || { active: false }, checkoutCharges: Array.isArray(config?.checkoutCharges) ? config.checkoutCharges : [] } });
}

export async function updateAdminStorefront(req, res) {
  const parsed = storefrontSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Review the storefront settings.' });
  const config = await StorefrontConfig.findOneAndUpdate(
    { key: 'primary' },
    { $set: { home: parsed.data.home, loadingScreen: parsed.data.loadingScreen, checkoutCharges: parsed.data.checkoutCharges } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return res.json({ message: 'Storefront and checkout settings saved.', config: { home: config.home, loadingScreen: config.loadingScreen, checkoutCharges: config.checkoutCharges } });
}
