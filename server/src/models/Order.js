import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: String, required: true },
  sku: { type: String, default: '' },
  slug: { type: String, required: true },
  name: { type: String, required: true },
  image: { type: String, default: '' },
  size: { type: String, default: '' }, // Legacy compatibility
  bust: { type: String, default: '' },
  length: { type: String, default: '' },
  color: { type: String, default: '' },
  unitPrice: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
}, { _id: false });

const addressSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  landmark: { type: String, default: '' },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  customer: { type: addressSchema, required: true },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  shipping: { type: Number, required: true, min: 0 },
  charges: { type: [{ key: String, label: String, amount: { type: Number, min: 0, default: 0 } }], default: [] },
  discount: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ['COD', 'RAZORPAY'], required: true },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  status: { type: String, enum: ['payment_pending', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled', 'refunded'], default: 'confirmed' },
  gatewayOrderId: { type: String, default: '', index: true },
  gatewayPaymentId: { type: String, default: '' },
  cartSessionId: { type: String, default: '', maxlength: 80, index: true },
  reservationTokenHash: { type: String, default: '' },
  stockReleased: { type: Boolean, default: false },
  coupon: { couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null }, code: { type: String, default: '' }, discountAmount: { type: Number, default: 0, min: 0 } },
  referral: { customerDiscountAmount: { type: Number, default: 0, min: 0 }, partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReferralPartner', default: null }, code: { type: String, default: '' }, commissionType: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' }, commissionValue: { type: Number, default: 0, min: 0 }, commissionAmount: { type: Number, default: 0, min: 0 }, commissionStatus: { type: String, enum: ['pending', 'earned', 'paid', 'void'], default: 'pending' }, commissionPaidAt: { type: Date, default: null }, commissionPayoutReference: { type: String, default: '', maxlength: 120 } },
  shiprocket: { status: { type: String, enum: ['not_configured', 'pending', 'syncing', 'synced', 'failed'], default: 'not_configured' }, orderId: { type: Number, default: null }, shipmentId: { type: Number, default: null }, awb: { type: String, default: '' }, courierName: { type: String, default: '' }, trackingUrl: { type: String, default: '' }, lastStatus: { type: String, default: '' }, lastError: { type: String, default: '' }, syncedAt: { type: Date, default: null }, syncLockedAt: { type: Date, default: null }, awbAssignedAt: { type: Date, default: null }, awbAssignLockedAt: { type: Date, default: null }, pickupStatus: { type: String, enum: ['not_requested', 'requesting', 'requested', 'failed'], default: 'not_requested' }, pickupRequestedAt: { type: Date, default: null }, pickupLockedAt: { type: Date, default: null }, pickupError: { type: String, default: '' }, manifestUrl: { type: String, default: '' }, manifestGeneratedAt: { type: Date, default: null }, manifestLockedAt: { type: Date, default: null }, manifestError: { type: String, default: '' } },
  cancelledAt: { type: Date, default: null },
  salesCountedAt: { type: Date, default: null },
  // Seeded client-preview records are never treated as real revenue or external fulfilment.
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

orderSchema.index({ createdAt: -1, status: 1 });
orderSchema.index({ 'customer.phone': 1, createdAt: -1 });
orderSchema.index({ 'referral.partnerId': 1, status: 1, createdAt: -1 });
orderSchema.index({ 'shiprocket.status': 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
