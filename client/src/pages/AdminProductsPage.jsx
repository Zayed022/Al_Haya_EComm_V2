import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Archive,
  CheckCircle2,
  FolderPlus,
  ImagePlus,
  Layers3,
  LoaderCircle,
  Mail,
  Package,
  PackageCheck,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Ruler,
  Save,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';

const imageLabels = ['Front view', 'Back view', 'Left side', 'Right side', 'Fabric detail'];

const blankImage = () => ({ url: '', publicId: '', alt: '' });

const blankVariant = (defaults = {}) => ({
  _id: undefined,
  sku: '',
  bust: '',
  length: '',
  legacySize: '',
  stock: 0,
  ...defaults,
});

const blankColorGroup = (color = 'Black') => ({
  color,
  images: Array.from({ length: 5 }, blankImage),
  variants: [blankVariant({ stock: 10 })],
});

const blankProduct = () => ({
  name: '',
  slug: '',
  category: '',
  subcategory: '',
  description: '',
  details: '',
  fabricsText: '',
  price: '',
  compareAtPrice: '',
  badge: '',
  featured: false,
  trending: false,
  trendingOrder: 100,
  active: true,
  mainImage: blankImage(),
  galleryImages: Array.from({ length: 4 }, blankImage),
  colorGroups: [blankColorGroup()],
});

const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function getParentCategoryId(category) {
  return String(category?.parentCategory?._id || category?.parentCategory || '');
}

/**
 * Converts existing catalogue data into the colour-first editor model.
 * It also reads older variant-level images so that legacy products remain editable.
 */
function groupsFromProduct(product) {
  const savedGroups = Array.isArray(product.colorGalleries) ? product.colorGalleries : [];
  const variants = Array.isArray(product.variants) ? product.variants : [];

  const variantColours = variants
    .map((variant) => String(variant.color || '').trim())
    .filter(Boolean);

  const colourNames = [
    ...new Set([
      ...savedGroups.map((group) => String(group.color || '').trim()),
      ...variantColours,
    ]),
  ].filter(Boolean);

  const names = colourNames.length ? colourNames : ['Black'];

  return names.map((color) => {
    const savedGroup = savedGroups.find(
      (group) => String(group.color || '').trim().toLowerCase() === color.toLowerCase(),
    );

    const colourVariants = variants.filter(
      (variant) => String(variant.color || '').trim().toLowerCase() === color.toLowerCase(),
    );

    const legacyImages =
      colourVariants.find((variant) => Array.isArray(variant.images) && variant.images.length)?.images
      || (colourVariants.find((variant) => variant.image?.url)?.image
        ? [colourVariants.find((variant) => variant.image?.url).image]
        : []);

    const images = savedGroup?.images?.length ? savedGroup.images : legacyImages;

    const measurementRows = colourVariants.length
      ? colourVariants.map((variant) => ({
          _id: variant._id,
          sku: variant.sku || '',
          bust: variant.bust || '',
          length: variant.length || '',
          legacySize: variant.size || '',
          stock: Math.max(0, Number(variant.stock) || 0),
        }))
      : [blankVariant({ stock: 0 })];

    return {
      color,
      images: Array.from({ length: 5 }, (_, index) =>
        images[index] ? { ...images[index] } : blankImage(),
      ),
      variants: measurementRows,
    };
  });
}

