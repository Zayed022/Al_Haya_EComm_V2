import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import Coupon from '../models/Coupon.js';
import ReferralPartner from '../models/ReferralPartner.js';

export async function summary(_req, res) {
  const [products, categories, stockRows, orders, revenueResult, recentOrders, activeCoupons, activeReferralPartners, shiprocketFollowUp, demoProducts, demoCategories, demoCoupons, demoReferralPartners, demoOrders] = await Promise.all([
    Product.countDocuments({ active: true }),
    Category.countDocuments({ active: true }),
    Product.find({ active: true }).select('variants.stock').lean(),
    Order.countDocuments({ demoData: { $ne: true }, status: { $ne: 'cancelled' } }),
    Order.aggregate([
      { $match: { demoData: { $ne: true }, status: { $nin: ['cancelled', 'refunded', 'returned'] }, paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ]),
    Order.find({ demoData: { $ne: true } }).sort({ createdAt: -1 }).limit(5).select('orderNumber customer.name total status paymentMethod createdAt').lean(),
    Coupon.countDocuments({ active: true }),
    ReferralPartner.countDocuments({ active: true }),
    Order.countDocuments({ demoData: { $ne: true }, 'shiprocket.status': { $in: ['pending', 'failed', 'not_configured'] }, status: { $in: ['confirmed', 'processing', 'shipped', 'delivered'] } }),
    Product.countDocuments({ active: true, demoData: true }),
    Category.countDocuments({ active: true, demoData: true }),
    Coupon.countDocuments({ active: true, demoData: true }),
    ReferralPartner.countDocuments({ active: true, demoData: true }),
    Order.countDocuments({ demoData: true }),
  ]);
  let lowStock = 0;
  for (const product of stockRows) {
    if (product.variants.some((variant) => variant.stock <= 5)) lowStock += 1;
  }
  res.json({ products, categories, lowStock, orders, revenue: revenueResult[0]?.total || 0, recentOrders, activeCoupons, activeReferralPartners, shiprocketFollowUp, demoContent: { products: demoProducts, categories: demoCategories, coupons: demoCoupons, referralPartners: demoReferralPartners, orders: demoOrders } });
}
