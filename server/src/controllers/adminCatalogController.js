import crypto from 'node:crypto';
import { z } from 'zod';
import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { presentProduct } from '../utils/presentProduct.js';

const imageSchema = z.object({
  url: z.string().trim().max(2000).refine((value) => value.startsWith('/demo-assets/') || /^https?:\/\//i.test(value), 'Use an HTTPS image URL or a local demo asset path.'),
  publicId: z.string().max(250).optional().default(''),
  alt: z.string().trim().max(200).optional().default(''),
});
const variantSchema = z.object({
  sku: z.string().trim().min(1).max(80),
  // `size` is accepted for old catalogue records only. New entries use measurements.
  size: z.string().trim().max(40).optional().default(''),
  bust: z.string().trim().max(30).optional().default(''),
  length: z.string().trim().max(30).optional().default(''),
  color: z.string().trim().min(1).max(50),
  stock: z.number().int().min(0).max(100000),
  _id: z.string().optional(),
});
const colorGallerySchema = z.object({
  color: z.string().trim().min(1).max(50),
  images: z.array(imageSchema).length(5, 'Each colour needs five photos: front, back, side and two detail views.'),
});
const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).optional().or(z.literal('')),
  category: z.string().min(1),
  subcategory: z.string().optional().default(''),
  fabrics: z.array(z.string().trim().min(1).max(60)).max(12).optional().default([]),
  description: z.string().trim().min(10).max(5000),
  details: z.string().trim().max(3000).optional().default(''),
  price: z.number().min(0).max(10000000),
  compareAtPrice: z.number().min(0).max(10000000).nullable().optional().default(null),
  badge: z.string().trim().max(40).optional().default(''),
  featured: z.boolean().optional().default(false),
  trending: z.boolean().optional().default(false),
  trendingOrder: z.number().int().min(0).max(10000).optional().default(1000),
  active: z.boolean().optional().default(true),
  mainImage: imageSchema,
  galleryImages: z.array(imageSchema).length(4, 'Add exactly four gallery images in addition to the main image.'),
  colorGalleries: z.array(colorGallerySchema).min(1).max(20),
  variants: z.array(variantSchema).min(1).max(100),
}).superRefine((value, context) => {
  const groups = new Set(value.colorGalleries.map((group) => group.color.toLowerCase()));
  const combinations = new Set();
  value.variants.forEach((variant, index) => {
    if (!groups.has(variant.color.toLowerCase())) {
      context.addIssue({ code: 'custom', path: ['variants', index, 'color'], message: `Add a photo gallery for ${variant.color}.` });
    }
    if (Boolean(variant.bust) !== Boolean(variant.length)) {
      context.addIssue({ code: 'custom', path: ['variants', index, 'length'], message: 'Enter both bust and length measurements, or leave both blank for one-size items.' });
    }
    const key = `${variant.color.toLowerCase()}|${variant.bust}|${variant.length}`;
    if (combinations.has(key)) context.addIssue({ code: 'custom', path: ['variants', index], message: 'A colour cannot contain duplicate bust and length combinations.' });
    combinations.add(key);
  });
});
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).optional().or(z.literal('')),
  description: z.string().trim().max(1200).optional().default(''),
  imageUrl: z.string().trim().max(2000).refine((value) => value === '' || value.startsWith('/demo-assets/') || /^https?:\/\//i.test(value), 'Use an HTTPS image URL or a local demo asset path.').optional().or(z.literal('')).default(''),
  parentCategory: z.string().optional().default(''),
});

function toSlug(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 180);
}
function validationResponse(parsed, res) {
  if (parsed.success) return parsed.data;
  res.status(400).json({ message: parsed.error.issues[0]?.message || 'Please check the submitted fields.' });
  return null;
}
async function validateProductTaxonomy(payload, res) {
  if (!mongoose.isValidObjectId(payload.category)) { res.status(400).json({ message: 'Select a valid main category.' }); return false; }
  const category = await Category.findOne({ _id: payload.category, active: true, parentCategory: null }).select('_id').lean();
  if (!category) { res.status(400).json({ message: 'Select an active main category.' }); return false; }
  if (payload.subcategory) {
    if (!mongoose.isValidObjectId(payload.subcategory) || !(await Category.exists({ _id: payload.subcategory, parentCategory: category._id, active: true }))) {
      res.status(400).json({ message: 'Select an active subcategory belonging to the selected main category.' }); return false;
    }
  }
  return true;
}
async function validateCategoryParent(parentId, currentId, res) {
  if (!parentId) return null;
  if (!mongoose.isValidObjectId(parentId) || String(parentId) === String(currentId || '')) {
    res.status(400).json({ message: 'Select a valid parent category.' }); return false;
  }
  const parent = await Category.findOne({ _id: parentId, active: true, parentCategory: null }).select('_id').lean();
  if (!parent) { res.status(400).json({ message: 'A subcategory must belong directly to an active main category. Nested subcategories are not supported.' }); return false; }
  if (currentId) {
    const [current, hasChildren, hasActiveProducts] = await Promise.all([
      Category.findById(currentId).select('parentCategory').lean(),
      Category.exists({ parentCategory: currentId }),
      Product.exists({ active: true, $or: [{ category: currentId }, { subcategory: currentId }] }),
    ]);
    if (!current) { res.status(404).json({ message: 'Category not found.' }); return false; }
    const currentParentId = current.parentCategory ? String(current.parentCategory) : '';
    const isMoving = currentParentId !== String(parent._id);
    if (isMoving && !current.parentCategory && hasChildren) {
      res.status(409).json({ message: 'A main category with subcategories cannot be moved beneath another category. Reassign or archive its subcategories first.' }); return false;
    }
    if (isMoving && current.parentCategory && hasChildren) {
      res.status(409).json({ message: 'A subcategory with children cannot be moved.' }); return false;
    }
    if (isMoving && hasActiveProducts) {
      res.status(409).json({ message: 'This category is assigned to active products. Move those products to a valid category before changing the category parent.' }); return false;
    }
  }
  return parent._id;
}

