import mongoose from 'mongoose';

const couponRedemptionSchema = new mongoose.Schema({
  coupon: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', required: true, index: true },
  orderNumber: { type: String, required: true, unique: true },
  customerKey: { type: String, required: true, index: true },
  status: { type: String, enum: ['reserved', 'redeemed', 'released'], default: 'reserved', index: true },
  discountAmount: { type: Number, required: true, min: 0 },
}, { timestamps: true });

couponRedemptionSchema.index({ coupon: 1, customerKey: 1, status: 1 });
export default mongoose.model('CouponRedemption', couponRedemptionSchema);
