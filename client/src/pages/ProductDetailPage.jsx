import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { apiRequest } from '../services/api.js';
import { demoProducts, getProductGallery, getProductStock } from '../data/demoProducts.js';
import { formatCurrency } from '../utils/currency.js';
import { useCart } from '../context/CartContext.jsx';
import './ProductDetailPage.css';

const DEMO_CONTENT_ENABLED = import.meta.env.VITE_DEMO_CONTENT !== 'false';

function variantGallery(variant, product) {
  const group = product?.colorGalleries?.find(
    (item) => String(item.color).toLowerCase() === String(variant?.color || '').toLowerCase(),
  );
  const groupImages = Array.isArray(group?.images) ? group.images.filter((image) => image?.url) : [];
  if (groupImages.length) return groupImages.slice(0, 5);

  const ownImages = Array.isArray(variant?.images) ? variant.images.filter((image) => image?.url) : [];
  if (ownImages.length) return ownImages.slice(0, 5);

  const legacyImage = variant?.image?.url ? variant.image : null;
  if (legacyImage) {
    return [legacyImage, ...getProductGallery(product).filter((image) => image.url !== legacyImage.url)].slice(0, 5);
  }

  return getProductGallery(product);
}

function measurementLabel(variant) {
  if (variant?.bust && variant?.length) return `Bust ${variant.bust} in · Length ${variant.length} in`;
  return variant?.size || 'One size';
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, beginDirectCheckout, toggleWishlist, isWishlisted } = useCart();
  const [product, setProduct] = useState(() => demoProducts.find((item) => item.slug === slug) || null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedMessage, setAddedMessage] = useState('');
  const [relatedProducts, setRelatedProducts] = useState(() => demoProducts.filter((item) => item.slug !== slug).slice(0, 4));
  const [activeAccordion, setActiveAccordion] = useState('details');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setSelectedImage(0);
    setSelectedVariantId('');

    apiRequest(`/products/${encodeURIComponent(slug)}`)
      .then((result) => {
        if (alive && result.product) setProduct(result.product);
      })
      .catch(() => {
        if (!alive) return;
        const previewProduct = DEMO_CONTENT_ENABLED
          ? (demoProducts.find((item) => item.slug === slug) || null)
          : null;
        setProduct(previewProduct);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => { alive = false; };
  }, [slug]);

  const variants = product?.variants || [];
  const availableVariants = variants.filter((variant) => Number(variant.stock) > 0);
  const selectedVariant = variants.find((variant) => String(variant._id) === String(selectedVariantId))
    || availableVariants[0]
    || variants[0];
  const gallery = useMemo(() => variantGallery(selectedVariant, product), [selectedVariant, product]);
  const activeImage = gallery[selectedImage] || gallery[0] || null;
  const colours = useMemo(() => [...new Set([
    ...(product?.colorGalleries || []).map((group) => String(group.color || '').trim()),
    ...variants.map((variant) => String(variant.color || '').trim()),
  ].filter(Boolean))], [variants, product?.colorGalleries]);
  const colourVariants = variants.filter(
    (variant) => String(variant.color || '') === String(selectedVariant?.color || ''),
  );
  const selectedStock = Number(selectedVariant?.stock) || 0;
  const soldOut = getProductStock(product) <= 0 || selectedStock <= 0;
  const savedPercentage = product?.compareAtPrice > product?.price
    ? Math.round((1 - product.price / product.compareAtPrice) * 100)
    : 0;

  useEffect(() => {
    if (selectedVariant?._id) setSelectedVariantId(String(selectedVariant._id));
    setQuantity(1);
  }, [product?._id, selectedVariant?._id]);

  useEffect(() => {
    setSelectedImage(0);
    setQuantity(1);
  }, [selectedVariant?.color, selectedVariant?.bust, selectedVariant?.length, selectedVariant?.size]);

  useEffect(() => {
    if (!product?.category?.slug) return undefined;
    let alive = true;
    apiRequest(`/products?category=${encodeURIComponent(product.category.slug)}&limit=5`)
      .then((result) => {
        if (alive && result.products?.length) {
          setRelatedProducts(result.products.filter((item) => item.slug !== slug).slice(0, 4));
        }
      })
      .catch(() => {
        if (alive) {
          setRelatedProducts(demoProducts.filter(
            (item) => item.slug !== slug && item.category?.slug === product.category.slug,
          ).slice(0, 4));
        }
      });
    return () => { alive = false; };
  }, [product?.category?.slug, slug]);

  if (loading && !product) {
    return <div className="storefront"><SiteHeader/><div className="detail-loading">Preparing the details<span>···</span></div></div>;
  }

  if (!product) {
    return (
      <div className="storefront">
        <SiteHeader/>
        <section className="not-found-page">
          <span>✳</span>
          <h1>This piece has wandered off.</h1>
          <p>Let's find you something lovely instead.</p>
          <Link className="button button-dark" to="/shop">Back to the collection <ArrowRight size={15}/></Link>
        </section>
      </div>
    );
  }

  function chooseColour(color) {
    const sameMeasurement = variants.find((variant) => (
      variant.color === color
      && variant.bust === selectedVariant?.bust
      && variant.length === selectedVariant?.length
      && Number(variant.stock) > 0
    ));
    const sameLegacySize = variants.find((variant) => (
      variant.color === color
      && variant.size === selectedVariant?.size
      && Number(variant.stock) > 0
    ));
    const anyAvailable = variants.find((variant) => variant.color === color && Number(variant.stock) > 0);
    const fallback = variants.find((variant) => variant.color === color);
    const next = sameMeasurement || sameLegacySize || anyAvailable || fallback;
    if (next) {
      setSelectedVariantId(String(next._id));
      setSelectedImage(0);
    }
  }

  function handleAddToCart() {
    if (!selectedVariant || soldOut) return;
    addToCart(product, selectedVariant, quantity);
    setAddedMessage(`${product.name} added to your bag.`);
    window.setTimeout(() => setAddedMessage(''), 2400);
  }

  function handleBuyNow() {
    if (!selectedVariant || soldOut) return;
    beginDirectCheckout(product, selectedVariant, quantity);
    navigate('/checkout');
  }

  function showPreviousImage() {
    setSelectedImage((current) => (current - 1 + gallery.length) % gallery.length);
  }

  function showNextImage() {
    setSelectedImage((current) => (current + 1) % gallery.length);
  }

  const accordionItems = [
    {
      id: 'details',
      title: 'Details & composition',
      body: product.details || 'Designed with thoughtful details and a comfortable, relaxed silhouette.',
    },
    {
      id: 'delivery',
      title: 'Delivery & returns',
      body: 'Delivery availability and charges are confirmed at checkout. Please review the store shipping and return policy before placing your order.',
    },
    {
      id: 'care',
      title: 'Care instructions',
      body: 'Follow the care label on your garment. We recommend gentle handling and storing your pieces neatly to preserve their texture and finish.',
    },
  ];

  return (
    <div className="storefront">
      <SiteHeader/>
      <main className="pdp-page">
        <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true">/</span>
          <Link to="/shop">Shop</Link><span aria-hidden="true">/</span>
          <Link to={`/shop?category=${product.category?.slug || 'all'}`}>
            {product.category?.name || 'Collection'}
          </Link>
          <span aria-hidden="true">/</span>
          <strong aria-current="page">{product.name}</strong>
        </nav>

        <section className="pdp-layout" aria-label={`${product.name} product details`}>
          <div className="pdp-gallery">
            <div className="pdp-gallery-layout">
              <div className="pdp-thumbnails" role="group" aria-label={`${selectedVariant?.color || 'Product'} photos`}>
                {gallery.map((image, index) => (
                  <button
                    key={`${image.url}-${index}`}
                    type="button"
                    className={`pdp-thumbnail ${selectedImage === index ? 'is-active' : ''}`}
                    aria-label={`Show ${selectedVariant?.color || 'product'} photo ${index + 1}`}
                    aria-pressed={selectedImage === index}
                    onClick={() => setSelectedImage(index)}
                  >
                    <img
                      src={image.url}
                      alt={image.alt || `${product.name} ${selectedVariant?.color || ''} view ${index + 1}`}
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                  </button>
                ))}
              </div>

              <div className="pdp-main-media">
                {activeImage?.url ? (
                  <motion.img
                    key={activeImage.url}
                    src={activeImage.url}
                    alt={activeImage.alt || `${product.name} in ${selectedVariant?.color || 'selected colour'}`}
                    initial={{ opacity: 0.4, scale: 1.01 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.28 }}
                    fetchPriority="high"
                  />
                ) : (
                  <div className="pdp-image-placeholder">
                    <span>NOOR</span>
                    <small>Product image coming soon</small>
                  </div>
                )}

                {product.badge && <span className="pdp-product-badge">{product.badge}</span>}

                <button
                  type="button"
                  className={`pdp-wishlist-button ${isWishlisted(product) ? 'is-saved' : ''}`}
                  aria-label={isWishlisted(product) ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-pressed={isWishlisted(product)}
                  onClick={() => toggleWishlist(product)}
                >
                  <Heart size={19} fill={isWishlisted(product) ? 'currentColor' : 'none'}/>
                </button>

                {gallery.length > 1 && (
                  <>
                    <button type="button" className="pdp-image-nav pdp-image-prev" onClick={showPreviousImage} aria-label="Previous product image">
                      <ChevronLeft size={20}/>
                    </button>
                    <button type="button" className="pdp-image-nav pdp-image-next" onClick={showNextImage} aria-label="Next product image">
                      <ChevronRight size={20}/>
                    </button>
                    <span className="pdp-image-counter">
                      {String(selectedImage + 1).padStart(2, '0')} <i/> {String(gallery.length).padStart(2, '0')}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="pdp-gallery-caption">
              <span>{selectedVariant?.color ? `${selectedVariant.color} · ` : ''}Product gallery</span>
              <span>{gallery.length ? `${gallery.length} views` : 'Images will be added soon'}</span>
            </div>
          </div>

          <motion.aside
            className="pdp-info"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38 }}
          >
            <div className="pdp-topline">
              <span className="pdp-collection-label">
                {[product.category?.name, product.subcategory?.name].filter(Boolean).join(' / ') || 'NOOR COLLECTION'}
              </span>
              <span className={`pdp-availability ${soldOut ? 'is-sold-out' : selectedStock <= 5 ? 'is-low' : 'is-available'}`}>
                <i/>
                {soldOut ? 'Sold out' : selectedStock <= 5 ? `Only ${selectedStock} left` : 'In stock'}
              </span>
            </div>

            <h1 className="pdp-title">{product.name}</h1>

            <div className="pdp-price-line">
              <strong>{formatCurrency(product.price)}</strong>
              {product.compareAtPrice > product.price && <del>{formatCurrency(product.compareAtPrice)}</del>}
              {savedPercentage > 0 && <span className="pdp-saving-badge">Save {savedPercentage}%</span>}
            </div>
            <p className="pdp-price-caption">Price per piece. Applicable taxes and delivery charges are shown at checkout.</p>

            {product.description && <p className="pdp-description">{product.description}</p>}

            {product.fabrics?.length > 0 && (
              <section className="pdp-fabric-section" aria-label="Fabric and feel">
                <div className="pdp-section-kicker">FABRIC & FEEL</div>
                <div className="pdp-fabric-list">
                  {product.fabrics.map((fabric) => <span key={fabric}>{fabric}</span>)}
                </div>
              </section>
            )}

            <div className="pdp-product-code">
              <span>Product code</span>
              <strong>{selectedVariant?.sku || product.sku || 'NOOR-ESSENTIAL'}</strong>
            </div>

            {colours.length > 0 && (
              <section className="pdp-option-section" aria-label="Choose a colour">
                <div className="pdp-option-heading">
                  <div>
                    <span className="pdp-section-kicker">01 / COLOUR</span>
                    <strong>Choose your shade</strong>
                  </div>
                  <span className="pdp-current-option">{selectedVariant?.color || 'Classic'}</span>
                </div>
                <div className="pdp-colour-list">
                  {colours.map((color) => {
                    const matching = variants.find((variant) => variant.color === color && Number(variant.stock) > 0)
                      || variants.find((variant) => variant.color === color);
                    const colorGroup = product.colorGalleries?.find(
                      (group) => String(group.color).toLowerCase() === color.toLowerCase(),
                    );
                    const colourImage = colorGroup?.images?.[0]?.url
                      || matching?.images?.[0]?.url
                      || matching?.image?.url
                      || product.mainImage?.url
                      || product.images?.[0]?.url;
                    const active = selectedVariant?.color === color;
                    const unavailable = !matching || Number(matching.stock) <= 0;

                    return (
                      <button
                        key={color}
                        type="button"
                        className={`pdp-colour-choice ${active ? 'is-active' : ''} ${unavailable ? 'is-unavailable' : ''}`}
                        onClick={() => chooseColour(color)}
                        disabled={unavailable}
                        aria-pressed={active}
                        aria-label={`Select ${color}${unavailable ? ', sold out' : ''}`}
                      >
                        <span className="pdp-colour-image">
                          {colourImage && <img src={colourImage} alt="" loading="lazy"/>}
                          {active && <span className="pdp-colour-check"><Check size={12}/></span>}
                        </span>
                        <small>{color}</small>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="pdp-option-section pdp-measurement-section" aria-label="Choose bust and length measurements">
              <div className="pdp-option-heading">
                <div>
                  <span className="pdp-section-kicker">02 / FIT</span>
                  <strong>Select bust & length</strong>
                </div>
                <button
                  type="button"
                  className="pdp-guide-link"
                  onClick={() => setActiveAccordion(activeAccordion === 'size' ? '' : 'size')}
                >
                  Size guide <ArrowRight size={14}/>
                </button>
              </div>

              <div className="pdp-measurement-list">
                {colourVariants.map((variant, index) => {
                  const selected = String(variant._id) === String(selectedVariant?._id);
                  const unavailable = Number(variant.stock) <= 0;
                  return (
                    <button
                      key={variant._id || `${variant.color}-${variant.bust}-${variant.length}-${index}`}
                      type="button"
                      disabled={unavailable}
                      className={`pdp-measurement-choice ${selected ? 'is-active' : ''} ${unavailable ? 'is-unavailable' : ''}`}
                      onClick={() => setSelectedVariantId(String(variant._id))}
                      aria-pressed={selected}
                    >
                      <span className="pdp-measurement-values">
                        <span><small>BUST</small><strong>{variant.bust ? `${variant.bust} in` : variant.size || 'One size'}</strong></span>
                        <span><small>LENGTH</small><strong>{variant.length ? `${variant.length} in` : '—'}</strong></span>
                      </span>
                      <span className="pdp-measurement-stock">
                        {unavailable ? 'Sold out' : `${variant.stock} available`}
                      </span>
                      {selected && <Check size={15} className="pdp-measurement-check"/>}
                    </button>
                  );
                })}
              </div>

              {activeAccordion === 'size' && (
                <div className="pdp-size-guide">
                  <strong>How to choose your fit</strong>
                  <p>Compare the bust and garment length measurements with a similar piece you already own. Measurements are shown in inches. For one-size items, the product will be labelled accordingly.</p>
                </div>
              )}
            </section>

            <div className="pdp-quantity-line">
              <span className="pdp-section-kicker">QUANTITY</span>
              <div className="pdp-quantity-stepper" aria-label="Quantity selector">
                <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((current) => Math.max(1, current - 1))}>
                  <Minus size={15}/>
                </button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" aria-label="Increase quantity" disabled={quantity >= selectedStock} onClick={() => setQuantity((current) => Math.min(selectedStock, current + 1))}>
                  <Plus size={15}/>
                </button>
              </div>
              <span className={`pdp-stock-note ${selectedStock <= 5 && selectedStock > 0 ? 'is-low' : ''}`}>
                {soldOut ? 'Currently unavailable' : selectedStock <= 5 ? `Only ${selectedStock} left` : 'Ready to ship'}
              </span>
            </div>

            <div className="pdp-purchase-actions">
              <button type="button" className="pdp-add-button" disabled={soldOut} onClick={handleAddToCart}>
                {soldOut ? 'Currently unavailable' : 'Add to bag'} <Plus size={17}/>
              </button>
              <button type="button" className="pdp-buy-button" disabled={soldOut} onClick={handleBuyNow}>
                Buy now <ArrowRight size={17}/>
              </button>
            </div>

            {addedMessage && (
              <motion.p className="pdp-added-message" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
                <Check size={15}/>{addedMessage}<Link to="/cart">View bag</Link>
              </motion.p>
            )}

            <div className="pdp-assurances">
              <div><Truck size={18}/><span><strong>Thoughtful delivery</strong><small>Shipping shown at checkout</small></span></div>
              <div><ShieldCheck size={18}/><span><strong>Secure checkout</strong><small>Razorpay payment options</small></span></div>
              <div><Heart size={18}/><span><strong>Made to be loved</strong><small>Considered pieces for your wardrobe</small></span></div>
            </div>

            <div className="pdp-accordions">
              {accordionItems.map((item) => (
                <div className="pdp-accordion" key={item.id}>
                  <button type="button" onClick={() => setActiveAccordion(activeAccordion === item.id ? '' : item.id)} aria-expanded={activeAccordion === item.id}>
                    <span>{item.title}</span>
                    <ChevronDown size={17} className={activeAccordion === item.id ? 'is-open' : ''}/>
                  </button>
                  {activeAccordion === item.id && <p>{item.body}</p>}
                </div>
              ))}
            </div>
          </motion.aside>
        </section>

        {relatedProducts.length > 0 && (
          <section className="pdp-related section-pad">
            <div className="section-heading">
              <div><p className="eyebrow">MORE TO LOVE</p><h2>Pairs well <em>with you.</em></h2></div>
              <Link to="/shop" className="text-link">Explore all <ArrowRight size={15}/></Link>
            </div>
            <div className="new-product-grid">
              {relatedProducts.map((item, index) => <ProductCard key={item._id || item.slug} product={item} index={index}/>) }
            </div>
          </section>
        )}
      </main>
      <footer className="new-site-footer compact-footer">
        <div className="footer-top">
          <div><Link className="wordmark" to="/">NOOR<span>®</span></Link><p>Modesty, made personal.</p></div>
          <div className="footer-links">
            <div><strong>EXPLORE</strong><Link to="/shop">Shop all</Link><Link to="/shop?category=abaya">Abayas</Link><Link to="/shop?category=crochet">Crochet</Link></div>
            <div><strong>HELP</strong><Link to="/contact">Contact</Link><Link to="/shipping-returns">Shipping & returns</Link><Link to="/wishlist">Wishlist</Link><Link to="/cart">Your bag</Link><Link to="/track-order">Track an order</Link></div>
          </div>
        </div>
        <div className="footer-bottom"><small>© {new Date().getFullYear()} NOOR. Built with intention.</small><small>BHIWANDI, INDIA</small></div>
      </footer>
    </div>
  );
}