export default function AdminProductsPage() {
  const location = useLocation();

  const [tab, setTab] = useState(location.hash === '#categories' ? 'categories' : 'products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(blankProduct);
  const [editingId, setEditingId] = useState('');
  const [newColorName, setNewColorName] = useState('');

  const [categoryForm, setCategoryForm] = useState({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
  });
  const [categoryEditingId, setCategoryEditingId] = useState('');
  const [categorySearch, setCategorySearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [productResult, categoryResult] = await Promise.all([
        apiRequest('/admin/products?limit=100'),
        apiRequest('/admin/categories'),
      ]);

      setProducts(productResult.products || []);
      setCategories(categoryResult.categories || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (location.hash === '#categories') setTab('categories');
  }, [location.hash]);

  const mainCategories = useMemo(
    () => categories.filter((category) => !category.parentCategory),
    [categories],
  );

  const activeMainCategories = useMemo(
    () => mainCategories.filter((category) => category.active),
    [mainCategories],
  );

  const activeSubcategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.active && getParentCategoryId(category) === String(form.category),
      ),
    [categories, form.category],
  );

  const categoryChildren = useMemo(
    () => categories.filter((category) => category.parentCategory),
    [categories],
  );

  const filteredMainCategories = useMemo(() => {
    const search = categorySearch.trim().toLowerCase();

    return mainCategories.filter((category) => {
      const children = categoryChildren.filter(
        (child) => getParentCategoryId(child) === String(category._id),
      );

      const haystack = [
        category.name,
        category.slug,
        category.description,
        ...children.flatMap((child) => [child.name, child.slug]),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(search);
    });
  }, [mainCategories, categoryChildren, categorySearch]);

  const categoryStats = useMemo(
    () => ({
      main: mainCategories.length,
      active: mainCategories.filter((item) => item.active).length,
      sub: categoryChildren.length,
      archived: categories.filter((item) => !item.active).length,
    }),
    [mainCategories, categoryChildren, categories],
  );

  function resetForm() {
    setForm({ ...blankProduct(), category: activeMainCategories[0]?._id || '' });
    setEditingId('');
    setNewColorName('');
    setShowForm(false);
    setError('');
  }

  function startCreate() {
    setForm({ ...blankProduct(), category: activeMainCategories[0]?._id || '' });
    setEditingId('');
    setNewColorName('');
    setShowForm(true);
    setError('');
    setMessage('');
  }

  function startEdit(product) {
    setForm({
      name: product.name || '',
      slug: product.slug || '',
      category: product.category?._id || product.category || '',
      subcategory: product.subcategory?._id || product.subcategory || '',
      description: product.description || '',
      details: product.details || '',
      fabricsText: (product.fabrics || []).join(', '),
      price: String(product.price ?? ''),
      compareAtPrice: product.compareAtPrice == null ? '' : String(product.compareAtPrice),
      badge: product.badge || '',
      featured: Boolean(product.featured),
      trending: Boolean(product.trending),
      trendingOrder: String(product.trendingOrder ?? 100),
      active: Boolean(product.active),
      mainImage: product.mainImage?.url ? { ...product.mainImage } : blankImage(),
      galleryImages: Array.from({ length: 4 }, (_, index) =>
        product.galleryImages?.[index] ? { ...product.galleryImages[index] } : blankImage(),
      ),
      colorGroups: groupsFromProduct(product),
    });

    setEditingId(product._id);
    setNewColorName('');
    setShowForm(true);
    setTab('products');
    setError('');
    setMessage('');
  }

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'category' ? { subcategory: '' } : {}),
    }));

    if (field === 'name' && !editingId) {
      setForm((current) => ({
        ...current,
        name: value,
        slug: current.slug || slugify(value),
      }));
    }
  }

  function updateBaseImage(slot, value, index) {
    setForm((current) =>
      slot === 'mainImage'
        ? { ...current, mainImage: { ...current.mainImage, ...value } }
        : {
            ...current,
            galleryImages: current.galleryImages.map((image, imageIndex) =>
              imageIndex === index ? { ...image, ...value } : image,
            ),
          },
    );
  }

  function updateColorGroup(groupIndex, field, value) {
    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.map((group, index) =>
        index === groupIndex ? { ...group, [field]: value } : group,
      ),
    }));
  }

  function updateColorImage(groupIndex, imageIndex, value) {
    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.map((group, index) =>
        index === groupIndex
          ? {
              ...group,
              images: group.images.map((image, photoIndex) =>
                photoIndex === imageIndex ? { ...image, ...value } : image,
              ),
            }
          : group,
      ),
    }));
  }

  function updateColorVariant(groupIndex, variantIndex, field, value) {
    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.map((group, colorIndex) =>
        colorIndex === groupIndex
          ? {
              ...group,
              variants: group.variants.map((variant, rowIndex) => {
                if (rowIndex !== variantIndex) return variant;

                return {
                  ...variant,
                  [field]: field === 'stock' ? Math.max(0, Number(value) || 0) : value,
                  ...(field === 'bust' || field === 'length' ? { legacySize: '' } : {}),
                };
              }),
            }
          : group,
      ),
    }));
  }

  async function uploadWithCloudinary(file, fieldKey, onSuccess, altText) {
    if (!file) return;

    setUploadingField(fieldKey);
    setError('');

    try {
      const signature = await apiRequest('/admin/media/signature', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const data = new FormData();
      data.append('file', file);
      data.append('api_key', signature.apiKey);
      data.append('timestamp', String(signature.timestamp));
      data.append('folder', signature.folder);
      data.append('signature', signature.signature);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`,
        { method: 'POST', body: data },
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error?.message || 'Cloudinary could not upload this image.');
      }

      onSuccess({
        url: result.secure_url,
        publicId: result.public_id,
        alt: altText,
      });

      setMessage('Image uploaded securely to Cloudinary.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploadingField('');
    }
  }

  function uploadBaseImage(file, slot, index) {
    const imageLabel = slot === 'mainImage' ? 'main product image' : `product detail image ${index + 1}`;
    return uploadWithCloudinary(
      file,
      `${slot}-${index}`,
      (value) => updateBaseImage(slot, value, index),
      `${form.name || 'Product'} ${imageLabel}`,
    );
  }

  function uploadColorImage(file, groupIndex, imageIndex) {
    const group = form.colorGroups[groupIndex];
    const color = group?.color || 'Product colour';

    return uploadWithCloudinary(
      file,
      `color-${groupIndex}-${imageIndex}`,
      (value) => updateColorImage(groupIndex, imageIndex, value),
      `${form.name || 'Product'} ${color} ${imageLabels[imageIndex]}`,
    );
  }

  function addColor() {
    const color = newColorName.trim();

    if (!color) {
      setError('Enter a colour name before adding it.');
      return;
    }

    if (form.colorGroups.some((group) => group.color.trim().toLowerCase() === color.toLowerCase())) {
      setError(`The colour "${color}" already exists in this article.`);
      return;
    }

    if (form.colorGroups.length >= 20) {
      setError('A product can have up to 20 colour galleries.');
      return;
    }

    const sourceVariants = form.colorGroups[0]?.variants || [];

    const variants = sourceVariants.length
      ? sourceVariants.map((variant) =>
          blankVariant({
            bust: variant.bust || '',
            length: variant.length || '',
            legacySize: variant.legacySize || '',
            stock: 0,
          }),
        )
      : [blankVariant({ stock: 0 })];

    setForm((current) => ({
      ...current,
      colorGroups: [
        ...current.colorGroups,
        {
          color,
          images: Array.from({ length: 5 }, blankImage),
          variants,
        },
      ],
    }));

    setNewColorName('');
    setError('');
    setMessage(
      `${color} added. Its measurement rows are copied for convenience; upload this colour's five photos and enter its stock.`,
    );
  }

  function addMeasurement(groupIndex) {
    const totalVariants = form.colorGroups.reduce((total, group) => total + group.variants.length, 0);

    if (totalVariants >= 100) {
      setError('A product can have up to 100 stock options.');
      return;
    }

    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.map((group, index) =>
        index === groupIndex
          ? { ...group, variants: [...group.variants, blankVariant({ stock: 0 })] }
          : group,
      ),
    }));
  }

  function removeColor(groupIndex) {
    if (form.colorGroups.length <= 1) return;

    const color = form.colorGroups[groupIndex].color;

    if (!window.confirm(`Remove ${color} and all its photos and stock options from this article?`)) {
      return;
    }

    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.filter((_, index) => index !== groupIndex),
    }));
    setError('');
    setMessage(`${color} removed from this article. Changes take effect when you save.`);
  }

  function removeMeasurement(groupIndex, variantIndex) {
    setForm((current) => ({
      ...current,
      colorGroups: current.colorGroups.map((group, index) =>
        index === groupIndex
          ? { ...group, variants: group.variants.filter((_, rowIndex) => rowIndex !== variantIndex) }
          : group,
      ),
    }));
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);

    if (!form.mainImage.url || form.galleryImages.some((image) => !image.url)) {
      setError('Upload one main product image and all four supporting product images.');
      setSaving(false);
      return;
    }

    if (!form.category) {
      setError('Create or select a main category first.');
      setSaving(false);
      return;
    }

    if (!form.colorGroups.length || form.colorGroups.length > 20) {
      setError('Add at least one colour and no more than 20 colour galleries.');
      setSaving(false);
      return;
    }

    const normalizedColors = form.colorGroups.map((group) => group.color.trim().toLowerCase());
    if (normalizedColors.some((color) => !color)) {
      setError('Every colour group needs a colour name.');
      setSaving(false);
      return;
    }

    if (new Set(normalizedColors).size !== normalizedColors.length) {
      setError('Each colour name must be unique within this article.');
      setSaving(false);
      return;
    }

    const missingColorPhotos = form.colorGroups.find(
      (group) => group.images.filter((image) => image?.url).length !== 5,
    );

    if (missingColorPhotos) {
      setError(`Upload all five photos for ${missingColorPhotos.color}: front, back, left, right and fabric detail.`);
      setSaving(false);
      return;
    }

    const emptyColorVariants = form.colorGroups.find((group) => !group.variants.length);
    if (emptyColorVariants) {
      setError(`Add at least one bust/length stock option for ${emptyColorVariants.color}.`);
      setSaving(false);
      return;
    }

    const variantsWithColor = form.colorGroups.flatMap((group) =>
      group.variants.map((variant) => ({ color: group.color.trim(), variant })),
    );

    if (variantsWithColor.length > 100) {
      setError('A product can have up to 100 stock options.');
      setSaving(false);
      return;
    }

    const incompleteMeasurement = variantsWithColor.find(
      ({ variant }) => Boolean(variant.bust) !== Boolean(variant.length),
    );

    if (incompleteMeasurement) {
      setError(
        `Enter both bust and length for ${incompleteMeasurement.color}, or leave both blank for a one-size item.`,
      );
      setSaving(false);
      return;
    }

    const measurementKeys = new Set();
    const duplicateMeasurement = variantsWithColor.find(({ color, variant }) => {
      const key = `${color.toLowerCase()}|${variant.bust.trim()}|${variant.length.trim()}`;
      if (measurementKeys.has(key)) return true;
      measurementKeys.add(key);
      return false;
    });

    if (duplicateMeasurement) {
      setError(
        `The ${duplicateMeasurement.color} colour has duplicate bust/length combinations. Each stock option must be unique.`,
      );
      setSaving(false);
      return;
    }

    const variants = form.colorGroups.flatMap((group, colorIndex) =>
      group.variants.map((variant, variantIndex) => ({
        _id: variant._id,
        sku: String(
          variant.sku || `${form.slug || 'NOOR'}-${colorIndex + 1}-${variantIndex + 1}`,
        )
          .toUpperCase()
          .replace(/[^A-Z0-9-]/g, '-'),
        size: variant.legacySize || '',
        bust: String(variant.bust || '').trim(),
        length: String(variant.length || '').trim(),
        color: group.color.trim(),
        stock: Math.max(0, Number(variant.stock) || 0),
      })),
    );

    const payload = {
      name: form.name,
      slug: form.slug,
      category: form.category,
      subcategory: form.subcategory || '',
      description: form.description,
      details: form.details,
      fabrics: [...new Set(form.fabricsText.split(',').map((value) => value.trim()).filter(Boolean))].slice(0, 12),
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice === '' ? null : Number(form.compareAtPrice),
      badge: form.badge,
      featured: form.featured,
      trending: form.trending,
      trendingOrder: Number(form.trendingOrder) || 100,
      active: form.active,
      mainImage: {
        ...form.mainImage,
        alt: form.mainImage.alt || `${form.name} main product image`,
      },
      galleryImages: form.galleryImages.map((image, index) => ({
        ...image,
        alt: image.alt || `${form.name} gallery image ${index + 1}`,
      })),
      colorGalleries: form.colorGroups.map((group) => ({
        color: group.color.trim(),
        images: group.images.map((image, index) => ({
          ...image,
          alt: image.alt || `${form.name} ${group.color} ${imageLabels[index]}`,
        })),
      })),
      variants,
    };

    try {
      const result = await apiRequest(
        editingId ? `/admin/products/${editingId}` : '/admin/products',
        {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );

      setMessage(
        `${result.product?.name || form.name} saved with its colour-specific galleries and stock options.`,
      );
      setShowForm(false);
      setEditingId('');
      await loadData();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function archiveProduct(product) {
    if (!window.confirm(`Archive “${product.name}”? It will no longer appear in the storefront.`)) {
      return;
    }

    setError('');
    setMessage('');

    try {
      await apiRequest(`/admin/products/${product._id}`, { method: 'DELETE' });
      setMessage(`${product.name} archived.`);
      await loadData();
    } catch (archiveError) {
      setError(archiveError.message);
    }
  }

  async function uploadCategoryImage(file) {
    if (!file) return;

    setUploadingField('category-image');
    setError('');

    try {
      const signature = await apiRequest('/admin/media/signature', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const data = new FormData();
      data.append('file', file);
      data.append('api_key', signature.apiKey);
      data.append('timestamp', String(signature.timestamp));
      data.append('folder', signature.folder);
      data.append('signature', signature.signature);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`,
        { method: 'POST', body: data },
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error?.message || 'Cloudinary could not upload this category image.');
      }

      setCategoryForm((current) => ({ ...current, imageUrl: result.secure_url }));
      setMessage('Category image uploaded securely to Cloudinary.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploadingField('');
    }
  }

  function editCategory(category) {
    setCategoryEditingId(category._id);
    setCategoryForm({
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      imageUrl: category.imageUrl || '',
    });
    setError('');
    setMessage('');
    setTab('categories');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetCategoryForm() {
    setCategoryEditingId('');
    setCategoryForm({ name: '', slug: '', description: '', imageUrl: '' });
  }

  async function createCategory(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await apiRequest(
        categoryEditingId ? `/admin/categories/${categoryEditingId}` : '/admin/categories',
        {
          method: categoryEditingId ? 'PUT' : 'POST',
          body: JSON.stringify(categoryForm),
        },
      );

      const action = categoryEditingId ? 'updated' : 'created';
      resetCategoryForm();
      setMessage(`Category ${action}.`);
      await loadData();
    } catch (categoryError) {
      setError(categoryError.message);
    }
  }

  async function archiveCategory(category) {
    if (!window.confirm(`Archive “${category.name}”?`)) return;

    try {
      await apiRequest(`/admin/categories/${category._id}`, { method: 'DELETE' });
      setMessage(`${category.name} archived.`);
      await loadData();
    } catch (categoryError) {
      setError(categoryError.message);
    }
  }

  async function restoreCategory(category) {
    try {
      await apiRequest(`/admin/categories/${category._id}/restore`, { method: 'PATCH' });
      setMessage(`${category.name} restored.`);
      await loadData();
    } catch (categoryError) {
      setError(categoryError.message);
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/" className="wordmark">NOOR<span>®</span></Link>
        <p className="admin-side-label">WORKSPACE</p>
        <Link className="admin-nav-item" to="/admin/dashboard">Overview</Link>
        <Link className="admin-nav-item active" to="/admin/products">Products & media</Link>
        <Link className="admin-nav-item" to="/admin/orders"><PackageCheck size={17}/> Orders</Link>
        <Link className="admin-nav-item" to="/admin/messages"><Mail size={17}/> Contact inbox</Link>
        <Link
          className="admin-nav-item"
          to="/admin/products#categories"
          onClick={() => setTab('categories')}
        >
          Categories
        </Link>
        <Link className="admin-nav-item" to="/">View storefront</Link>
        <div className="admin-user">
          <span>SA</span>
          <div><strong>Store admin</strong><small>Administrator</small></div>
        </div>
      </aside>

      <main className="admin-main admin-catalog-main">
        <header className="admin-topbar">
          <div>
            <p className="eyebrow">STORE MANAGEMENT</p>
            <h1>Catalogue & media</h1>
          </div>
          <div className="admin-topbar-actions">
            <Link to="/" className="view-store-link">View storefront <ArrowUpRight size={15}/></Link>
            <Link to="/admin/dashboard" className="admin-back-link"><ArrowLeft size={13}/> Overview</Link>
          </div>
        </header>

        <div className="admin-catalog-intro">
          <div>
            <p className="eyebrow">PRODUCT STORY, COLOUR BY COLOUR</p>
            <h2>Manage every <em>detail.</em></h2>
            <p>
              Enter an article's details once, then manage each colour's photography,
              bust/length options and stock independently.
            </p>
          </div>
          <span className="admin-catalog-count">
            <strong>{products.length}</strong>
            <small>CATALOGUE ITEMS</small>
          </span>
        </div>

        {(error || message) && (
          <div className={error ? 'admin-inline-alert error' : 'admin-inline-alert success'}>
            <span>{error || message}</span>
            <button
              type="button"
              onClick={() => { setError(''); setMessage(''); }}
              aria-label="Dismiss notice"
            >
              <X size={14}/>
            </button>
          </div>
        )}

        <div className="admin-catalog-toolbar">
          <div className="admin-tabs">
            <button
              type="button"
              className={tab === 'products' ? 'active' : ''}
              onClick={() => { setTab('products'); setShowForm(false); }}
            >
              Products <span>{products.length}</span>
            </button>
            <button
              type="button"
              className={tab === 'categories' ? 'active' : ''}
              onClick={() => { setTab('categories'); setShowForm(false); }}
            >
              Categories & subcategories <span>{categories.length}</span>
            </button>
          </div>

          {tab === 'products' && (
            <button className="admin-primary-button" type="button" onClick={startCreate}>
              <Plus size={15}/> Add product
            </button>
          )}
        </div>

        {loading ? (
          <div className="admin-catalog-loading"><LoaderCircle size={20}/> Loading catalogue…</div>
        ) : tab === 'products' ? (
          <>
            {showForm && (
              <form className="admin-product-form noor-product-editor" onSubmit={saveProduct}>
                <div className="admin-form-header noor-product-form-header">
                  <div>
                    <p className="eyebrow">{editingId ? 'EDIT ARTICLE' : 'NEW ARTICLE'}</p>
                    <h3>{editingId ? 'Refine the details.' : 'Add a new piece.'}</h3>
                    <p>Product details are shared by every colour and measurement option.</p>
                  </div>
                  <button
                    type="button"
                    className="admin-icon-close"
                    onClick={resetForm}
                    aria-label="Close product form"
                  >
                    <X size={17}/>
                  </button>
                </div>

                <section className="noor-product-section">
                  <div className="noor-section-heading">
                    <span className="noor-section-index">01</span>
                    <div>
                      <p className="eyebrow">ARTICLE INFORMATION</p>
                      <h4>Product details</h4>
                      <p>Enter this information once. It applies to all colours and stock options.</p>
                    </div>
                  </div>

                  <div className="admin-form-grid noor-product-fields">
                    <AdminField
                      label="Article / product name"
                      value={form.name}
                      onChange={(value) => updateForm('name', value)}
                      required
                      placeholder="e.g. Premium Nida Open Abaya"
                    />
                    <AdminField
                      label="URL slug"
                      value={form.slug}
                      onChange={(value) => updateForm('slug', value)}
                      required
                      placeholder="premium-nida-open-abaya"
                    />

                    <label className="admin-field">
                      <span>Main category</span>
                      <select
                        value={form.category}
                        onChange={(event) => updateForm('category', event.target.value)}
                        required
                      >
                        <option value="">Select main category</option>
                        {activeMainCategories.map((category) => (
                          <option key={category._id} value={category._id}>{category.name}</option>
                        ))}
                      </select>
                    </label>

                    <label className="admin-field">
                      <span>Subcategory <small>Optional</small></span>
                      <select
                        value={form.subcategory}
                        onChange={(event) => updateForm('subcategory', event.target.value)}
                        disabled={!form.category || activeSubcategories.length === 0}
                      >
                        <option value="">No subcategory</option>
                        {activeSubcategories.map((category) => (
                          <option key={category._id} value={category._id}>{category.name}</option>
                        ))}
                      </select>
                    </label>

                    <AdminField
                      label="Selling price (₹)"
                      type="number"
                      value={form.price}
                      onChange={(value) => updateForm('price', value)}
                      required
                      min="0"
                      placeholder="0.00"
                    />
                    <AdminField
                      label="Compare-at price (₹) · optional"
                      type="number"
                      value={form.compareAtPrice}
                      onChange={(value) => updateForm('compareAtPrice', value)}
                      min="0"
                      placeholder="Original / MRP"
                    />
                    <AdminField
                      label="Product badge · optional"
                      value={form.badge}
                      onChange={(value) => updateForm('badge', value)}
                      placeholder="Bestseller / New arrival"
                    />
                    <AdminField
                      label="Fabric composition · comma separated"
                      value={form.fabricsText}
                      onChange={(value) => updateForm('fabricsText', value)}
                      placeholder="Nida, Korean Nida, Chiffon"
                    />
                    <AdminField
                      label="Trending display priority · lower first"
                      type="number"
                      min="0"
                      value={form.trendingOrder}
                      onChange={(value) => updateForm('trendingOrder', value)}
                    />
                    <AdminField
                      label="Short description"
                      value={form.description}
                      onChange={(value) => updateForm('description', value)}
                      wide
                      required
                      placeholder="Describe the article, fit and key design details…"
                    />
                    <AdminField
                      label="Product details / care instructions"
                      value={form.details}
                      onChange={(value) => updateForm('details', value)}
                      wide
                      placeholder="Add fabric care, finishing or other product information…"
                    />

                    <div className="admin-form-checks noor-product-flags">
                      <label>
                        <input
                          type="checkbox"
                          checked={form.featured}
                          onChange={(event) => updateForm('featured', event.target.checked)}
                        />
                        Feature on homepage
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={form.trending}
                          onChange={(event) => updateForm('trending', event.target.checked)}
                        />
                        Show in Trending
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={form.active}
                          onChange={(event) => updateForm('active', event.target.checked)}
                        />
                        Active in storefront
                      </label>
                    </div>
                  </div>
                </section>

                <section className="admin-image-editor noor-base-media">
                  <div className="admin-image-editor-heading">
                    <div>
                      <p className="eyebrow">ARTICLE PHOTOGRAPHY</p>
                      <h4>Base product images</h4>
                      <p className="admin-variant-image-guidance">
                        Add the main product image and four supporting images. These are the
                        article-level photographs shared across its colour options.
                      </p>
                    </div>
                    <span>
                      {[form.mainImage, ...form.galleryImages].filter((image) => image.url).length}/5 ready
                    </span>
                  </div>

                  <AdminImageField
                    title="Main product image"
                    description="Primary image used across catalogue listings."
                    image={form.mainImage}
                    busy={uploadingField === 'mainImage-0'}
                    onChange={(value) => updateBaseImage('mainImage', value)}
                    onUpload={(file) => uploadBaseImage(file, 'mainImage', 0)}
                  />

                  <div className="admin-gallery-editor noor-base-gallery">
                    {form.galleryImages.map((image, index) => (
                      <AdminImageField
                        key={index}
                        title={`Supporting image ${index + 1}`}
                        description={`Article view ${index + 1}`}
                        image={image}
                        busy={uploadingField === `galleryImages-${index}`}
                        onChange={(value) => updateBaseImage('galleryImages', value, index)}
                        onUpload={(file) => uploadBaseImage(file, 'galleryImages', index)}
                      />
                    ))}
                  </div>
                </section>

                <section className="admin-variants-editor noor-variant-manager">
                  <div className="admin-image-editor-heading noor-variant-manager-heading">
                    <div>
                      <p className="eyebrow">COLOURWAYS & INVENTORY</p>
                      <h4>Colours, photos & size options</h4>
                      <p className="admin-variant-image-guidance">
                        Each colour has its own five-photo gallery and its own bust/length stock
                        rows. Adding a colour does not duplicate the article details above.
                      </p>
                    </div>
                    <div className="noor-colour-add">
                      <input
                        type="text"
                        value={newColorName}
                        onChange={(event) => setNewColorName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            addColor();
                          }
                        }}
                        placeholder="Enter colour name"
                        aria-label="New colour name"
                      />
                      <button type="button" className="admin-add-variant noor-add-colour-button" onClick={addColor}>
                        <Plus size={14}/> Add colour
                      </button>
                    </div>
                  </div>

                  <div className="noor-colour-workflow-note">
                    <span><Layers3 size={16}/></span>
                    <p>
                      <strong>One article · multiple colourways.</strong>
                      Add each colour once, upload its five images, then maintain only the
                      measurements, SKU and stock for that colour.
                    </p>
                  </div>

                  {form.colorGroups.map((group, groupIndex) => {
                    const uploadedCount = group.images.filter((image) => image?.url).length;
                    const uploadKeys = group.images.map((_, imageIndex) => `color-${groupIndex}-${imageIndex}`);

                    return (
                      <section className="noor-color-group" key={groupIndex}>
                        <header className="noor-color-group-header">
                          <div className="noor-color-group-title">
                            <span className="noor-color-index">
                              COLOUR {String(groupIndex + 1).padStart(2, '0')}
                            </span>
                            <strong>{group.color || `Colour ${groupIndex + 1}`}</strong>
                          </div>

                          <label className="noor-colour-name-field">
                            <span>Colour name</span>
                            <input
                              value={group.color}
                              onChange={(event) => updateColorGroup(groupIndex, 'color', event.target.value)}
                              required
                              placeholder="e.g. Mocha, Olive, Burgundy"
                            />
                          </label>

                          <div className="noor-color-group-meta">
                            <span className="noor-count-pill">
                              <ImagePlus size={13}/> {uploadedCount}/5 photos
                            </span>
                            <span className="noor-count-pill">
                              <Ruler size={13}/> {group.variants.length} size option(s)
                            </span>
                          </div>

                          <button
                            type="button"
                            className="noor-remove-colour-button"
                            onClick={() => removeColor(groupIndex)}
                            disabled={form.colorGroups.length <= 1 || uploadingField.startsWith('color-')}
                            aria-label={`Remove ${group.color} colour`}
                            title="Remove colour"
                          >
                            <Trash2 size={14}/> Remove colour
                          </button>
                        </header>

                        <div className="noor-color-gallery">
                          <div className="noor-color-gallery-heading">
                            <div>
                              <strong>{group.color || 'Colour'} photography</strong>
                              <span>Upload five separate views for this colour. These images change with the colour selected on the product page.</span>
                            </div>
                            <small>{uploadedCount === 5 ? '5 / 5 COMPLETE' : `${5 - uploadedCount} PHOTO(S) REQUIRED`}</small>
                          </div>

                          <div className="noor-color-gallery-grid">
                            {imageLabels.map((label, imageIndex) => {
                              const image = group.images?.[imageIndex] || blankImage();
                              const uploadKey = uploadKeys[imageIndex];
                              const busy = uploadingField === uploadKey;

                              return (
                                <label className="noor-gallery-slot" key={uploadKey}>
                                  <span className="noor-gallery-slot-media">
                                    {image.url ? (
                                      <img src={image.url} alt={image.alt || `${group.color} ${label}`} />
                                    ) : (
                                      <span className="noor-gallery-slot-empty">
                                        {busy ? <LoaderCircle size={20}/> : <ImagePlus size={20}/>}
                                        <strong>{busy ? 'Uploading photo' : 'Photo required'}</strong>
                                        <span>{label}</span>
                                      </span>
                                    )}
                                    {busy && (
                                      <span className="noor-gallery-uploading">
                                        <LoaderCircle size={15}/> Uploading to Cloudinary…
                                      </span>
                                    )}
                                  </span>

                                  <span className="noor-gallery-slot-info">
                                    <span className="noor-gallery-slot-number">
                                      PHOTO {String(imageIndex + 1).padStart(2, '0')} / 05
                                    </span>
                                    <strong>{label}</strong>
                                  </span>

                                  <span className="noor-gallery-slot-actions">
                                    <span className="noor-gallery-upload-button">
                                      <UploadCloud size={13}/>
                                      {image.url ? 'Replace photo' : 'Upload photo'}
                                    </span>
                                  </span>

                                  <input
                                    className="noor-gallery-file-input"
                                    type="file"
                                    accept="image/*"
                                    onChange={(event) => {
                                      uploadColorImage(event.target.files?.[0], groupIndex, imageIndex);
                                      event.target.value = '';
                                    }}
                                    aria-label={`Upload ${label} for ${group.color}`}
                                  />
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        <div className="noor-measurement-section">
                          <div className="noor-measurement-heading">
                            <div>
                              <Ruler size={17}/>
                              <div>
                                <strong>Measurements & stock</strong>
                                <span>Only this colour's options are listed here. Other colours keep their own stock.</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="admin-add-variant"
                              onClick={() => addMeasurement(groupIndex)}
                              disabled={form.colorGroups.reduce((total, item) => total + item.variants.length, 0) >= 100}
                            >
                              <Plus size={13}/> Add size
                            </button>
                          </div>

                          <div className="noor-measurement-table">
                            <div className="noor-measurement-labels">
                              <span>Bust (inches)</span>
                              <span>Length (inches)</span>
                              <span>SKU</span>
                              <span>Stock units</span>
                              <span aria-hidden="true"/>
                            </div>

                            {group.variants.map((variant, variantIndex) => (
                              <div
                                className="noor-measurement-row"
                                key={variant._id || `${groupIndex}-${variantIndex}`}
                              >
                                <label className="noor-measurement-cell">
                                  <span>Bust (inches)</span>
                                  <input
                                    value={variant.bust}
                                    onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'bust', event.target.value)}
                                    placeholder="e.g. 40"
                                    aria-label={`${group.color} bust measurement`}
                                  />
                                </label>

                                <label className="noor-measurement-cell">
                                  <span>Length (inches)</span>
                                  <input
                                    value={variant.length}
                                    onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'length', event.target.value)}
                                    placeholder="e.g. 54"
                                    aria-label={`${group.color} length measurement`}
                                  />
                                </label>

                                <label className="noor-measurement-cell">
                                  <span>SKU</span>
                                  <input
                                    value={variant.sku}
                                    onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'sku', event.target.value)}
                                    placeholder="Auto-generated"
                                    aria-label={`${group.color} SKU`}
                                  />
                                </label>

                                <label className="noor-measurement-cell">
                                  <span>Stock units</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100000"
                                    value={variant.stock}
                                    onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'stock', event.target.value)}
                                    aria-label={`${group.color} stock units`}
                                    required
                                  />
                                </label>

                                <button
                                  type="button"
                                  className="noor-remove-measurement-button"
                                  onClick={() => removeMeasurement(groupIndex, variantIndex)}
                                  disabled={group.variants.length <= 1}
                                  aria-label={`Remove ${group.color} size option ${variantIndex + 1}`}
                                  title="Remove size option"
                                >
                                  <X size={14}/>
                                </button>

                                {variant.legacySize && (
                                  <small className="noor-legacy-size-note">
                                    Existing legacy size: <strong>{variant.legacySize}</strong>. It is retained unless you enter bust and length.
                                  </small>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </section>

                <div className="admin-form-actions noor-product-form-actions">
                  <button type="button" className="admin-secondary-button" onClick={resetForm}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="admin-primary-button"
                    disabled={saving || Boolean(uploadingField)}
                  >
                    {saving ? <LoaderCircle size={15}/> : <Save size={15}/>}
                    {saving ? 'Saving…' : editingId ? 'Save article' : 'Create article'}
                  </button>
                </div>
              </form>
            )}

            <div className="admin-catalog-table-wrap noor-product-table-wrap">
              <table className="admin-catalog-table">
                <thead>
                  <tr>
                    <th>PRODUCT</th>
                    <th>CATEGORY</th>
                    <th>PRICE</th>
                    <th>STOCK</th>
                    <th>COLOURS / PHOTOS</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product._id}>
                      <td>
                        <div className="admin-product-cell">
                          <img src={product.mainImage?.url || product.images?.[0]?.url} alt="" />
                          <div><strong>{product.name}</strong><small>/{product.slug}</small></div>
                        </div>
                      </td>
                      <td>
                        {product.category?.name || '—'}
                        <small className="admin-subcategory-cell">
                          {product.subcategory?.name || 'Main collection'}
                        </small>
                      </td>
                      <td>{formatCurrency(product.price)}</td>
                      <td><StockCell product={product}/></td>
                      <td>
                        <span className="noor-product-media-count">
                          {product.colorGalleries?.length || new Set(product.variants?.map((variant) => variant.color)).size} colour(s)
                        </span>
                        <small className="admin-subcategory-cell">
                          {(product.colorGalleries || []).reduce((total, group) => total + (group.images?.length || 0), 0)} colour photos
                        </small>
                      </td>
                      <td>
                        <span className={`admin-status-pill ${product.active ? 'live' : 'archived'}`}>
                          {product.active ? 'Live' : 'Archived'}
                        </span>
                        {product.trending && <small className="admin-trending-pill">Trending · #{product.trendingOrder}</small>}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button type="button" aria-label={`Edit ${product.name}`} onClick={() => startEdit(product)}>
                            <Pencil size={14}/>
                          </button>
                          {product.active && (
                            <button type="button" aria-label={`Archive ${product.name}`} onClick={() => archiveProduct(product)}>
                              <Trash2 size={14}/>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {products.length === 0 && (
                <div className="admin-catalog-empty">
                  <PackagePlus size={26}/>
                  <strong>No products yet.</strong>
                  <p>Add your first product to start filling the storefront.</p>
                  <button className="admin-primary-button" type="button" onClick={startCreate}>
                    <Plus size={14}/> Add product
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <section className="noor-category-workspace" id="categories">
            <header className="noor-category-intro">
              <div>
                <p className="eyebrow">COLLECTION ARCHITECTURE</p>
                <h2>Shape your <em>collections.</em></h2>
                <p>
                  Organise the NOOR catalogue into clear collections and subcollections.
                  Products inherit their place in this structure when they are created.
                </p>
              </div>
              <span className="noor-category-intro-mark">
                <Layers3 size={25}/><small>NOOR / CATALOGUE</small>
              </span>
            </header>

            <div className="noor-category-stats">
              <article>
                <span className="noor-category-stat-icon"><Layers3 size={17}/></span>
                <div><strong>{categoryStats.main}</strong><small>Main collections</small></div>
              </article>
              <article>
                <span className="noor-category-stat-icon"><CheckCircle2 size={17}/></span>
                <div><strong>{categoryStats.active}</strong><small>Active collections</small></div>
              </article>
              <article>
                <span className="noor-category-stat-icon"><FolderPlus size={17}/></span>
                <div><strong>{categoryStats.sub}</strong><small>Subcategories</small></div>
              </article>
              <article>
                <span className="noor-category-stat-icon muted"><Archive size={17}/></span>
                <div><strong>{categoryStats.archived}</strong><small>Archived items</small></div>
              </article>
            </div>

            <div className="noor-category-layout">
              <form onSubmit={createCategory} className="noor-category-form-card">
                <div className="noor-category-form-heading">
                  <span className="noor-category-form-icon"><FolderPlus size={18}/></span>
                  <div>
                    <p className="eyebrow">{categoryEditingId ? 'UPDATE COLLECTION' : 'BUILD YOUR CATALOGUE'}</p>
                    <h3>{categoryEditingId ? 'Edit collection' : 'Create a collection'}</h3>
                  </div>
                </div>
                <p className="noor-category-form-copy">
                  Start with a main category, then add subcategories to make browsing easier for customers.
                </p>
                <AdminField
                  label="Collection name"
                  value={categoryForm.name}
                  onChange={(value) =>
                    setCategoryForm((current) => ({
                      ...current,
                      name: value,
                      slug: current.slug || slugify(value),
                    }))
                  }
                  required
                  placeholder="e.g. Abayas"
                />
                <AdminField
                  label="URL slug"
                  value={categoryForm.slug}
                  onChange={(value) => setCategoryForm((current) => ({ ...current, slug: value }))}
                  placeholder="e.g. abayas"
                />
                <AdminField
                  label="Short description"
                  value={categoryForm.description}
                  onChange={(value) => setCategoryForm((current) => ({ ...current, description: value }))}
                  wide
                  placeholder="A short introduction to this collection…"
                />
                <AdminField
                  label="Collection image URL"
                  value={categoryForm.imageUrl}
                  onChange={(value) => setCategoryForm((current) => ({ ...current, imageUrl: value }))}
                  placeholder="https://…"
                />
                {categoryForm.imageUrl && (
                  <div className="noor-category-image-preview">
                    <img
                      src={categoryForm.imageUrl}
                      alt="Collection preview"
                      onError={(event) => { event.currentTarget.style.opacity = '0.2'; }}
                    />
                    <span>IMAGE PREVIEW</span>
                  </div>
                )}
                <label className="admin-upload-button category-upload-button">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      uploadCategoryImage(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                  {uploadingField === 'category-image' ? <LoaderCircle size={13}/> : <UploadCloud size={13}/>}
                  {uploadingField === 'category-image' ? 'Uploading category image…' : 'Upload category image to Cloudinary'}
                </label>
                <div className="noor-category-form-actions">
                  {categoryEditingId && (
                    <button type="button" className="admin-secondary-button" onClick={resetCategoryForm}>
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="admin-primary-button">
                    {categoryEditingId ? <Save size={15}/> : <Plus size={15}/>}
                    {categoryEditingId ? 'Save changes' : 'Create collection'}
                  </button>
                </div>
              </form>

              <div className="noor-category-library">
                <div className="noor-category-library-heading">
                  <div>
                    <p className="eyebrow">YOUR STORE STRUCTURE</p>
                    <h3>Collections & subcollections</h3>
                    <p>Manage visibility and keep your catalogue organised.</p>
                  </div>
                  <span className="noor-category-total">{categories.length} total</span>
                </div>

                <label className="noor-category-search">
                  <Search size={17}/>
                  <input
                    value={categorySearch}
                    onChange={(event) => setCategorySearch(event.target.value)}
                    placeholder="Search collections or subcategories…"
                  />
                  <kbd>{filteredMainCategories.length}</kbd>
                </label>

                {filteredMainCategories.length > 0 ? (
                  <div className="noor-category-tree">
                    {filteredMainCategories.map((category) => {
                      const children = categoryChildren.filter(
                        (child) => getParentCategoryId(child) === String(category._id),
                      );
                      const productCount = products.filter(
                        (product) => String(product.category?._id || product.category || '') === String(category._id),
                      ).length;

                      return (
                        <article
                          className={`noor-category-parent ${category.active ? '' : 'is-archived'}`}
                          key={category._id}
                        >
                          <div className="noor-category-parent-main">
                            <div className="noor-category-card-image">
                              {category.imageUrl ? (
                                <img
                                  src={category.imageUrl}
                                  alt=""
                                  loading="lazy"
                                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                />
                              ) : <Layers3 size={22}/>}
                            </div>

                            <div className="noor-category-parent-copy">
                              <div className="noor-category-title-line">
                                <strong>{category.name}</strong>
                                <span className={`admin-status-pill ${category.active ? 'live' : 'archived'}`}>
                                  {category.active ? 'Active' : 'Archived'}
                                </span>
                              </div>
                              <small>/{category.slug}</small>
                              <p>{category.description || 'A main NOOR collection.'}</p>
                              <div className="noor-category-microstats">
                                <span><FolderPlus size={12}/>{children.length} subcategories</span>
                                <span><Package size={12}/>{productCount} linked products</span>
                              </div>
                            </div>

                            <div className="noor-category-card-actions">
                              <button type="button" aria-label={`Edit ${category.name}`} onClick={() => editCategory(category)}>
                                <Pencil size={14}/>
                              </button>
                              {category.active ? (
                                <button type="button" aria-label={`Archive ${category.name}`} onClick={() => archiveCategory(category)}>
                                  <Archive size={14}/>
                                </button>
                              ) : (
                                <button type="button" aria-label={`Restore ${category.name}`} onClick={() => restoreCategory(category)}>
                                  <RotateCcw size={14}/>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="noor-subcategory-list">
                            <div className="noor-subcategory-heading">
                              <span>SUBCATEGORIES</span><span>{children.length}</span>
                            </div>
                            {children.length ? (
                              children.map((child) => (
                                <div
                                  className={`noor-subcategory-row ${child.active ? '' : 'is-archived'}`}
                                  key={child._id}
                                >
                                  <span className="noor-subcategory-branch"/>
                                  <div className="noor-subcategory-copy">
                                    <strong>{child.name}</strong><small>/{child.slug}</small>
                                  </div>
                                  <span className={`admin-status-pill ${child.active ? 'live' : 'archived'}`}>
                                    {child.active ? 'Active' : 'Archived'}
                                  </span>
                                  <div className="noor-category-card-actions compact">
                                    <button type="button" aria-label={`Edit ${child.name}`} onClick={() => editCategory(child)}>
                                      <Pencil size={13}/>
                                    </button>
                                    {child.active ? (
                                      <button type="button" aria-label={`Archive ${child.name}`} onClick={() => archiveCategory(child)}>
                                        <Archive size={13}/>
                                      </button>
                                    ) : (
                                      <button type="button" aria-label={`Restore ${child.name}`} onClick={() => restoreCategory(child)}>
                                        <RotateCcw size={13}/>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="noor-subcategory-empty">
                                No subcategories yet. Add one from the collection form.
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="noor-category-empty">
                    <Layers3 size={26}/>
                    <strong>{categorySearch ? 'No matching collections' : 'Your collections will appear here'}</strong>
                    <p>
                      {categorySearch
                        ? 'Try a different name or clear your search.'
                        : 'Create your first main category to begin organising the NOOR catalogue.'}
                    </p>
                    {categorySearch && (
                      <button type="button" className="admin-secondary-button" onClick={() => setCategorySearch('')}>
                        Clear search
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function AdminField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  wide = false,
  ...props
}) {
  const isLong = wide || label.toLowerCase().includes('description') || label.toLowerCase().includes('details');

  return (
    <label className={`admin-field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      {isLong ? (
        <textarea value={value} onChange={(event) => onChange(event.target.value)} required={required} {...props}/>
      ) : (
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} {...props}/>
      )}
    </label>
  );
}

function AdminImageField({ title, description, image, busy, onChange, onUpload }) {
  return (
    <div className="admin-image-field noor-base-image-field">
      <div className={`admin-image-preview ${image.url ? 'has-image' : ''}`}>
        {image.url ? (
          <img src={image.url} alt={image.alt || title}/>
        ) : (
          <span><ImagePlus size={20}/><small>IMAGE PREVIEW</small></span>
        )}
      </div>
      <div className="admin-image-controls">
        <div className="noor-image-title-row">
          <div>
            <strong>{title}</strong>
            {description && <small>{description}</small>}
          </div>
          {image.url && <span className="noor-image-ready"><CheckCircle2 size={13}/> Ready</span>}
        </div>
        <input
          type="url"
          value={image.url}
          onChange={(event) => onChange({ url: event.target.value, publicId: '', alt: image.alt })}
          placeholder="Paste an HTTPS image URL or upload to Cloudinary"
          aria-label={`${title} URL`}
        />
        <div className="admin-image-bottom">
          <label className="admin-upload-button">
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                onUpload(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            {busy ? <LoaderCircle size={13}/> : <UploadCloud size={13}/>}
            {busy ? 'Uploading…' : image.url ? 'Replace image' : 'Upload image'}
          </label>
          <input
            type="text"
            value={image.alt || ''}
            onChange={(event) => onChange({ alt: event.target.value })}
            placeholder="Image alt text"
            aria-label={`${title} alt text`}
          />
        </div>
      </div>
    </div>
  );
}

function StockCell({ product }) {
  const stock = Math.max(
    0,
    Number(
      product.stockCount
      ?? product.variants?.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0),
    ) || 0,
  );

  const state = stock === 0 ? 'out' : stock <= 5 ? 'low' : 'healthy';
  const label = state === 'out' ? 'Out of stock' : state === 'low' ? 'Low stock' : 'In stock';

  return (
    <div className="admin-stock-cell">
      <strong>{stock}</strong>
      <span className={`admin-stock-state ${state}`}>{label}</span>
    </div>
  );
}
