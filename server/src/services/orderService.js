import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Coupon from '../models/Coupon.js';
import CouponRedemption from '../models/CouponRedemption.js';
import CartActivity from '../models/CartActivity.js';
import { getStorefrontConfig, calculateCharges } from './storefrontService.js';
import { resolvePromotionQuote, money, customerKeyFor } from './promotionService.js';

const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  address: z.string().trim().min(8).max(250),
  landmark: z.string().trim().max(150).optional().default(''),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
});
const itemsSchema = z.array(z.object({
  productId: z.string().min(1), variantId: z.string().min(1), quantity: z.number().int().min(1).max(20),
})).min(1).max(30);

export const SHIPPING_FREE_THRESHOLD = 2499;
export const SHIPPING_FEE = 99;

export function validateOrderPayload(body) {
  const parsedCustomer = customerSchema.safeParse(body?.customer || {});
  const parsedItems = itemsSchema.safeParse(body?.items || []);
  if (!parsedCustomer.success || !parsedItems.success) {
    const firstError = parsedCustomer.error?.issues[0]?.message || parsedItems.error?.issues[0]?.message || 'Please check your order details.';
    const error = new Error(firstError); error.status = 400; throw error;
  }
  const promotionCode = String(body?.promotionCode || body?.code || body?.couponCode || body?.referralCode || '').trim();
  if (body?.couponCode && body?.referralCode) { const error = new Error('Enter one offer code at checkout. A coupon or creator code can be used, not both.'); error.status = 400; throw error; }
  return {
    customer: { ...parsedCustomer.data, email: parsedCustomer.data.email.toLowerCase() },
    items: parsedItems.data, promotionCode,
    cartSessionId: typeof body?.cartSessionId === 'string' && /^[0-9a-f-]{36}$/i.test(body.cartSessionId) ? body.cartSessionId : '',
  };
}

function aggregateItems(items) {
  const aggregated = new Map();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      if (existing.quantity > 20) { const error = new Error('A maximum of 20 units can be ordered for one product option.'); error.status = 400; throw error; }
    } else aggregated.set(key, { ...item });
  }
  return [...aggregated.values()];
}

function stockError(message) { const error = new Error(message); error.status = 409; return error; }
function safeImage(product, variant) { return variant?.images?.[0]?.url || variant?.image?.url || product.mainImage?.url || product.images?.[0]?.url || ''; }

async function readOrderLines(items, { session, reserveStock = false } = {}) {
  const snapshots = [];
  let subtotal = 0;
  for (const line of items) {
    if (!mongoose.isValidObjectId(line.productId)) throw stockError('One of the items in your bag is no longer available. Please refresh the collection.');
    const productQuery = Product.findOne({ _id: line.productId, active: true });
    if (session) productQuery.session(session);
    const product = await productQuery;
    if (!product) throw stockError('One of the items in your bag is no longer available. Please refresh the collection.');
    const variant = product.variants.id(line.variantId);
    if (!variant) throw stockError(`${product.name} has changed. Please select its size and colour again.`);
    if (reserveStock) {
      const updated = await Product.updateOne(
        { _id: product._id, active: true, variants: { $elemMatch: { _id: variant._id, stock: { $gte: line.quantity } } } },
        { $inc: { 'variants.$.stock': -line.quantity } }, { session },
      );
      if (updated.modifiedCount !== 1) throw stockError(`Not enough stock for ${product.name} (${variant.color || variant.size}). Please update your bag.`);
    } else if (variant.stock < line.quantity) {
      throw stockError(`Not enough stock for ${product.name} (${variant.color || variant.size}). Please update your bag.`);
    }
    snapshots.push({
      product: product._id, variantId: String(variant._id), sku: variant.sku, slug: product.slug, name: product.name,
      image: safeImage(product, variant), size: variant.size || '', bust: variant.bust || '', length: variant.length || '', color: variant.color, unitPrice: product.price, quantity: line.quantity,
    });
    subtotal += product.price * line.quantity;
  }
  return { snapshots, subtotal: money(subtotal) };
}

export async function quoteCheckout(body) {
  const parsedItems = itemsSchema.safeParse(body?.items || []);
  if (!parsedItems.success) { const error = new Error(parsedItems.error.issues[0]?.message || 'Please refresh your bag and try again.'); error.status = 400; throw error; }
  if (body?.couponCode && body?.referralCode) { const error = new Error('Enter one offer code at checkout.'); error.status = 400; throw error; }
  const customer = { email: String(body?.customer?.email || '').trim().toLowerCase(), phone: String(body?.customer?.phone || '').replace(/\D/g, '') };
  const items = parsedItems.data;
  const code = String(body?.code || body?.promotionCode || body?.couponCode || body?.referralCode || '').trim();
  const { subtotal } = await readOrderLines(aggregateItems(items));
  const promo = await resolvePromotionQuote({ subtotal, code, customer });
  const config = await getStorefrontConfig();
  const charges = calculateCharges(config, subtotal, promo.discount);
  const shipping = money(charges.find((line) => line.key.toLowerCase() === 'shipping')?.amount || 0);
  const total = money(Math.max(0, subtotal - promo.discount) + charges.reduce((sum, line) => sum + line.amount, 0));
  return {
    subtotal, shipping, discount: promo.discount, charges, total,
    promotion: promo.code ? { type: promo.type, code: promo.code, discountAmount: promo.discount, description: promo.coupon?.description || (promo.partner ? `Creator offer from ${promo.partner.name}` : '') } : null,
    coupon: promo.coupon ? { code: promo.coupon.code, discountAmount: promo.discount, description: promo.coupon.description } : null,
    referral: promo.partner ? { code: promo.partner.code, discountAmount: promo.discount, commissionAmount: promo.commission } : null,
  };
}

