import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 32 },
  description: { type: String, trim: true, maxlength: 240, default: '' },
  discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
  discountValue: { type: Number, required: true, min: 0.01, max: 1000000 },
  maxDiscount: { type: Number, min: 0, default: null },
  minOrderValue: { type: Number, min: 0, default: 0 },
  usageLimit: { type: Number, min: 1, default: null },
  usedCount: { type: Number, min: 0, default: 0 },
  perCustomerLimit: { type: Number, min: 1, default: 1 },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  active: { type: Boolean, default: true, index: true },
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

couponSchema.index({ active: 1, startsAt: 1, endsAt: 1 });
export default mongoose.model('Coupon', couponSchema);
