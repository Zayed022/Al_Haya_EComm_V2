import StorefrontConfig from '../models/StorefrontConfig.js';
import Product from '../models/Product.js';

export const DEFAULT_CHECKOUT_CHARGES = [
  { key: 'shipping', label: 'Shipping', calculationType: 'fixed', value: 99, calculationBase: 'afterDiscount', freeAbove: 2499, active: true, sortOrder: 10 },
];

export async function getStorefrontConfig() {
  let config = await StorefrontConfig.findOne({ key: 'primary' }).lean();
  if (config) return config;
  try {
    config = await StorefrontConfig.findOneAndUpdate(
      { key: 'primary' },
      { $setOnInsert: {
        key: 'primary',
        home: {
          heroBanner: { active: false, title: 'Quietly bold. Beautifully you.', subtitle: 'Considered silhouettes and thoughtful details, made for your everyday.', imageUrl: '', ctaText: 'Discover the collection', ctaUrl: '/shop' },
          promoCards: [],
        },
        loadingScreen: { active: false, imageUrl: '', title: 'NOOR', message: 'A little more you.' },
        checkoutCharges: DEFAULT_CHECKOUT_CHARGES,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
  } catch (error) {
    if (error.code !== 11000) throw error;
    config = await StorefrontConfig.findOne({ key: 'primary' }).lean();
  }
  return config;
}

export function calculateCharges(config, subtotal, discount) {
  const rows = (Array.isArray(config?.checkoutCharges) ? config.checkoutCharges : DEFAULT_CHECKOUT_CHARGES)
    .filter((charge) => charge.active !== false)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  const discountedSubtotal = Math.max(0, Number(subtotal) - Number(discount));
  return rows.map((charge) => {
    const base = charge.calculationBase === 'subtotal' ? Number(subtotal) : discountedSubtotal;
    const freeAbove = charge.freeAbove == null ? null : Number(charge.freeAbove);
    let amount = freeAbove != null && Number(subtotal) >= freeAbove
      ? 0
      : charge.calculationType === 'percentage'
        ? base * Number(charge.value || 0) / 100
        : Number(charge.value || 0);
    amount = Math.round((Math.max(0, amount) + Number.EPSILON) * 100) / 100;
    return { key: charge.key, label: charge.label, amount };
  });
}

export function publicStorefrontConfig(config) {
  return {
    home: config?.home || { heroBanner: { active: false }, promoCards: [] },
    loadingScreen: config?.loadingScreen || { active: false },
    checkoutCharges: (Array.isArray(config?.checkoutCharges) ? config.checkoutCharges : DEFAULT_CHECKOUT_CHARGES)
      .filter((charge) => charge.active !== false)
      .map((charge) => ({ key: charge.key, label: charge.label, calculationType: charge.calculationType, value: charge.value, calculationBase: charge.calculationBase, freeAbove: charge.freeAbove, active: charge.active, sortOrder: charge.sortOrder })),
  };
}

export async function getTrendingProducts() {
  const products = await Product.find({ active: true, trending: true })
    .populate('category', 'name slug imageUrl')
    .sort({ trendingOrder: 1, unitsSold: -1, updatedAt: -1 })
    .limit(20)
    .lean();
  return products;
}
