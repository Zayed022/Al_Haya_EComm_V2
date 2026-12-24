import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema({
  productId: { type: String, required: true, maxlength: 64 },
  variantId: { type: String, required: true, maxlength: 64 },
  slug: { type: String, default: '', maxlength: 180 },
  name: { type: String, required: true, maxlength: 160 },
  sku: { type: String, default: '', maxlength: 80 },
  color: { type: String, default: '', maxlength: 50 },
  bust: { type: String, default: '', maxlength: 30 },
  length: { type: String, default: '', maxlength: 30 },
  quantity: { type: Number, min: 1, max: 20, required: true },
  image: { type: String, default: '', maxlength: 2000 },
}, { _id: false });

const customerSchema = new mongoose.Schema({
  name: { type: String, default: '', maxlength: 100 },
  email: { type: String, default: '', maxlength: 254, lowercase: true },
  phone: { type: String, default: '', maxlength: 15 },
}, { _id: false });

const cartActivitySchema = new mongoose.Schema({
  visitorId: { type: String, required: true, unique: true, maxlength: 80 },
  stage: { type: String, enum: ['cart', 'checkout'], default: 'cart', index: true },
  items: { type: [cartItemSchema], default: [] },
  itemCount: { type: Number, min: 0, default: 0 },
  estimatedValue: { type: Number, min: 0, default: 0 },
  customer: { type: customerSchema, default: () => ({}) },
  contactConsent: { type: Boolean, default: false },
  followUpStatus: { type: String, enum: ['new', 'contacted', 'converted', 'dismissed'], default: 'new', index: true },
  convertedOrderNumber: { type: String, default: '' },
  firstSeenAt: { type: Date, default: Date.now },
  lastActivityAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

cartActivitySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
cartActivitySchema.index({ followUpStatus: 1, lastActivityAt: -1 });
cartActivitySchema.index({ stage: 1, lastActivityAt: -1 });

export default mongoose.model('CartActivity', cartActivitySchema);
