import 'dotenv/config';
import mongoose from 'mongoose';
import StorefrontConfig from '../models/StorefrontConfig.js';
import Coupon from '../models/Coupon.js';
import ReferralPartner from '../models/ReferralPartner.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import CouponRedemption from '../models/CouponRedemption.js';
import CartActivity from '../models/CartActivity.js';
import { connectDatabase } from '../config/db.js';
import { seedCatalog } from './seedCatalog.js';

const demoImage = (name) => `/demo-assets/${name}.webp`;

function hasExistingManagedHomepage(config) {
  return Boolean(
    config?.home?.heroBanner?.active ||
    (Array.isArray(config?.home?.promoCards) && config.home.promoCards.some((card) => card.active && card.imageUrl)),
  );
}

async function seedStorefrontConfig() {
  const existing = await StorefrontConfig.findOne({ key: 'primary' }).lean();
  const demoHome = {
    demoMode: true,
    heroBanner: {
      active: true,
      title: 'A softer kind of statement.',
      subtitle: 'Considered abayas, thoughtful details and handcrafted crochet for the moments that make up your day.',
      imageUrl: demoImage('hero-trio'),
      ctaText: 'Discover the collection',
      ctaUrl: '/shop',
    },
    promoCards: [
      {
        id: 'demo-festive-edit', active: true, title: 'The Festive Edit',
        description: 'A little celebration for your wardrobe. Use DIWALI20 for a sample 20% saving.',
        imageUrl: demoImage('promo-diwali'), ctaText: 'Explore the edit', ctaUrl: '/shop?category=abaya',
      },
      {
        id: 'demo-new-arrivals', active: true, title: 'New Arrivals',
        description: 'Fresh silhouettes, softer palettes and thoughtful finishing touches.',
        imageUrl: demoImage('promo-new-arrivals'), ctaText: 'Shop new pieces', ctaUrl: '/shop',
      },
      {
        id: 'demo-crochet-stories', active: true, title: 'Crochet Stories',
        description: 'Hand-finished texture made to bring a little character to every look.',
        imageUrl: demoImage('promo-crochet'), ctaText: 'Discover crochet', ctaUrl: '/shop?category=crochet',
      },
    ],
  };
  const demoLoader = {
    active: true,
    imageUrl: demoImage('hero-abaya'),
    title: 'NOOR',
    message: 'A softer kind of statement.',
  };
  const demoCharges = [
    { key: 'shipping', label: 'Shipping', calculationType: 'fixed', value: 99, calculationBase: 'afterDiscount', freeAbove: 2499, active: true, sortOrder: 10 },
    { key: 'packaging', label: 'Premium packaging (demo)', calculationType: 'fixed', value: 25, calculationBase: 'afterDiscount', freeAbove: null, active: true, sortOrder: 20 },
    { key: 'gst_demo', label: 'Illustrative GST (demo)', calculationType: 'percentage', value: 5, calculationBase: 'afterDiscount', freeAbove: null, active: true, sortOrder: 30 },
  ];

  const existingHome = existing?.home || {};
  const preserveExisting = process.env.DEMO_SEED_OVERWRITE !== 'true';
  const existingCards = Array.isArray(existingHome.promoCards) ? existingHome.promoCards.slice(0, 3) : [];
  const mergedCards = [...existingCards];
  for (const sampleCard of demoHome.promoCards) {
    if (mergedCards.length >= 3) break;
    if (!mergedCards.some((card) => card.id === sampleCard.id)) mergedCards.push(sampleCard);
  }
  const home = preserveExisting
    ? {
        ...demoHome,
        ...existingHome,
        demoMode: true,
        heroBanner: existingHome.heroBanner?.active ? existingHome.heroBanner : demoHome.heroBanner,
        promoCards: mergedCards.length ? mergedCards : demoHome.promoCards,
      }
    : demoHome;
  const loadingScreen = preserveExisting && existing?.loadingScreen?.active ? existing.loadingScreen : demoLoader;
  const existingCharges = Array.isArray(existing?.checkoutCharges) ? existing.checkoutCharges : [];
  const onlyDefaultShipping = existingCharges.length === 1 && existingCharges[0]?.key === 'shipping';
  const checkoutCharges = !preserveExisting || existingCharges.length === 0
    ? demoCharges
    : onlyDefaultShipping
      ? [...existingCharges, ...demoCharges.filter((charge) => !existingCharges.some((current) => current.key === charge.key))]
      : existingCharges;

  await StorefrontConfig.findOneAndUpdate(
    { key: 'primary' },
    { $set: { key: 'primary', home, loadingScreen, checkoutCharges } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  console.log(`Storefront demo seeded: hero ${home.heroBanner?.active ? 'active' : 'inactive'}, ${home.promoCards?.filter((card) => card.active !== false).length || 0} active promo cards, loader ${loadingScreen.active ? 'active' : 'inactive'}, ${checkoutCharges.length} checkout charges.`);
}

async function seedPromotions() {
  const coupon = await Coupon.findOne({ code: 'DIWALI20' }).lean();
  if (!coupon || coupon.demoData || process.env.DEMO_SEED_OVERWRITE === 'true') {
    await Coupon.findOneAndUpdate(
      { code: 'DIWALI20' },
      { $set: {
        code: 'DIWALI20', description: 'DEMO SAMPLE — 20% off selected demo baskets.',
        discountType: 'percentage', discountValue: 20, maxDiscount: 600,
        minOrderValue: 1999, usageLimit: 200, perCustomerLimit: 1,
        startsAt: null, endsAt: null, active: true, demoData: true,
      } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    console.log('Seeded demo coupon DIWALI20.');
  } else {
    console.log('Preserved existing non-demo coupon DIWALI20.');
  }

  const partner = await ReferralPartner.findOne({ code: 'AYESHA10' }).lean();
  if (!partner || partner.demoData || process.env.DEMO_SEED_OVERWRITE === 'true') {
    await ReferralPartner.findOneAndUpdate(
      { code: 'AYESHA10' },
      { $set: {
        code: 'AYESHA10', name: 'Ayesha Khan · Demo Creator', email: '',
        commissionType: 'percentage', commissionValue: 8,
        customerDiscountType: 'percentage', customerDiscountValue: 10,
        customerMaxDiscount: 500, customerMinOrderValue: 1499,
        active: true,
        notes: 'DEMO SAMPLE ONLY — replace with the contracted creator name, approved customer offer and agreed commission before live campaigns.',
        demoData: true,
      } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    console.log('Seeded demo creator referral AYESHA10 (10% customer saving / 8% creator commission).');
  } else {
    console.log('Preserved existing non-demo referral AYESHA10.');
  }
}



function buildDemoOrderItem(product, colour, size = 'M', quantity = 1) {
  if (!product) throw new Error('A required demo product is missing. Run the demo catalogue seed first.');
  const sizeMeasurements = { S: ['38', '54'], M: ['40', '54'], L: ['42', '56'], XL: ['44', '56'], XXL: ['46', '58'] };
  const [bust, length] = sizeMeasurements[String(size).toUpperCase()] || ['', ''];
  const variant = product.variants.find((row) => row.color === colour && row.bust === bust && row.length === length)
    || product.variants.find((row) => row.color === colour && row.size === size)
    || product.variants.find((row) => row.color === colour)
    || product.variants[0];
  if (!variant) throw new Error(`Demo product ${product.slug} has no sample variant.`);
  return {
    product: product._id,
    variantId: String(variant._id),
    sku: variant.sku,
    slug: product.slug,
    name: product.name,
    image: variant.images?.[0]?.url || variant.image?.url || product.mainImage?.url || '',
    size: variant.size,
    bust: variant.bust || '',
    length: variant.length || '',
    color: variant.color,
    unitPrice: product.price,
    quantity,
  };
}

async function seedDemoOrders() {
  const [layla, saira, zara, coupon, partner] = await Promise.all([
    Product.findOne({ slug: 'the-layla-abaya', demoData: true }).lean(),
    Product.findOne({ slug: 'the-saira-abaya', demoData: true }).lean(),
    Product.findOne({ slug: 'zara-occasion-abaya', demoData: true }).lean(),
    Coupon.findOne({ code: 'DIWALI20', demoData: true }).lean(),
    ReferralPartner.findOne({ code: 'AYESHA10', demoData: true }).lean(),
  ]);
  if (!layla || !saira || !zara || !coupon || !partner) {
    throw new Error('Demo orders require the seeded demo catalogue, DIWALI20 coupon and AYESHA10 creator.');
  }

  const referralSnapshot = (discount, commission, status) => ({
    customerDiscountAmount: discount,
    partnerId: partner._id,
    code: partner.code,
    commissionType: partner.commissionType,
    commissionValue: partner.commissionValue,
    commissionAmount: commission,
    commissionStatus: status,
    commissionPaidAt: null,
    commissionPayoutReference: '',
  });
  const noReferral = { customerDiscountAmount: 0, partnerId: null, code: '', commissionAmount: 0, commissionStatus: 'void' };
  const commonCustomer = (name, email, phone) => ({
    name, email, phone,
    address: '12 Sample Lane, Demo Residence',
    landmark: 'Near Sample Garden',
    city: 'Bhiwandi', state: 'Maharashtra', postalCode: '421302',
  });
  const sampleOrders = [
    {
      orderNumber: 'NOOR-DEMO-2026-001',
      customer: commonCustomer('Ayesha Demo', 'ayesha.demo@example.invalid', '9000000001'),
      items: [buildDemoOrderItem(saira, 'Black', 'M')],
      subtotal: 3490, shipping: 0,
      charges: [
        { key: 'shipping', label: 'Shipping', amount: 0 },
        { key: 'packaging', label: 'Premium packaging (demo)', amount: 25 },
        { key: 'gst_demo', label: 'Illustrative GST (demo)', amount: 157.05 },
      ],
      discount: 349, total: 3323.05,
      paymentMethod: 'COD', paymentStatus: 'paid', status: 'delivered',
      coupon: { couponId: null, code: '', discountAmount: 0 },
      referral: referralSnapshot(349, 251.28, 'earned'),
      shiprocket: { status: 'not_configured', lastStatus: 'DEMO SAMPLE — no shipment created' },
      salesCountedAt: new Date(),
    },
    {
      orderNumber: 'NOOR-DEMO-2026-002',
      customer: commonCustomer('Mariam Demo', 'mariam.demo@example.invalid', '9000000002'),
      items: [buildDemoOrderItem(layla, 'Onyx', 'S')],
      subtotal: 2890, shipping: 0,
      charges: [
        { key: 'shipping', label: 'Shipping', amount: 0 },
        { key: 'packaging', label: 'Premium packaging (demo)', amount: 25 },
        { key: 'gst_demo', label: 'Illustrative GST (demo)', amount: 130.05 },
      ],
      discount: 289, total: 2756.05,
      paymentMethod: 'COD', paymentStatus: 'pending', status: 'confirmed',
      coupon: { couponId: null, code: '', discountAmount: 0 },
      referral: referralSnapshot(289, 208.08, 'pending'),
      shiprocket: { status: 'not_configured', lastStatus: 'DEMO SAMPLE — no shipment created' },
    },
    {
      orderNumber: 'NOOR-DEMO-2026-003',
      customer: commonCustomer('Sara Demo', 'sara.demo@example.invalid', '9000000003'),
      items: [buildDemoOrderItem(zara, 'Midnight', 'L')],
      subtotal: 4290, shipping: 0,
      charges: [
        { key: 'shipping', label: 'Shipping', amount: 0 },
        { key: 'packaging', label: 'Premium packaging (demo)', amount: 25 },
        { key: 'gst_demo', label: 'Illustrative GST (demo)', amount: 214.50 },
      ],
      discount: 0, total: 4529.50,
      paymentMethod: 'COD', paymentStatus: 'pending', status: 'processing',
      coupon: { couponId: null, code: '', discountAmount: 0 },
      referral: noReferral,
      shiprocket: { status: 'not_configured', lastStatus: 'DEMO SAMPLE — no shipment created' },
    },
    {
      orderNumber: 'NOOR-DEMO-2026-004',
      customer: commonCustomer('Noor Demo', 'noor.demo@example.invalid', '9000000004'),
      items: [buildDemoOrderItem(layla, 'Mocha', 'L')],
      subtotal: 2890, shipping: 0,
      charges: [
        { key: 'shipping', label: 'Shipping', amount: 0 },
        { key: 'packaging', label: 'Premium packaging (demo)', amount: 25 },
        { key: 'gst_demo', label: 'Illustrative GST (demo)', amount: 115.60 },
      ],
      discount: 578, total: 2452.60,
      paymentMethod: 'COD', paymentStatus: 'pending', status: 'confirmed',
      coupon: { couponId: coupon._id, code: coupon.code, discountAmount: 578 },
      referral: noReferral,
      shiprocket: { status: 'not_configured', lastStatus: 'DEMO SAMPLE — no shipment created' },
    },
  ];

  for (const order of sampleOrders) {
    const existing = await Order.findOne({ orderNumber: order.orderNumber }).select('demoData').lean();
    if (existing && existing.demoData !== true) {
      console.warn(`Preserved non-demo order with reserved sample number ${order.orderNumber}.`);
      continue;
    }
    await Order.findOneAndUpdate(
      { orderNumber: order.orderNumber },
      { $setOnInsert: { ...order, demoData: true } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  // Create the coupon's sample redemption idempotently and keep its display counter in sync.
  const sampleCouponOrder = await Order.findOne({ orderNumber: 'NOOR-DEMO-2026-004', demoData: true }).select('_id').lean();
  if (sampleCouponOrder) {
    await CouponRedemption.findOneAndUpdate(
      { orderNumber: 'NOOR-DEMO-2026-004' },
      { $setOnInsert: {
        coupon: coupon._id,
        orderNumber: 'NOOR-DEMO-2026-004',
        customerKey: 'email:noor.demo@example.invalid',
        status: 'redeemed',
        discountAmount: 578,
      } },
      { upsert: true, setDefaultsOnInsert: true },
    );
    await Coupon.updateOne({ _id: coupon._id }, { $max: { usedCount: 1 } });
  }
  console.log(`Seeded ${sampleOrders.length} idempotent DEMO SAMPLE order records. They are excluded from revenue KPIs and external Shiprocket sync.`);
}


async function seedDemoCartActivity() {
  const products = await Product.find({ slug: { $in: ['the-layla-abaya', 'the-saira-abaya', 'zara-occasion-abaya'] }, demoData: true }).lean();
  const records = [];
  for (const product of products) {
    const variant = (product.variants || []).find((row) => row.stock > 0) || product.variants?.[0];
    if (!variant) continue;
    const gallery = (product.colorGalleries || []).find((row) => String(row.color).toLowerCase() === String(variant.color).toLowerCase());
    records.push({
      visitorId: product.slug === 'the-layla-abaya' ? '00000000-0000-4000-8000-000000000101' : product.slug === 'the-saira-abaya' ? '00000000-0000-4000-8000-000000000102' : '00000000-0000-4000-8000-000000000103',
      stage: product.slug === 'the-saira-abaya' ? 'checkout' : 'cart',
      items: [{ productId: String(product._id), variantId: String(variant._id), slug: product.slug, name: product.name, sku: variant.sku || '', color: variant.color || '', bust: variant.bust || '', length: variant.length || '', quantity: 1, image: gallery?.images?.[0]?.url || product.mainImage?.url || '' }],
      itemCount: 1,
      estimatedValue: Number(product.price) || 0,
      customer: product.slug === 'the-saira-abaya' ? { name: 'Sample lead · Ayesha', email: 'ayesha.demo@example.invalid', phone: '9000000005' } : { name: '', email: '', phone: '' },
      contactConsent: product.slug === 'the-saira-abaya',
      followUpStatus: 'new',
      convertedOrderNumber: '',
      firstSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      lastActivityAt: new Date(Date.now() - (product.slug === 'the-layla-abaya' ? 20 : 45) * 60 * 1000),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      demoData: true,
    });
  }
  for (const record of records) {
    await CartActivity.findOneAndUpdate(
      { visitorId: record.visitorId },
      { $set: record },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  console.log(`Seeded ${records.length} DEMO SAMPLE cart/checkout activity records; one contains fictional contact details with explicit consent.`);
}

async function main() {
  if (process.env.DEMO_SEED_ENABLED !== 'true' || process.env.DEMO_SEED_CONFIRM !== 'SEED_SAMPLE_CONTENT') {
    throw new Error('Demo seed stopped for safety. Set DEMO_SEED_ENABLED=true and DEMO_SEED_CONFIRM=SEED_SAMPLE_CONTENT in server/.env. Run this only against a demo/staging database.');
  }
  await connectDatabase();
  await seedCatalog();
  await seedStorefrontConfig();
  await seedPromotions();
  await seedDemoOrders();
  await seedDemoCartActivity();
  console.log('\nNOOR demo experience is ready. Review the demo-data markers in admin and replace sample content before launch.');
}

main()
  .catch((error) => { console.error('NOOR demo seed failed:', error); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect().catch(() => {}); });
