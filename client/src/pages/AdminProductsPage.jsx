import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ImagePlus, LoaderCircle, Mail, PackageCheck, PackagePlus, Pencil, Plus, RotateCcw, Save, Trash2, UploadCloud, X, Layers3, Ruler, Leaf, Search, FolderPlus, Package, Archive, CheckCircle2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';

const blankImage = () => ({ url: '', publicId: '', alt: '' });
const blankVariant = (defaults = {}) => ({ sku: '', bust: defaults.bust || '', length: defaults.length || '', stock: Number(defaults.stock ?? 0), ...defaults });
const blankColorGroup = (color = 'Black') => ({ color, images: Array.from({ length: 5 }, blankImage), variants: [blankVariant()] });
const blankProduct = () => ({ name: '', slug: '', category: '', subcategory: '', description: '', details: '', fabricsText: '', price: '', compareAtPrice: '', badge: '', featured: false, trending: false, trendingOrder: 100, active: true, mainImage: blankImage(), galleryImages: Array.from({ length: 4 }, blankImage), colorGroups: [blankColorGroup()] });
const imageLabels = ['Front view', 'Back view', 'Left side', 'Right side', 'Fabric detail'];
const slugify = (value) => String(value || '').toLowerCase().trim().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function groupsFromProduct(product) {
  const oldGroups = Array.isArray(product.colorGalleries) ? product.colorGalleries : [];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const colors = [...new Set(variants.map((variant) => String(variant.color || 'Classic').trim()))];
  const names = [...new Set([...oldGroups.map((group) => group.color), ...colors])].filter(Boolean);
  return (names.length ? names : ['Black']).map((color) => {
    const saved = oldGroups.find((group) => group.color?.toLowerCase() === color.toLowerCase());
    const colorVariants = variants.filter((variant) => String(variant.color || '').toLowerCase() === color.toLowerCase());
    const legacyGallery = colorVariants.find((variant) => variant.images?.length)?.images || colorVariants.find((variant) => variant.image?.url)?.images || [];
    const images = saved?.images?.length ? saved.images : legacyGallery;
    const variantRows = colorVariants.length ? colorVariants.map((variant) => ({
      _id: variant._id,
      sku: variant.sku || '',
      bust: variant.bust || '',
      length: variant.length || '',
      stock: Number(variant.stock) || 0,
      // Legacy sizes are shown in the measurement fields only if no explicit measurements exist.
      legacySize: variant.size || '',
    })) : [blankVariant()];
    return { color, images: Array.from({ length: 5 }, (_, index) => images[index] ? { ...images[index] } : blankImage()), variants: variantRows };
  });
}

