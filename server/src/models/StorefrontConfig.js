import mongoose from 'mongoose';

const chargeSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true, maxlength: 40 },
  label: { type: String, required: true, trim: true, maxlength: 80 },
  calculationType: { type: String, enum: ['fixed', 'percentage'], required: true, default: 'fixed' },
  value: { type: Number, required: true, min: 0, max: 1000000 },
  calculationBase: { type: String, enum: ['subtotal', 'afterDiscount'], default: 'afterDiscount' },
  freeAbove: { type: Number, min: 0, default: null },
  active: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 100 },
}, { _id: false });

const storefrontConfigSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'primary' },
  home: { type: mongoose.Schema.Types.Mixed, default: {} },
  loadingScreen: { type: mongoose.Schema.Types.Mixed, default: {} },
  checkoutCharges: { type: [chargeSchema], default: [] },
}, { timestamps: true, minimize: false });

export default mongoose.model('StorefrontConfig', storefrontConfigSchema);
