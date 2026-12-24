import mongoose from 'mongoose';
import { z } from 'zod';
import Coupon from '../models/Coupon.js';
import ReferralPartner from '../models/ReferralPartner.js';
import Order from '../models/Order.js';

const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, 'Use 3–32 letters, numbers, hyphens or underscores for the code.');
const couponSchema = z.object({
  code: codeSchema,
  description: z.string().trim().max(240).optional().default(''),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.coerce.number().positive().max(1000000),
  maxDiscount: z.preprocess((value) => value === '' || value === undefined ? null : value === null ? null : Number(value), z.number().min(0).nullable()).optional().default(null),
  minOrderValue: z.coerce.number().min(0).default(0),
  usageLimit: z.preprocess((value) => value === '' || value === undefined ? null : value === null ? null : Number(value), z.number().int().min(1).nullable()).optional().default(null),
  perCustomerLimit: z.coerce.number().int().min(1).max(100).default(1),
  startsAt: z.union([z.string(), z.null(), z.literal('')]).optional().default(null),
  endsAt: z.union([z.string(), z.null(), z.literal('')]).optional().default(null),
  active: z.coerce.boolean().default(true),
}).superRefine((value, context) => {
  if (value.discountType === 'percentage' && value.discountValue > 100) context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Percentage discount cannot exceed 100%.' });
  if (value.startsAt && value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) context.addIssue({ code: 'custom', path: ['endsAt'], message: 'End date must be after the start date.' });
});
const referralSchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).or(z.literal('')).optional().default(''),
  commissionType: z.enum(['percentage', 'fixed']).default('percentage'),
  commissionValue: z.coerce.number().min(0).max(1000000),
  customerDiscountType: z.enum(['percentage', 'fixed']).default('percentage'),
  customerDiscountValue: z.coerce.number().min(0).max(1000000).default(0),
  customerMaxDiscount: z.preprocess((value) => value === '' || value === undefined ? null : value === null ? null : Number(value), z.number().min(0).nullable()).optional().default(null),
  customerMinOrderValue: z.coerce.number().min(0).default(0),
  active: z.coerce.boolean().default(true),
  notes: z.string().trim().max(1000).optional().default(''),
}).superRefine((value, context) => {
  if (value.commissionType === 'percentage' && value.commissionValue > 100) context.addIssue({ code: 'custom', path: ['commissionValue'], message: 'Percentage commission cannot exceed 100%.' });
  if (value.customerDiscountType === 'percentage' && value.customerDiscountValue > 100) context.addIssue({ code: 'custom', path: ['customerDiscountValue'], message: 'Customer discount cannot exceed 100%.' });
});

function parseBody(schema, body, res) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) { res.status(400).json({ message: parsed.error.issues[0]?.message || 'Please review the submitted values.' }); return null; }
  const value = parsed.data;
  if ('startsAt' in value) {
    value.startsAt = value.startsAt ? new Date(value.startsAt) : null;
    value.endsAt = value.endsAt ? new Date(value.endsAt) : null;
    if ((value.startsAt && Number.isNaN(value.startsAt.getTime())) || (value.endsAt && Number.isNaN(value.endsAt.getTime()))) { res.status(400).json({ message: 'Enter valid coupon dates.' }); return null; }
  }
  return value;
}

export async function listAdminCoupons(_req, res) {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).limit(300).lean();
  res.json({ coupons });
}

export async function createAdminCoupon(req, res) {
  const payload = parseBody(couponSchema, req.body, res); if (!payload) return;
  if (await ReferralPartner.exists({ code: payload.code })) return res.status(409).json({ message: 'That code is already assigned to a creator referral. Codes must be unique across both programmes.' });
  try { return res.status(201).json({ coupon: await Coupon.create(payload) }); }
  catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That coupon code already exists.' }); throw error; }
}

export async function updateAdminCoupon(req, res) {
  const payload = parseBody(couponSchema, req.body, res); if (!payload) return;
  if (await ReferralPartner.exists({ code: payload.code })) return res.status(409).json({ message: 'That code is already assigned to a creator referral. Codes must be unique across both programmes.' });
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    return res.json({ coupon });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That coupon code already exists.' }); throw error; }
}