export default function AdminProductsPage() {
  const location = useLocation();
  const [tab, setTab] = useState(location.hash === '#categories' ? 'categories' : 'products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(blankProduct);
  const [editingId, setEditingId] = useState('');
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '', description: '', imageUrl: '', parentCategory: '' });
  const [categoryEditingId, setCategoryEditingId] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [productResult, categoryResult] = await Promise.all([apiRequest('/admin/products?limit=100'), apiRequest('/admin/categories')]);
      setProducts(productResult.products || []); setCategories(categoryResult.categories || []);
    } catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { if (location.hash === '#categories') setTab('categories'); }, [location.hash]);

  const mainCategories = useMemo(() => categories.filter((category) => !category.parentCategory), [categories]);
  const activeMainCategories = useMemo(() => mainCategories.filter((category) => category.active), [mainCategories]);
  const activeSubcategories = useMemo(() => categories.filter((category) => category.active && String(category.parentCategory?._id || category.parentCategory || '') === String(form.category)), [categories, form.category]);
  const categoryChildren = useMemo(() => categories.filter((category) => category.parentCategory), [categories]);
  const filteredMainCategories = useMemo(() => mainCategories.filter((category) => {
    const children = categoryChildren.filter((child) => String(child.parentCategory?._id || child.parentCategory || '') === String(category._id));
    const haystack = [category.name, category.slug, category.description, ...children.flatMap((child) => [child.name, child.slug])].join(' ').toLowerCase();
    return haystack.includes(categorySearch.trim().toLowerCase());
  }), [mainCategories, categoryChildren, categorySearch]);
  const categoryStats = useMemo(() => ({
    main: mainCategories.length, active: mainCategories.filter((item) => item.active).length,
    sub: categoryChildren.length, archived: categories.filter((item) => !item.active).length,
  }), [mainCategories, categoryChildren, categories]);

  function resetForm() { setForm({ ...blankProduct(), category: activeMainCategories[0]?._id || '' }); setEditingId(''); setShowForm(false); setError(''); }
  function startCreate() { setForm({ ...blankProduct(), category: activeMainCategories[0]?._id || '' }); setEditingId(''); setShowForm(true); setError(''); setMessage(''); }
  function startEdit(product) {
    setForm({
      name: product.name || '', slug: product.slug || '', category: product.category?._id || product.category || '', subcategory: product.subcategory?._id || product.subcategory || '',
      description: product.description || '', details: product.details || '', fabricsText: (product.fabrics || []).join(', '), price: String(product.price ?? ''),
      compareAtPrice: product.compareAtPrice == null ? '' : String(product.compareAtPrice), badge: product.badge || '', featured: Boolean(product.featured),
      trending: Boolean(product.trending), trendingOrder: String(product.trendingOrder ?? 100), active: Boolean(product.active),
      mainImage: product.mainImage?.url ? { ...product.mainImage } : blankImage(),
      galleryImages: Array.from({ length: 4 }, (_, index) => product.galleryImages?.[index] ? { ...product.galleryImages[index] } : blankImage()),
      colorGroups: groupsFromProduct(product),
    });
    setEditingId(product._id); setShowForm(true); setTab('products'); setError(''); setMessage('');
  }
  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value, ...(field === 'category' ? { subcategory: '' } : {}) }));
    if (field === 'name' && !editingId) setForm((current) => ({ ...current, name: value, slug: current.slug || slugify(value) }));
  }
  function updateBaseImage(slot, value, index) {
    setForm((current) => slot === 'mainImage'
      ? { ...current, mainImage: { ...current.mainImage, ...value } }
      : { ...current, galleryImages: current.galleryImages.map((image, i) => i === index ? { ...image, ...value } : image) });
  }
  async function cloudinaryUpload(file, onSuccess, label) {
    if (!file) return;
    setUploadingField(label); setError('');
    try {
      const signature = await apiRequest('/admin/media/signature', { method: 'POST', body: JSON.stringify({}) });
      const data = new FormData(); data.append('file', file); data.append('api_key', signature.apiKey); data.append('timestamp', String(signature.timestamp)); data.append('folder', signature.folder); data.append('signature', signature.signature);
      const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: data });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error?.message || 'Cloudinary could not upload this image.');
      onSuccess({ url: result.secure_url, publicId: result.public_id, alt: '' }); setMessage('Image uploaded securely to Cloudinary.');
    } catch (uploadError) { setError(uploadError.message); }
    finally { setUploadingField(''); }
  }
  function updateColorGroup(groupIndex, field, value) {
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.map((group, i) => i === groupIndex ? { ...group, [field]: value, variants: field === 'color' ? group.variants : group.variants } : group) }));
  }
  function updateColorImage(groupIndex, imageIndex, value) {
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.map((group, i) => i === groupIndex ? { ...group, images: group.images.map((image, j) => j === imageIndex ? { ...image, ...value } : image) } : group) }));
  }
  function updateColorVariant(groupIndex, variantIndex, field, value) {
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.map((group, i) => i === groupIndex ? { ...group, variants: group.variants.map((variant, j) => j === variantIndex ? { ...variant, [field]: field === 'stock' ? Math.max(0, Number(value) || 0) : value } : variant) } : group) }));
  }
  function addColor() {
    const color = window.prompt('Enter the new colour name (for example: Mocha, Olive, Burgundy):');
    const clean = String(color || '').trim();
    if (!clean) return;
    if (form.colorGroups.some((group) => group.color.toLowerCase() === clean.toLowerCase())) { setError('That colour already exists in this article.'); return; }
    const source = form.colorGroups[0];
    const variants = (source?.variants || [blankVariant()]).map((variant) => ({ bust: variant.bust || '', length: variant.length || '', sku: '', stock: 0 }));
    setForm((current) => ({ ...current, colorGroups: [...current.colorGroups, { color: clean, images: Array.from({ length: 5 }, blankImage), variants }] }));
    setMessage(`${clean} added. Upload its five colour photos and enter stock for each measurement.`);
    setError('');
  }
  function addMeasurement(groupIndex) {
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.map((group, i) => i === groupIndex ? { ...group, variants: [...group.variants, blankVariant({ stock: 0 })] } : group) }));
  }
  function removeColor(groupIndex) {
    if (form.colorGroups.length <= 1) return;
    const color = form.colorGroups[groupIndex].color;
    if (!window.confirm(`Remove ${color} and its stock options from this article?`)) return;
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.filter((_, i) => i !== groupIndex) }));
  }
  function removeMeasurement(groupIndex, variantIndex) {
    setForm((current) => ({ ...current, colorGroups: current.colorGroups.map((group, i) => i === groupIndex ? { ...group, variants: group.variants.filter((_, j) => j !== variantIndex) } : group) }));
  }

  async function saveProduct(event) {
    event.preventDefault(); setError(''); setMessage(''); setSaving(true);
    if (!form.mainImage.url || form.galleryImages.some((image) => !image.url)) { setError('Upload one main product image and all four supporting product images.'); setSaving(false); return; }
    const missingColor = form.colorGroups.find((group) => !group.color.trim() || group.images.filter((image) => image?.url).length !== 5 || group.variants.length === 0);
    if (missingColor) { setError(`Complete the five photos and at least one bust/length stock option for ${missingColor.color || 'each colour'}.`); setSaving(false); return; }
    const incompleteMeasurement = form.colorGroups.flatMap((group) => group.variants.map((variant) => ({ color: group.color, variant }))).find(({ variant }) => Boolean(variant.bust) !== Boolean(variant.length));
    if (incompleteMeasurement) { setError(`Enter both bust and length for ${incompleteMeasurement.color}, or leave both blank for a one-size item.`); setSaving(false); return; }
    if (!form.category) { setError('Create or select a main category first.'); setSaving(false); return; }
    const variants = form.colorGroups.flatMap((group, colorIndex) => group.variants.map((variant, variantIndex) => ({
      _id: variant._id,
      sku: String(variant.sku || `${form.slug || 'NOOR'}-${colorIndex + 1}-${variantIndex + 1}`).toUpperCase().replace(/[^A-Z0-9-]/g, '-'),
      color: group.color.trim(), bust: String(variant.bust || '').trim(), length: String(variant.length || '').trim(), stock: Math.max(0, Number(variant.stock) || 0),
    })));
    const payload = {
      name: form.name, slug: form.slug, category: form.category, subcategory: form.subcategory || '', description: form.description, details: form.details,
      fabrics: [...new Set(form.fabricsText.split(',').map((value) => value.trim()).filter(Boolean))].slice(0, 12),
      price: Number(form.price), compareAtPrice: form.compareAtPrice === '' ? null : Number(form.compareAtPrice), badge: form.badge,
      featured: form.featured, trending: form.trending, trendingOrder: Number(form.trendingOrder) || 100, active: form.active,
      mainImage: { ...form.mainImage, alt: form.mainImage.alt || `${form.name} main product image` },
      galleryImages: form.galleryImages.map((image, index) => ({ ...image, alt: image.alt || `${form.name} gallery view ${index + 1}` })),
      colorGalleries: form.colorGroups.map((group) => ({ color: group.color.trim(), images: group.images.map((image, index) => ({ ...image, alt: image.alt || `${form.name} ${group.color} ${imageLabels[index]}` })) })),
      variants,
    };
    try {
      const result = await apiRequest(editingId ? `/admin/products/${editingId}` : '/admin/products', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setMessage(`${result.product?.name || form.name} saved. Colour galleries and stock options are updated.`); setShowForm(false); setEditingId(''); await loadData();
    } catch (saveError) { setError(saveError.message); }
    finally { setSaving(false); }
  }
  async function archiveProduct(product) {
    if (!window.confirm(`Archive “${product.name}”? It will no longer appear in the storefront.`)) return;
    setError(''); setMessage('');
    try { await apiRequest(`/admin/products/${product._id}`, { method: 'DELETE' }); setMessage(`${product.name} archived.`); await loadData(); }
    catch (archiveError) { setError(archiveError.message); }
  }
  function editCategory(category) {
    setCategoryEditingId(category._id);
    setCategoryForm({ name: category.name || '', slug: category.slug || '', description: category.description || '', imageUrl: category.imageUrl || '', parentCategory: category.parentCategory?._id || category.parentCategory || '' });
    setError(''); setMessage(''); setTab('categories'); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function resetCategoryForm() { setCategoryEditingId(''); setCategoryForm({ name: '', slug: '', description: '', imageUrl: '', parentCategory: '' }); }
  async function createCategory(event) {
    event.preventDefault(); setError(''); setMessage('');
    try {
      const payload = { ...categoryForm, parentCategory: categoryForm.parentCategory || '' };
      await apiRequest(categoryEditingId ? `/admin/categories/${categoryEditingId}` : '/admin/categories', { method: categoryEditingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const action = categoryEditingId ? 'updated' : 'created'; resetCategoryForm(); setMessage(`${categoryForm.parentCategory ? 'Subcategory' : 'Main category'} ${action}.`); await loadData();
    } catch (categoryError) { setError(categoryError.message); }
  }
  async function archiveCategory(category) {
    if (!window.confirm(`Archive “${category.name}”?`)) return;
    try { await apiRequest(`/admin/categories/${category._id}`, { method: 'DELETE' }); setMessage(`${category.name} archived.`); await loadData(); }
    catch (categoryError) { setError(categoryError.message); }
  }
  async function restoreCategory(category) {
    try { await apiRequest(`/admin/categories/${category._id}/restore`, { method: 'PATCH' }); setMessage(`${category.name} restored.`); await loadData(); }
    catch (categoryError) { setError(categoryError.message); }
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar"><Link to="/" className="wordmark">NOOR<span>®</span></Link><p className="admin-side-label">WORKSPACE</p><Link className="admin-nav-item" to="/admin/dashboard">Overview</Link><Link className="admin-nav-item active" to="/admin/products">Products & media</Link><Link className="admin-nav-item" to="/admin/orders"><PackageCheck size={17}/> Orders</Link><Link className="admin-nav-item" to="/admin/promotions">Offers & referrals</Link><Link className="admin-nav-item" to="/admin/storefront">Storefront & checkout</Link><Link className="admin-nav-item" to="/admin/messages"><Mail size={17}/> Contact inbox</Link><Link className="admin-nav-item" to="/admin/cart-activity">Cart activity</Link><Link className="admin-nav-item" to="/">View storefront</Link><div className="admin-user"><span>SA</span><div><strong>Store admin</strong><small>Administrator</small></div></div></aside>
    <main className="admin-main admin-catalog-main">
      <header className="admin-topbar"><div><p className="eyebrow">STORE MANAGEMENT</p><h1>Catalogue & media</h1></div><div className="admin-topbar-actions"><Link to="/" className="view-store-link">View storefront <ArrowUpRight size={15}/></Link><Link to="/admin/dashboard" className="admin-back-link"><ArrowLeft size={13}/> Overview</Link></div></header>
      <div className="admin-catalog-intro"><div><p className="eyebrow">PRODUCT STORY, COLOUR BY COLOUR</p><h2>Manage every <em>detail.</em></h2><p>Build an article once, then add colours, bust/length options, fabric composition and colour-specific photography.</p></div><span className="admin-catalog-count"><strong>{products.length}</strong><small>CATALOGUE ITEMS</small></span></div>
      {(error || message) && <div className={error ? 'admin-inline-alert error' : 'admin-inline-alert success'}>{error || message}<button type="button" onClick={() => { setError(''); setMessage(''); }} aria-label="Dismiss notice"><X size={14}/></button></div>}
      <div className="admin-catalog-toolbar"><div className="admin-tabs"><button type="button" className={tab === 'products' ? 'active' : ''} onClick={() => { setTab('products'); setShowForm(false); }}>Products <span>{products.length}</span></button><button type="button" className={tab === 'categories' ? 'active' : ''} onClick={() => { setTab('categories'); setShowForm(false); }}>Categories & subcategories <span>{categories.length}</span></button></div>{tab === 'products' && <button className="admin-primary-button" type="button" onClick={startCreate}><Plus size={15}/> Add product</button>}</div>
      {loading ? <div className="admin-catalog-loading"><LoaderCircle size={20}/> Loading catalogue…</div> : tab === 'products' ? <>
        {showForm && <form className="admin-product-form" onSubmit={saveProduct}>
          <div className="admin-form-header"><div><p className="eyebrow">{editingId ? 'EDIT ARTICLE' : 'NEW ARTICLE'}</p><h3>{editingId ? 'Refine the details.' : 'Add a new piece.'}</h3></div><button type="button" className="admin-icon-close" onClick={resetForm} aria-label="Close product form"><X size={17}/></button></div>
          <div className="admin-form-grid">
            <AdminField label="Article / product name" value={form.name} onChange={(value) => updateForm('name', value)} required/>
            <AdminField label="URL slug" value={form.slug} onChange={(value) => updateForm('slug', value)} required/>
            <label className="admin-field"><span>Main category</span><select value={form.category} onChange={(event) => updateForm('category', event.target.value)} required><option value="">Select main category</option>{activeMainCategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
            <label className="admin-field"><span>Subcategory (optional)</span><select value={form.subcategory} onChange={(event) => updateForm('subcategory', event.target.value)} disabled={!form.category}><option value="">No subcategory</option>{activeSubcategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
            <AdminField label="Price (₹)" type="number" value={form.price} onChange={(value) => updateForm('price', value)} required min="0"/>
            <AdminField label="Compare-at price (₹), optional" type="number" value={form.compareAtPrice} onChange={(value) => updateForm('compareAtPrice', value)} min="0"/>
            <AdminField label="Product badge, optional" value={form.badge} onChange={(value) => updateForm('badge', value)} placeholder="Bestseller / New arrival"/>
            <AdminField label="Fabric composition (comma separated)" value={form.fabricsText} onChange={(value) => updateForm('fabricsText', value)} placeholder="Nida, Korean Nida, Chiffon"/>
            <AdminField label="Trending sort priority (lower first)" type="number" min="0" value={form.trendingOrder} onChange={(value) => updateForm('trendingOrder', value)}/>
            <AdminField label="Short description" value={form.description} onChange={(value) => updateForm('description', value)} wide required/>
            <AdminField label="Product details / care" value={form.details} onChange={(value) => updateForm('details', value)} wide/>
            <div className="admin-form-checks"><label><input type="checkbox" checked={form.featured} onChange={(event) => updateForm('featured', event.target.checked)}/> Feature on homepage</label><label><input type="checkbox" checked={form.trending} onChange={(event) => updateForm('trending', event.target.checked)}/> Show in Trending (max 20)</label><label><input type="checkbox" checked={form.active} onChange={(event) => updateForm('active', event.target.checked)}/> Active in storefront</label></div>
          </div>
          <div className="admin-image-editor"><div className="admin-image-editor-heading"><div><p className="eyebrow">ARTICLE PHOTOGRAPHY</p><h4>Base product images</h4><p className="admin-variant-image-guidance">One primary image and four general detail images. Each colour receives its own gallery below.</p></div><span>{[form.mainImage, ...form.galleryImages].filter((image) => image.url).length}/5 images ready</span></div>
            <AdminImageField title="Main product image" image={form.mainImage} busy={uploadingField === 'base-main'} onChange={(value) => updateBaseImage('mainImage', value)} onUpload={(file) => cloudinaryUpload(file, (value) => updateBaseImage('mainImage', value), 'base-main')}/>
            <div className="admin-gallery-editor">{form.galleryImages.map((image, index) => <AdminImageField key={index} title={`Gallery image ${index + 1}`} image={image} busy={uploadingField === `base-gallery-${index}`} onChange={(value) => updateBaseImage('galleryImages', value, index)} onUpload={(file) => cloudinaryUpload(file, (value) => updateBaseImage('galleryImages', value, index), `base-gallery-${index}`)}/>)}</div>
          </div>
          <section className="admin-variants-editor noor-variant-manager">
            <div className="admin-image-editor-heading"><div><p className="eyebrow">COLOUR & INVENTORY</p><h4>Colourways, measurements & stock</h4><p className="admin-variant-image-guidance">Create the article once. Add another colour without re-entering the description, price or category. Each colour has one five-photo gallery and its own bust/length stock options.</p></div><button type="button" className="admin-add-variant" onClick={addColor}><Plus size={13}/> Add another colour</button></div>
            {form.colorGroups.map((group, groupIndex) => <section className="noor-color-group" key={`${group.color}-${groupIndex}`}>
              <header className="noor-color-group-header"><label><span>Colour name</span><input value={group.color} onChange={(event) => updateColorGroup(groupIndex, 'color', event.target.value)} required/></label><span className="noor-color-variant-count">{group.variants.length} measurement option(s)</span><button type="button" className="admin-secondary-button" onClick={() => removeColor(groupIndex)} disabled={form.colorGroups.length <= 1}><Trash2 size={13}/> Remove colour</button></header>
              <div className="noor-color-gallery-grid">{imageLabels.map((label, imageIndex) => { const image = group.images?.[imageIndex] || blankImage(); const uploadKey = `colour-${groupIndex}-${imageIndex}`; return <label className={`admin-variant-gallery-slot ${image.url ? 'has-image' : ''}`} key={uploadKey}><span>{label}</span>{image.url ? <img src={image.url} alt={`${group.color} ${label}`}/> : <span className="admin-variant-gallery-empty"><ImagePlus size={18}/>Add photo</span>}<input type="file" accept="image/*" onChange={(event) => { cloudinaryUpload(event.target.files?.[0], (value) => updateColorImage(groupIndex, imageIndex, value), uploadKey); event.target.value = ''; }}/>{uploadingField === uploadKey && <em><LoaderCircle size={13}/> Uploading</em>}</label>; })}</div>
              <div className="noor-measurement-heading"><div><Ruler size={15}/><strong>Bust & length inventory</strong></div><button type="button" className="admin-add-variant" onClick={() => addMeasurement(groupIndex)}><Plus size={13}/> Add measurement</button></div>
              <div className="noor-measurement-table"><div className="noor-measurement-labels"><span>Bust (inches)</span><span>Length (inches)</span><span>SKU</span><span>Stock units</span><span/></div>{group.variants.map((variant, variantIndex) => <div className="noor-measurement-row" key={variant._id || `${groupIndex}-${variantIndex}`}><input value={variant.bust} onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'bust', event.target.value)} placeholder="e.g. 40" aria-label={`${group.color} bust measurement`} /><input value={variant.length} onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'length', event.target.value)} placeholder="e.g. 54" aria-label={`${group.color} length measurement`} /><input value={variant.sku} onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'sku', event.target.value)} placeholder="Auto-generated if blank" aria-label={`${group.color} SKU`}/><input type="number" min="0" max="100000" value={variant.stock} onChange={(event) => updateColorVariant(groupIndex, variantIndex, 'stock', event.target.value)} aria-label={`${group.color} stock units`} required/><button type="button" aria-label="Remove measurement" disabled={group.variants.length <= 1} onClick={() => removeMeasurement(groupIndex, variantIndex)}><X size={14}/></button></div>)}</div>
            </section>)}
          </section>
          <div className="admin-form-actions"><button type="button" className="admin-secondary-button" onClick={resetForm}>Cancel</button><button type="submit" className="admin-primary-button" disabled={saving || Boolean(uploadingField)}>{saving ? <LoaderCircle size={15}/> : <Save size={15}/>} {saving ? 'Saving…' : editingId ? 'Save article' : 'Create article'}</button></div>
        </form>}
        <div className="admin-catalog-table-wrap"><table className="admin-catalog-table"><thead><tr><th>PRODUCT</th><th>CATEGORY / SUBCATEGORY</th><th>FABRIC</th><th>PRICE</th><th>STOCK</th><th>COLOURS</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{products.map((product) => <tr key={product._id}><td><div className="admin-product-cell"><img src={product.mainImage?.url || product.images?.[0]?.url} alt=""/><div><strong>{product.name}</strong><small>/{product.slug}</small></div></div></td><td>{product.category?.name || '—'}<small className="admin-subcategory-cell">{product.subcategory?.name || 'Main collection'}</small></td><td><span className="noor-fabric-chips">{(product.fabrics || []).slice(0, 2).join(' · ') || '—'}</span></td><td>{formatCurrency(product.price)}</td><td><StockCell product={product}/></td><td><span>{product.colorGalleries?.length || new Set(product.variants?.map((variant) => variant.color)).size} colour(s)</span><small className="admin-subcategory-cell">{product.variants?.length || 0} stock options</small></td><td><span className={`admin-status-pill ${product.active ? 'live' : 'archived'}`}>{product.active ? 'Live' : 'Archived'}</span>{product.demoData && <small className="admin-demo-pill">DEMO SAMPLE</small>}{product.trending && <small className="admin-trending-pill">Trending · #{product.trendingOrder}</small>}</td><td><div className="admin-row-actions"><button type="button" aria-label={`Edit ${product.name}`} onClick={() => startEdit(product)}><Pencil size={14}/></button>{product.active && <button type="button" aria-label={`Archive ${product.name}`} onClick={() => archiveProduct(product)}><Trash2 size={14}/></button>}</div></td></tr>)}</tbody></table>{products.length === 0 && <div className="admin-catalog-empty"><PackagePlus size={26}/><strong>No products yet.</strong><p>Add your first product to start filling the storefront.</p><button className="admin-primary-button" type="button" onClick={startCreate}><Plus size={14}/> Add product</button></div>}</div>
      </> : <section className="noor-category-workspace" id="categories">
        <header className="noor-category-intro">
          <div>
            <p className="eyebrow">COLLECTION ARCHITECTURE</p>
            <h2>Shape your <em>collections.</em></h2>
            <p>Organise the NOOR catalogue into clear collections and subcollections. Products inherit their place in this structure when they are created.</p>
          </div>
          <span className="noor-category-intro-mark"><Layers3 size={25}/><small>NOOR / CATALOGUE</small></span>
        </header>

        <div className="noor-category-stats">
          <article><span className="noor-category-stat-icon"><Layers3 size={17}/></span><div><strong>{categoryStats.main}</strong><small>Main collections</small></div></article>
          <article><span className="noor-category-stat-icon"><CheckCircle2 size={17}/></span><div><strong>{categoryStats.active}</strong><small>Active collections</small></div></article>
          <article><span className="noor-category-stat-icon"><FolderPlus size={17}/></span><div><strong>{categoryStats.sub}</strong><small>Subcategories</small></div></article>
          <article><span className="noor-category-stat-icon muted"><Archive size={17}/></span><div><strong>{categoryStats.archived}</strong><small>Archived items</small></div></article>
        </div>

        <div className="noor-category-layout">
          <form onSubmit={createCategory} className="noor-category-form-card">
            <div className="noor-category-form-heading">
              <span className="noor-category-form-icon"><FolderPlus size={18}/></span>
              <div><p className="eyebrow">{categoryEditingId ? 'UPDATE COLLECTION' : 'BUILD YOUR CATALOGUE'}</p><h3>{categoryEditingId ? 'Edit collection' : 'Create a collection'}</h3></div>
            </div>
            <p className="noor-category-form-copy">Start with a main category, then add subcategories to make browsing easier for customers.</p>
            <AdminField label="Collection name" value={categoryForm.name} onChange={(value) => setCategoryForm((current) => ({ ...current, name: value, slug: current.slug || slugify(value) }))} required placeholder="e.g. Abayas"/>
            <AdminField label="URL slug" value={categoryForm.slug} onChange={(value) => setCategoryForm((current) => ({ ...current, slug: value }))} placeholder="e.g. abayas"/>
            <label className="admin-field"><span>Parent collection <small>Optional · Leave empty for a main category</small></span><select value={categoryForm.parentCategory} onChange={(event) => setCategoryForm((current) => ({ ...current, parentCategory: event.target.value }))}><option value="">No parent · Main category</option>{activeMainCategories.filter((category) => String(category._id) !== String(categoryEditingId)).map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
            <AdminField label="Short description" value={categoryForm.description} onChange={(value) => setCategoryForm((current) => ({ ...current, description: value }))} wide placeholder="A short introduction to this collection…"/>
            <AdminField label="Collection image URL" value={categoryForm.imageUrl} onChange={(value) => setCategoryForm((current) => ({ ...current, imageUrl: value }))} placeholder="https://…"/>
            {categoryForm.imageUrl && <div className="noor-category-image-preview"><img src={categoryForm.imageUrl} alt="Collection preview" onError={(event) => { event.currentTarget.style.opacity = '0.2'; }}/><span>IMAGE PREVIEW</span></div>}
            <div className="noor-category-form-actions">
              {categoryEditingId && <button type="button" className="admin-secondary-button" onClick={resetCategoryForm}>Cancel</button>}
              <button type="submit" className="admin-primary-button"><Plus size={15}/>{categoryEditingId ? 'Save changes' : categoryForm.parentCategory ? 'Add subcategory' : 'Create main category'}</button>
            </div>
            <div className="noor-category-tip"><span>TIP</span><p>Use subcategories for edits such as open abayas, embroidered abayas or everyday abayas. Keep names short and easy to scan.</p></div>
          </form>

          <div className="noor-category-library">
            <div className="noor-category-library-heading">
              <div><p className="eyebrow">YOUR STORE STRUCTURE</p><h3>Collections & subcollections</h3><p>Manage visibility and keep your catalogue organised.</p></div>
              <span className="noor-category-total">{categories.length} total</span>
            </div>
            <label className="noor-category-search"><Search size={17}/><input value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} placeholder="Search collections or subcategories…"/><kbd>{filteredMainCategories.length}</kbd></label>
            {filteredMainCategories.length > 0 ? <div className="noor-category-tree">
              {filteredMainCategories.map((category) => {
                const children = categoryChildren.filter((child) => String(child.parentCategory?._id || child.parentCategory || '') === String(category._id));
                const productCount = products.filter((product) => String(product.category?._id || product.category || '') === String(category._id)).length;
                return <article className={`noor-category-parent ${category.active ? '' : 'is-archived'}`} key={category._id}>
                  <div className="noor-category-parent-main">
                    <div className="noor-category-card-image">{category.imageUrl ? <img src={category.imageUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }}/> : <Layers3 size={22}/>}</div>
                    <div className="noor-category-parent-copy"><div className="noor-category-title-line"><strong>{category.name}</strong><span className={`admin-status-pill ${category.active ? 'live' : 'archived'}`}>{category.active ? 'Active' : 'Archived'}</span></div><small>/{category.slug}</small><p>{category.description || 'A main NOOR collection.'}</p><div className="noor-category-microstats"><span><FolderPlus size={12}/>{children.length} subcategories</span><span><Package size={12}/>{productCount} linked products</span></div></div>
                    <div className="noor-category-card-actions"><button type="button" aria-label={`Edit ${category.name}`} onClick={() => editCategory(category)}><Pencil size={14}/></button>{category.active ? <button type="button" aria-label={`Archive ${category.name}`} onClick={() => archiveCategory(category)}><Archive size={14}/></button> : <button type="button" aria-label={`Restore ${category.name}`} onClick={() => restoreCategory(category)}><RotateCcw size={14}/></button>}</div>
                  </div>
                  <div className="noor-subcategory-list"><div className="noor-subcategory-heading"><span>SUBCATEGORIES</span><span>{children.length}</span></div>
                    {children.length ? children.map((child) => <div className={`noor-subcategory-row ${child.active ? '' : 'is-archived'}`} key={child._id}><span className="noor-subcategory-branch"/><div className="noor-subcategory-copy"><strong>{child.name}</strong><small>/{child.slug}</small></div><span className={`admin-status-pill ${child.active ? 'live' : 'archived'}`}>{child.active ? 'Active' : 'Archived'}</span><div className="noor-category-card-actions compact"><button type="button" aria-label={`Edit ${child.name}`} onClick={() => editCategory(child)}><Pencil size={13}/></button>{child.active ? <button type="button" aria-label={`Archive ${child.name}`} onClick={() => archiveCategory(child)}><Archive size={13}/></button> : <button type="button" aria-label={`Restore ${child.name}`} onClick={() => restoreCategory(child)}><RotateCcw size={13}/></button>}</div></div>) : <div className="noor-subcategory-empty">No subcategories yet. Add one from the collection form.</div>}
                  </div>
                </article>;
              })}
            </div> : <div className="noor-category-empty"><Layers3 size={26}/><strong>{categorySearch ? 'No matching collections' : 'Your collections will appear here'}</strong><p>{categorySearch ? 'Try a different name or clear your search.' : 'Create your first main category to begin organising the NOOR catalogue.'}</p>{categorySearch && <button type="button" className="admin-secondary-button" onClick={() => setCategorySearch('')}>Clear search</button>}</div>}
          </div>
        </div>
      </section>}
    </main>
  </div>;
}

function AdminField({ label, value, onChange, type = 'text', required = false, wide = false, ...props }) {
  const isLong = wide || label.toLowerCase().includes('description') || label.toLowerCase().includes('details');
  return <label className={`admin-field ${wide ? 'wide' : ''}`}><span>{label}</span>{isLong ? <textarea value={value} onChange={(event) => onChange(event.target.value)} required={required} {...props}/> : <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} {...props}/>}</label>;
}
function AdminImageField({ title, image, busy, onChange, onUpload }) {
  return <div className="admin-image-field"><div className="admin-image-preview">{image.url ? <img src={image.url} alt={image.alt || title}/> : <span><ImagePlus size={19}/><small>IMAGE</small></span>}</div><div className="admin-image-controls"><strong>{title}</strong><input type="text" value={image.url} onChange={(event) => onChange({ url: event.target.value, publicId: '', alt: image.alt })} placeholder="https://… Cloudinary image URL" aria-label={`${title} URL`}/><div className="admin-image-bottom"><label className="admin-upload-button"><input type="file" accept="image/*" onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ''; }}/>{busy ? <LoaderCircle size={13}/> : <UploadCloud size={13}/>} {busy ? 'Uploading…' : 'Upload image'}</label><input type="text" value={image.alt || ''} onChange={(event) => onChange({ alt: event.target.value })} placeholder="Image alt text" aria-label={`${title} alt text`}/></div></div></div>;
}
function StockCell({ product }) {
  const stock = Math.max(0, Number(product.stockCount ?? product.variants?.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0)) || 0);
  const state = stock === 0 ? 'out' : stock <= 5 ? 'low' : 'healthy';
  return <div className="admin-stock-cell"><strong>{stock}</strong><span className={`admin-stock-state ${state}`}>{state === 'out' ? 'Out of stock' : state === 'low' ? 'Low stock' : 'In stock'}</span></div>;
}
