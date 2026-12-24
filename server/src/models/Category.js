import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '', maxlength: 1200 },
  imageUrl: { type: String, default: '' },
  cloudinaryPublicId: { type: String, default: '' },
  parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  active: { type: Boolean, default: true, index: true },
  demoData: { type: Boolean, default: false, index: true },
}, { timestamps: true });

categorySchema.index({ parentCategory: 1, active: 1, name: 1 });
export default mongoose.model('Category', categorySchema);
