import Coupon from '../models/Coupon.js';
import CouponRedemption from '../models/CouponRedemption.js';
import ReferralPartner from '../models/ReferralPartner.js';

export const normaliseCode = (value) => String(value || '').trim().toUpperCase().replace(/\s+/g, '');
export const customerKeyFor = (customer) => customer?.email ? `email:${String(customer.email).trim().toLowerCase()}` : (customer?.phone ? `phone:${String(customer.phone).replace(/\D/g, '')}` : '');
export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function activeWithinWindow(record, now = new Date()) {
  return record.active && (!record.startsAt || record.startsAt <= now) && (!record.endsAt || record.endsAt >= now);
}

function calculateDiscount({ discountType, discountValue, maxDiscount, minOrderValue }, subtotal, label) {
  if (subtotal < Number(minOrderValue || 0)) {
    const error = new Error(`This ${label} requires a minimum order of ₹${Number(minOrderValue).toLocaleString('en-IN')}.`);
    error.status = 400; throw error;
  }
  let discount = discountType === 'percentage' ? subtotal * Number(discountValue) / 100 : Number(discountValue);
  if (maxDiscount != null) discount = Math.min(discount, Number(maxDiscount));
  return money(Math.min(subtotal, Math.max(0, discount)));
}

export async function resolvePromotionQuote({ subtotal, code, couponCode, referralCode, customer, session } = {}) {
  const base = money(Math.max(0, Number(subtotal) || 0));
  const candidate = normaliseCode(code || couponCode || referralCode);
  const customerKey = customerKeyFor(customer);
  if (!candidate) return { coupon: null, partner: null, discount: 0, commission: 0, couponCode: '', referralCode: '', code: '', type: '' };

  // The storefront accepts one code in one field. Admin still manages coupon and creator programmes separately.
  const [coupon, partner] = await Promise.all([
    Coupon.findOne({ code: candidate }).session(session || null),
    ReferralPartner.findOne({ code: candidate }).session(session || null),
  ]);
  if (coupon && partner) { const error = new Error('This code is configured twice. Ask the store team to correct the promotion setup.'); error.status = 409; throw error; }

  if (coupon) {
    if (!activeWithinWindow(coupon)) { const error = new Error('This coupon code is invalid or is no longer active.'); error.status = 400; throw error; }
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) { const error = new Error('This coupon has reached its usage limit.'); error.status = 400; throw error; }
    if (customerKey && coupon.perCustomerLimit) {
      const used = await CouponRedemption.countDocuments({ coupon: coupon._id, customerKey, status: { $in: ['reserved', 'redeemed'] } }).session(session || null);
      if (used >= coupon.perCustomerLimit) { const error = new Error('You have already used this coupon the maximum number of times.'); error.status = 400; throw error; }
    }
    const discount = calculateDiscount(coupon, base, 'coupon');
    return { coupon, partner: null, discount, commission: 0, couponCode: coupon.code, referralCode: '', code: coupon.code, type: 'coupon' };
  }

  if (partner && partner.active) {
    if (partner.email && customer?.email && partner.email === String(customer.email).trim().toLowerCase()) { const error = new Error('A referral partner cannot apply their own referral code.'); error.status = 400; throw error; }
    const customerDiscountValue = Number(partner.customerDiscountValue || 0);
    const discount = customerDiscountValue > 0
      ? calculateDiscount({ discountType: partner.customerDiscountType || 'percentage', discountValue: customerDiscountValue, maxDiscount: partner.customerMaxDiscount, minOrderValue: partner.customerMinOrderValue }, base, 'referral offer')
      : 0;
    const commissionBase = Math.max(0, base - discount);
    let commission = partner.commissionType === 'percentage'
      ? commissionBase * Number(partner.commissionValue) / 100
      : Number(partner.commissionValue);
    commission = money(Math.min(commissionBase, Math.max(0, commission)));
    return { coupon: null, partner, discount, commission, couponCode: '', referralCode: partner.code, code: partner.code, type: 'referral' };
  }

  const error = new Error('This offer code is invalid or inactive. Check the code and try again.'); error.status = 400; throw error;
}