export async function listAdminProducts(req, res) {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '50', 10) || 50));
  const products = await Product.find().populate('category', 'name slug').populate('subcategory', 'name slug parentCategory').sort({ updatedAt: -1 }).limit(limit).lean();
  res.json({ products: products.map(presentProduct) });
}

export async function createAdminProduct(req, res) {
  const payload = validationResponse(productSchema.safeParse(req.body), res);
  if (!payload || !(await validateProductTaxonomy(payload, res))) return;
  if (payload.trending && await Product.countDocuments({ active: true, trending: true }) >= 20) return res.status(409).json({ message: 'The homepage can feature up to 20 trending products. Remove one before adding another.' });
  const slug = toSlug(payload.slug || payload.name);
  try {
    const product = await Product.create({ ...payload, subcategory: payload.subcategory || null, slug, images: [] });
    const populated = await Product.findById(product._id).populate('category', 'name slug').populate('subcategory', 'name slug').lean();
    return res.status(201).json({ product: presentProduct(populated) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A product with this URL slug already exists. Choose a different slug.' });
    throw error;
  }
}

export async function updateAdminProduct(req, res) {
  const payload = validationResponse(productSchema.safeParse(req.body), res);
  if (!payload || !mongoose.isValidObjectId(req.params.id)) {
    if (payload) res.status(400).json({ message: 'Invalid product ID.' });
    return;
  }
  if (!(await validateProductTaxonomy(payload, res))) return;
  if (payload.trending) {
    const current = await Product.findById(req.params.id).select('trending').lean();
    if (!current) return res.status(404).json({ message: 'Product not found.' });
    if (!current.trending && await Product.countDocuments({ active: true, trending: true }) >= 20) return res.status(409).json({ message: 'The homepage can feature up to 20 trending products. Remove one before adding another.' });
  }
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { ...payload, subcategory: payload.subcategory || null, slug: toSlug(payload.slug || payload.name), images: [] }, { new: true, runValidators: true }).populate('category', 'name slug').populate('subcategory', 'name slug');
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    return res.json({ product: presentProduct(product) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A product with this URL slug already exists. Choose a different slug.' });
    throw error;
  }
}

export async function archiveAdminProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid product ID.' });
  const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  return res.json({ message: 'Product archived.' });
}

export async function listAdminCategories(_req, res) {
  const categories = await Category.find().populate('parentCategory', 'name slug').sort({ parentCategory: 1, name: 1 }).lean();
  res.json({ categories });
}

export async function createAdminCategory(req, res) {
  const payload = validationResponse(categorySchema.safeParse(req.body), res);
  if (!payload) return;
  const parentCategory = await validateCategoryParent(payload.parentCategory, null, res);
  if (parentCategory === false) return;
  try {
    const category = await Category.create({ ...payload, parentCategory, slug: toSlug(payload.slug || payload.name), active: true });
    return res.status(201).json({ category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A category with this URL slug already exists.' });
    throw error;
  }
}

export async function updateAdminCategory(req, res) {
  const payload = validationResponse(categorySchema.safeParse(req.body), res);
  if (!payload) return;
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid category ID.' });
  const parentCategory = await validateCategoryParent(payload.parentCategory, req.params.id, res);
  if (parentCategory === false) return;
  const existingCategory = await Category.findById(req.params.id).select('parentCategory').lean();
  if (!existingCategory) return res.status(404).json({ message: 'Category not found.' });
  if (existingCategory.parentCategory && !parentCategory) {
    if (await Category.exists({ parentCategory: req.params.id })) return res.status(409).json({ message: 'This subcategory contains children and cannot be converted into a main category.' });
    if (await Product.exists({ active: true, subcategory: req.params.id })) return res.status(409).json({ message: 'This subcategory is assigned to active products. Move those products before converting it into a main category.' });
  }
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, { ...payload, parentCategory, slug: toSlug(payload.slug || payload.name) }, { new: true, runValidators: true }).populate('parentCategory', 'name slug');
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    return res.json({ category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A category with this URL slug already exists.' });
    throw error;
  }
}

export async function restoreAdminCategory(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid category ID.' });
  const category = await Category.findByIdAndUpdate(req.params.id, { active: true }, { new: true, runValidators: true });
  if (!category) return res.status(404).json({ message: 'Category not found.' });
  return res.json({ category, message: 'Category restored.' });
}

export async function archiveAdminCategory(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid category ID.' });
  const hasChildren = await Category.exists({ parentCategory: req.params.id, active: true });
  if (hasChildren) return res.status(409).json({ message: 'Archive the active subcategories first.' });
  const productUsage = await Product.exists({ $or: [{ category: req.params.id }, { subcategory: req.params.id }], active: true });
  if (productUsage) return res.status(409).json({ message: 'Move or archive the active products in this category before archiving it.' });
  const category = await Category.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!category) return res.status(404).json({ message: 'Category not found.' });
  return res.json({ category, message: 'Category archived.' });
}

export async function createCloudinarySignature(_req, res) {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) return res.status(503).json({ message: 'Cloudinary is not configured. Add its cloud name, API key, and API secret to server/.env.' });
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = (process.env.CLOUDINARY_UPLOAD_FOLDER || 'noor/products').replace(/^\/+|\/+$/g, '');
  const params = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto.createHash('sha1').update(`${params}${apiSecret}`).digest('hex');
  return res.json({ cloudName, apiKey, timestamp, folder, signature });
}