export async function reserveAndCreateOrder(body, paymentMethod) {
  const { customer, items: payloadItems, promotionCode, cartSessionId } = validateOrderPayload(body);
  const items = aggregateItems(payloadItems);
  const orderNumber = `NOOR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const reservationToken = paymentMethod === 'RAZORPAY' ? crypto.randomBytes(24).toString('hex') : '';
  const reservationTokenHash = reservationToken ? crypto.createHash('sha256').update(reservationToken).digest('hex') : '';
  const session = await mongoose.startSession();
  let createdOrder;

  try {
    await session.withTransaction(async () => {
      const { snapshots, subtotal } = await readOrderLines(items, { session, reserveStock: true });
      const promo = await resolvePromotionQuote({ subtotal, code: promotionCode, customer, session });
      const config = await getStorefrontConfig();
      const charges = calculateCharges(config, subtotal, promo.discount);
      const shipping = money(charges.find((line) => line.key.toLowerCase() === 'shipping')?.amount || 0);
      let couponRef = null;
      if (promo.coupon) {
        const coupon = await Coupon.findOneAndUpdate(
          { _id: promo.coupon._id, active: true, $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] },
          { $inc: { usedCount: 1 } }, { new: true, session },
        );
        if (!coupon) throw stockError('This coupon has just reached its usage limit. Please remove it and try again.');
        couponRef = coupon._id;
      }
      const total = money(Math.max(0, subtotal - promo.discount) + charges.reduce((sum, line) => sum + line.amount, 0));
      const order = new Order({
        orderNumber, customer, items: snapshots, subtotal, shipping, charges, discount: promo.discount, total,
        paymentMethod, paymentStatus: 'pending', status: paymentMethod === 'COD' ? 'confirmed' : 'payment_pending',
        reservationTokenHash, cartSessionId,
        coupon: { couponId: couponRef, code: promo.couponCode, discountAmount: promo.coupon ? promo.discount : 0 },
        referral: {
          customerDiscountAmount: promo.partner ? promo.discount : 0,
          partnerId: promo.partner?._id || null, code: promo.referralCode,
          commissionType: promo.partner?.commissionType || 'percentage',
          commissionValue: Number(promo.partner?.commissionValue || 0), commissionAmount: promo.commission,
          commissionStatus: promo.partner ? 'pending' : 'void',
        },
        shiprocket: { status: process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD && process.env.SHIPROCKET_PICKUP_LOCATION ? 'pending' : 'not_configured' },
      });
      await order.save({ session });
      if (promo.coupon) {
        await CouponRedemption.create([{
          coupon: promo.coupon._id, orderNumber, customerKey: customerKeyFor(customer),
          status: paymentMethod === 'COD' ? 'redeemed' : 'reserved', discountAmount: promo.discount,
        }], { session });
      }
      if (paymentMethod === 'COD' && cartSessionId) {
        await CartActivity.updateOne({ visitorId: cartSessionId }, { $set: { followUpStatus: 'converted', convertedOrderNumber: orderNumber, lastActivityAt: new Date() } }, { session });
      }
      createdOrder = order;
    });
  } finally { await session.endSession(); }
  return { order: createdOrder, reservationToken };
}

export function publicOrder(order) {
  return {
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({ name: item.name, slug: item.slug, image: item.image, size: item.size, bust: item.bust || '', length: item.length || '', color: item.color, unitPrice: item.unitPrice, quantity: item.quantity })),
    subtotal: order.subtotal, shipping: order.shipping, charges: (order.charges || []).map((line) => ({ key: line.key, label: line.label, amount: line.amount })), discount: order.discount, total: order.total,
    coupon: order.coupon?.code ? { code: order.coupon.code, discountAmount: order.coupon.discountAmount } : null,
    referral: order.referral?.code ? { code: order.referral.code } : null,
    paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus, status: order.status, createdAt: order.createdAt,
    shiprocket: { awb: order.shiprocket?.awb || '', courierName: order.shiprocket?.courierName || '', trackingUrl: order.shiprocket?.trackingUrl || '', lastStatus: order.shiprocket?.lastStatus || '', pickupStatus: order.shiprocket?.pickupStatus || 'not_requested' },
  };
}

export async function countOrderSales(order, session) {
  if (!order || order.salesCountedAt) return false;
  for (const item of order.items || []) {
    await Product.updateOne({ _id: item.product }, { $inc: { unitsSold: item.quantity } }, { session });
  }
  order.salesCountedAt = new Date();
  return true;
}

export async function releaseReservedStock(orderNumber, reservationToken) {
  const tokenHash = crypto.createHash('sha256').update(String(reservationToken || '')).digest('hex');
  const session = await mongoose.startSession();
  let released = false;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNumber, paymentMethod: 'RAZORPAY' }).session(session);
      if (!order || order.paymentStatus === 'paid' || order.stockReleased || order.status === 'cancelled') return;
      const expected = order.reservationTokenHash || '';
      const sameHash = expected.length === tokenHash.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(tokenHash));
      if (!sameHash) { const error = new Error('This payment reservation could not be verified.'); error.status = 403; throw error; }
      for (const item of order.items) {
        await Product.updateOne({ _id: item.product, variants: { $elemMatch: { _id: item.variantId } } }, { $inc: { 'variants.$.stock': item.quantity } }, { session });
      }
      const redemption = await CouponRedemption.findOneAndUpdate({ orderNumber, status: 'reserved' }, { $set: { status: 'released' } }, { new: true, session });
      if (redemption) await Coupon.updateOne({ _id: redemption.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
      order.stockReleased = true; order.status = 'cancelled'; order.paymentStatus = 'failed'; order.cancelledAt = new Date();
      order.referral.commissionStatus = 'void';
      await order.save({ session }); released = true;
    });
  } finally { await session.endSession(); }
  return released;
}

export async function markOrderPaid(orderNumber, gatewayOrderId, gatewayPaymentId) {
  const session = await mongoose.startSession();
  let updatedOrder;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNumber, paymentMethod: 'RAZORPAY' }).session(session);
      if (!order) return;
      if (order.paymentStatus === 'paid') { updatedOrder = order; return; }
      if (order.status === 'cancelled' || order.stockReleased) { const error = new Error('This order reservation has expired. Contact the store before attempting another payment.'); error.status = 409; throw error; }
      if (gatewayOrderId && order.gatewayOrderId && order.gatewayOrderId !== gatewayOrderId) { const error = new Error('The payment order does not match this order reference.'); error.status = 400; throw error; }
      order.gatewayOrderId = gatewayOrderId || order.gatewayOrderId;
      order.gatewayPaymentId = gatewayPaymentId;
      order.paymentStatus = 'paid'; order.status = 'confirmed'; order.reservationTokenHash = '';
      await order.save({ session });
      await CouponRedemption.updateOne({ orderNumber, status: 'reserved' }, { $set: { status: 'redeemed' } }, { session });
      await countOrderSales(order, session);
      await order.save({ session });
      if (order.cartSessionId) {
        await CartActivity.updateOne({ visitorId: order.cartSessionId }, { $set: { followUpStatus: 'converted', convertedOrderNumber: orderNumber, lastActivityAt: new Date() } }, { session });
      }
      updatedOrder = order;
    });
  } finally { await session.endSession(); }
  return updatedOrder || null;
}

export async function cancelAndRestockOrder(orderId, { session: existingSession } = {}) {
  const ownsSession = !existingSession;
  const session = existingSession || await mongoose.startSession();
  let cancelled;
  const run = async () => {
    const order = await Order.findById(orderId).session(session);
    if (!order) { const error = new Error('Order not found.'); error.status = 404; throw error; }
    if (order.status === 'cancelled') { cancelled = order; return; }
    if (['shipped', 'delivered', 'returned'].includes(order.status)) { const error = new Error('This order has entered fulfilment or return processing and cannot be cancelled or restocked here.'); error.status = 409; throw error; }
    if (order.paymentStatus === 'paid') { const error = new Error('This order has a successful online payment. Process the Razorpay refund before marking it cancelled.'); error.status = 409; throw error; }
    // Demo seed orders never reserved stock or consumed a real coupon redemption.
    // Cancelling them must therefore not modify live inventory or usage counters.
    if (!order.demoData) {
      if (!order.stockReleased) {
        for (const item of order.items) await Product.updateOne({ _id: item.product, variants: { $elemMatch: { _id: item.variantId } } }, { $inc: { 'variants.$.stock': item.quantity } }, { session });
      }
      const redemption = await CouponRedemption.findOneAndUpdate({ orderNumber: order.orderNumber, status: { $in: ['reserved', 'redeemed'] } }, { $set: { status: 'released' } }, { new: true, session });
      if (redemption) await Coupon.updateOne({ _id: redemption.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
    }
    order.stockReleased = true; order.status = 'cancelled'; order.paymentStatus = order.paymentStatus === 'pending' ? 'failed' : order.paymentStatus;
    order.cancelledAt = new Date(); order.referral.commissionStatus = 'void';
    await order.save({ session }); cancelled = order;
  };
  try {
    if (ownsSession) await session.withTransaction(run); else await run();
  } finally { if (ownsSession) await session.endSession(); }
  return cancelled;
}
