import mongoose from 'mongoose';

const referralPartnerSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 32 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  commissionType: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' },
  commissionValue: { type: Number, required: true, min: 0, max: 1000000 },
  customerDiscountType: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' },
  customerDiscountValue: { type: Number, min: 0, max: 1000000, default: 0 },
  customerMaxDiscount: { type: Number, min: 0, default: null },
  customerMinOrderValue: { type: Number, min: 0, default: 0 },
  active: { type: Boolean, default: true, index: true },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

referralPartnerSchema.index({ active: 1, createdAt: -1 });
export default mongoose.model('ReferralPartner', referralPartnerSchema);
