import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { presentProduct } from '../utils/presentProduct.js';

export async function listCategories(_req, res) {
  const categories = await Category.find({ active: true }).populate('parentCategory', 'name slug').sort({ name: 1 }).lean();
  const roots = categories.filter((category) => !category.parentCategory);
  const children = categories.filter((category) => category.parentCategory);
  const grouped = roots.map((category) => ({
    ...category,
    subcategories: children.filter((child) => String(child.parentCategory?._id || child.parentCategory) === String(category._id)),
  }));
  return res.json({ categories: grouped, flatCategories: categories });
}

export async function listProducts(req, res) {
  const { category, subcategory, search, page = '1', limit = '12', sort = 'featured' } = req.query;
  const safeLimit = Math.min(48, Math.max(1, Number.parseInt(limit, 10) || 12));
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const filter = { active: true };
  let selectedCategory = null;
  if (category) {
    selectedCategory = await Category.findOne({ slug: String(category).toLowerCase(), active: true }).select('_id parentCategory').lean();
    if (!selectedCategory) return res.json({ products: [], page: safePage, pages: 0, total: 0 });
    if (selectedCategory.parentCategory) filter.subcategory = selectedCategory._id;
    else filter.category = selectedCategory._id;
  }
  if (subcategory) {
    const parentId = selectedCategory && !selectedCategory.parentCategory ? selectedCategory._id : undefined;
    const childFilter = { slug: String(subcategory).toLowerCase(), active: true, parentCategory: { $ne: null } };
    if (parentId) childFilter.parentCategory = parentId;
    const child = await Category.findOne(childFilter).select('_id').lean();
    if (!child) return res.json({ products: [], page: safePage, pages: 0, total: 0 });
    filter.subcategory = child._id;
  }
  if (search && String(search).trim()) filter.$text = { $search: String(search).trim().slice(0, 100) };
  const sortBy = sort === 'price-low' ? { price: 1 } : sort === 'price-high' ? { price: -1 } : sort === 'newest' ? { createdAt: -1 } : { featured: -1, trendingOrder: 1, createdAt: -1 };
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug imageUrl').populate('subcategory', 'name slug').sort(sortBy).skip((safePage - 1) * safeLimit).limit(safeLimit).lean(),
    Product.countDocuments(filter),
  ]);
  return res.json({ products: products.map(presentProduct), page: safePage, pages: Math.ceil(total / safeLimit), total });
}

export async function getProductBySlug(req, res) {
  const product = await Product.findOne({ slug: String(req.params.slug).toLowerCase(), active: true }).populate('category', 'name slug imageUrl').populate('subcategory', 'name slug').lean();
  if (!product) return res.status(404).json({ message: 'This product could not be found.' });
  return res.json({ product: presentProduct(product) });
}