export async function listAdminReferralPartners(_req, res) {
  const [partners, aggregates] = await Promise.all([
    ReferralPartner.find().sort({ createdAt: -1 }).limit(300).lean(),
    Order.aggregate([
      { $match: { 'referral.partnerId': { $ne: null }, status: { $ne: 'cancelled' } } },
      { $group: {
        _id: '$referral.partnerId',
        attributedOrders: { $sum: 1 },
        pendingCommission: { $sum: { $cond: [{ $eq: ['$referral.commissionStatus', 'pending'] }, '$referral.commissionAmount', 0] } },
        payableCommission: { $sum: { $cond: [{ $eq: ['$referral.commissionStatus', 'earned'] }, '$referral.commissionAmount', 0] } },
        paidCommission: { $sum: { $cond: [{ $eq: ['$referral.commissionStatus', 'paid'] }, '$referral.commissionAmount', 0] } },
        deliveredOrders: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
        attributedRevenue: { $sum: { $cond: [{ $in: ['$status', ['cancelled', 'returned', 'refunded']] }, 0, { $max: [0, { $subtract: ['$subtotal', { $ifNull: ['$referral.customerDiscountAmount', 0] }] }] }] } },
        customerDiscounts: { $sum: '$referral.customerDiscountAmount' },
      } },
    ]),
  ]);
  const byId = new Map(aggregates.map((row) => [String(row._id), row]));
  res.json({ partners: partners.map((partner) => ({ ...partner, ...(byId.get(String(partner._id)) || { attributedOrders: 0, pendingCommission: 0, payableCommission: 0, paidCommission: 0, deliveredOrders: 0, attributedRevenue: 0, customerDiscounts: 0 }) })) });
}

export async function createAdminReferralPartner(req, res) {
  const payload = parseBody(referralSchema, req.body, res); if (!payload) return;
  if (await Coupon.exists({ code: payload.code })) return res.status(409).json({ message: 'That code is already assigned to a store coupon. Codes must be unique across both programmes.' });
  payload.email = payload.email?.toLowerCase() || '';
  try { return res.status(201).json({ partner: await ReferralPartner.create(payload) }); }
  catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That referral code already exists.' }); throw error; }
}

export async function updateAdminReferralPartner(req, res) {
  const payload = parseBody(referralSchema, req.body, res); if (!payload) return;
  if (await Coupon.exists({ code: payload.code })) return res.status(409).json({ message: 'That code is already assigned to a store coupon. Codes must be unique across both programmes.' });
  payload.email = payload.email?.toLowerCase() || '';
  try {
    const partner = await ReferralPartner.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!partner) return res.status(404).json({ message: 'Referral partner not found.' });
    return res.json({ partner });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That referral code already exists.' }); throw error; }
}


export async function markReferralCommissionsPaid(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid referral partner ID.' });
  const reference = String(req.body?.payoutReference || '').trim().slice(0, 120);
  const partner = await ReferralPartner.findById(req.params.id).select('_id code name demoData').lean();
  if (!partner) return res.status(404).json({ message: 'Referral partner not found.' });
  if (partner.demoData) return res.status(409).json({ message: 'This is a sample creator record. Demo commissions cannot be recorded as real payouts.' });

  const session = await mongoose.startSession();
  let summary = { paidOrders: 0, amount: 0 };
  try {
    await session.withTransaction(async () => {
      const totals = await Order.aggregate([
        { $match: { 'referral.partnerId': partner._id, 'referral.commissionStatus': 'earned' } },
        { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$referral.commissionAmount' } } },
      ]).session(session);
      const total = totals[0];
      if (!total?.count) { summary = { paidOrders: 0, amount: 0 }; return; }
      const paidAt = new Date();
      const result = await Order.updateMany(
        { 'referral.partnerId': partner._id, 'referral.commissionStatus': 'earned' },
        { $set: { 'referral.commissionStatus': 'paid', 'referral.commissionPaidAt': paidAt, 'referral.commissionPayoutReference': reference } },
        { session },
      );
      summary = { paidOrders: result.modifiedCount, amount: Number(total.amount || 0), paidAt, payoutReference: reference };
    });
  } finally {
    await session.endSession();
  }
  if (!summary.paidOrders) return res.status(409).json({ message: 'There are no earned commissions waiting for payout.' });
  return res.json({ message: `Marked ${summary.paidOrders} commission(s) as paid.`, partner, ...summary });
}
