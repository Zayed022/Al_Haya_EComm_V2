import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  publicId: { type: String, default: '' },
  alt: { type: String, default: '' },
}, { _id: false });

const colorGallerySchema = new mongoose.Schema({
  color: { type: String, required: true, trim: true, maxlength: 50 },
  images: { type: [imageSchema], default: [] },
}, { _id: false });

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true, trim: true },
  // `size` remains for older orders/catalogue records. New NOOR variants use bust + length.
  size: { type: String, default: '' },
  bust: { type: String, default: '', trim: true, maxlength: 30 },
  length: { type: String, default: '', trim: true, maxlength: 30 },
  color: { type: String, default: '', trim: true, maxlength: 50 },
  image: { url: { type: String, default: '' }, publicId: { type: String, default: '' }, alt: { type: String, default: '' } },
  images: { type: [imageSchema], default: [] },
  stock: { type: Number, min: 0, default: 0 },
}, { _id: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, required: true, maxlength: 5000 },
  details: { type: String, default: '', maxlength: 3000 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  fabrics: { type: [String], default: [], validate: (rows) => rows.length <= 12 },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0, default: null },
  badge: { type: String, default: '', maxlength: 40 },
  mainImage: { url: { type: String, default: '' }, publicId: { type: String, default: '' }, alt: { type: String, default: '' } },
  galleryImages: { type: [imageSchema], default: [] },
  images: { type: [imageSchema], default: [] },
  colorGalleries: { type: [colorGallerySchema], default: [] },
  variants: { type: [variantSchema], default: [] },
  active: { type: Boolean, default: true, index: true },
  featured: { type: Boolean, default: false, index: true },
  trending: { type: Boolean, default: false, index: true },
  trendingOrder: { type: Number, default: 1000, min: 0, max: 10000 },
  unitsSold: { type: Number, default: 0, min: 0, index: true },
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

productSchema.index({ category: 1, subcategory: 1, active: 1, createdAt: -1 });
productSchema.index({ price: 1, active: 1 });
productSchema.index({ trending: 1, active: 1, trendingOrder: 1, unitsSold: -1 });
productSchema.index({ name: 'text', description: 'text', fabrics: 'text' });

export default mongoose.model('Product', productSchema);
