const media = {
  hero: '/demo-assets/hero-abaya.webp',
  trio: '/demo-assets/hero-trio.webp',
  black: '/demo-assets/abaya-black.webp',
  blackEmbroidered: '/demo-assets/abaya-black-embroidered.webp',
  mauve: '/demo-assets/abaya-mauve.webp',
  burgundy: '/demo-assets/abaya-burgundy.webp',
  coffee: '/demo-assets/abaya-coffee.webp',
  beige: '/demo-assets/abaya-beige.webp',
  olive: '/demo-assets/abaya-olive.webp',
  floral: '/demo-assets/abaya-floral.webp',
  kaftan: '/demo-assets/abaya-kaftan.webp',
  crochet: '/demo-assets/crochet-cream.webp',
  crochetTexture: '/demo-assets/promo-crochet.webp',
  diwali: '/demo-assets/promo-diwali.webp',
  newArrivals: '/demo-assets/promo-new-arrivals.webp',
};
const image = (url, alt = '') => ({ url, alt });
const viewNames = ['front view', 'back view', 'left-side view', 'right-side view', 'fabric detail'];

function variantImages(color) {
  const value = String(color || '').toLowerCase();
  let urls;
  if (/black|onyx|midnight/.test(value)) urls = [media.black, media.blackEmbroidered, media.hero, media.olive, media.floral];
  else if (/burgundy|wine/.test(value)) urls = [media.burgundy, media.floral, media.coffee, media.mauve, media.blackEmbroidered];
  else if (/mauve|blush|pink/.test(value)) urls = [media.mauve, media.beige, media.coffee, media.hero, media.mauve];
  else if (/olive|green/.test(value)) urls = [media.olive, media.black, media.coffee, media.hero, media.olive];
  else if (/cream|oat|natural|ivory|white|sand|beige/.test(value)) urls = [media.beige, media.crochet, media.crochetTexture, media.mauve, media.beige];
  else urls = [media.coffee, media.mauve, media.beige, media.hero, media.coffee];
  return urls.map((url, index) => image(url, `Demo ${color} garment ${viewNames[index]}`));
}

const measurementForSize = (size) => ({
  S: ['38', '54'], M: ['40', '54'], L: ['42', '56'], XL: ['44', '56'], XXL: ['46', '58'],
}[String(size).toUpperCase()] || ['', '']);

const make = (id, name, slug, categoryName, categorySlug, price, compareAtPrice, description, detail, tag, images, colors = ['Onyx'], sizes = ['S', 'M', 'L', 'XL'], featured = false, trendingOrder = 100) => ({
  _id: `demo-${id}`,
  name,
  slug,
  category: { name: categoryName, slug: categorySlug },
  price,
  compareAtPrice,
  description,
  details: detail,
  fabrics: detail.split('·').map((value) => value.trim()).filter(Boolean).slice(0, 1),
  badge: tag,
  mainImage: image(images[0], `${name} — demo main view`),
  galleryImages: images.slice(1, 5).map((url, index) => image(url, `${name} — demo detail view ${index + 1}`)),
  images: images.slice(0, 5).map((url, index) => image(url, `${name} — demo view ${index + 1}`)),
  variants: colors.flatMap((color, colorIndex) => sizes.map((size, sizeIndex) => {
    const [bust, length] = measurementForSize(size);
    return {
      _id: `${id}-${color.toLowerCase()}-${size.toLowerCase().replace(/\s/g, '-')}`,
      sku: `${id.toUpperCase()}-${colorIndex + 1}-${size}`,
      size: size === 'One size' ? 'One size' : '',
      bust,
      length,
      color,
      stock: 18 - colorIndex * 3 - (sizeIndex % 2),
      images: variantImages(color),
    };
  })),
  active: true,
  featured,
  trending: true,
  trendingOrder,
  unitsSold: Math.max(24, 180 - Math.floor(trendingOrder / 10) * 7),
  demoData: true,
  stockCount: colors.length * sizes.length * 12,
});

export const demoProducts = [
  make('layla', 'The Layla Abaya', 'the-layla-abaya', 'Abayas', 'abaya', 2890, 3490, 'A fluid, everyday abaya with a beautifully relaxed drape. Designed to move with you from slow mornings to late evenings.', 'Soft premium crepe · Relaxed silhouette · Front open · Lightweight feel', 'BESTSELLER', [media.black, media.blackEmbroidered, media.hero, media.olive, media.black], ['Onyx', 'Mocha'], ['S', 'M', 'L', 'XL'], true, 10),
  make('noor-crochet', 'Noor Crochet Set', 'noor-crochet-set', 'Crochet', 'crochet', 3250, 3890, 'An airy, hand-finished crochet set with a soft texture and an easy, graceful fit.', 'Cotton-blend crochet · Two-piece set · Breathable texture · Hand-finished details', 'NEW ARRIVAL', [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], ['Oat', 'Cream'], ['S', 'M', 'L'], true, 20),
  make('saira', 'The Saira Abaya', 'the-saira-abaya', 'Abayas', 'abaya', 3490, 4190, 'A refined silhouette with subtle texture, made for the occasions you want to remember.', 'Textured nida · Statement cuffs · Full-length silhouette · Soft inner finish', 'LIMITED EDIT', [media.burgundy, media.blackEmbroidered, media.hero, media.coffee, media.burgundy], ['Sand', 'Black'], ['S', 'M', 'L', 'XL'], true, 30),
  make('everyday-crochet', 'Everyday Crochet', 'everyday-crochet', 'Crochet', 'crochet', 2190, 2590, 'The easy layer you will keep reaching for. Lightweight, tactile, and effortlessly styled.', 'Open-knit texture · Relaxed fit · Easy layering · Soft-touch yarn', 'EVERYDAY EDIT', [media.crochetTexture, media.crochet, media.beige, media.mauve, media.crochetTexture], ['Cream', 'Taupe'], ['S', 'M', 'L'], true, 40),
  make('zara', 'Zara Occasion Abaya', 'zara-occasion-abaya', 'Abayas', 'abaya', 4290, 4990, 'A polished occasion piece with an elegant finish and generous movement through the hem.', 'Occasion crepe · Draped sleeve · Concealed fastening · Full-length', 'OCCASION', [media.blackEmbroidered, media.black, media.hero, media.floral, media.blackEmbroidered], ['Midnight', 'Espresso'], ['S', 'M', 'L', 'XL'], false, 50),
  make('cotton-crochet', 'The Cotton Crochet Layer', 'cotton-crochet-layer', 'Crochet', 'crochet', 2490, 2890, 'A softly structured crochet layer that brings texture to the simplest outfit.', 'Cotton-rich yarn · Textured open stitch · Layering piece · Easy care', 'JUST IN', [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], ['Natural', 'Black'], ['S', 'M', 'L'], false, 60),
  make('amina', 'Amina Everyday Abaya', 'amina-everyday-abaya', 'Abayas', 'abaya', 2790, 3190, 'An uncomplicated essential with a clean line, understated details, and day-long comfort.', 'Matte nida · Side pockets · Easy-care fabric · Regular fit', 'CUSTOMER FAVOURITE', [media.olive, media.black, media.hero, media.coffee, media.olive], ['Olive', 'Black'], ['S', 'M', 'L', 'XL'], false, 70),
  make('soft-knit', 'Soft Knit Crochet Dress', 'soft-knit-crochet-dress', 'Crochet', 'crochet', 2990, 3490, 'A soft, beautifully textured dress that feels considered without feeling overdone.', 'Soft knit texture · Full length · Easy movement · Layer-friendly', 'TEXTURE STORY', [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], ['Oat', 'Blush'], ['S', 'M', 'L'], false, 80),
  make('amal', 'Amal Open Abaya', 'amal-open-abaya', 'Abayas', 'abaya', 3190, 3690, 'An open-front layer with a flowing line and an easy, versatile finish.', 'Soft matte crepe · Open-front styling · Side pockets · Full-length', 'NEW SEASON', [media.coffee, media.mauve, media.hero, media.black, media.coffee], ['Mocha', 'Onyx'], ['S', 'M', 'L', 'XL'], false, 90),
  make('mira-embroidered', 'Mira Embroidered Abaya', 'mira-embroidered-abaya', 'Abayas', 'abaya', 3890, 4490, 'Fine embroidery adds a quiet statement to this modern modest silhouette.', 'Embroidered cuffs · Premium nida · Relaxed fit · Occasion-ready', 'HAND-FINISHED', [media.blackEmbroidered, media.black, media.hero, media.floral, media.blackEmbroidered], ['Onyx', 'Burgundy'], ['S', 'M', 'L', 'XL'], false, 100),
  make('hana', 'Hana Everyday Abaya', 'hana-everyday-abaya', 'Abayas', 'abaya', 2390, 2790, 'An understated wardrobe foundation with a soft hand-feel and comfortable drape.', 'Lightweight fabric · Straight silhouette · Easy-care finish · Everyday wear', 'EVERYDAY ESSENTIAL', [media.beige, media.coffee, media.mauve, media.hero, media.beige], ['Sand', 'Coffee'], ['S', 'M', 'L', 'XL'], false, 110),
  make('rania', 'Rania Pleated Kaftan', 'rania-pleated-kaftan', 'Kaftans', 'kaftans', 3590, 4190, 'A softly pleated kaftan with elegant movement and a relaxed fit.', 'Fine pleating · Relaxed kaftan shape · Soft drape · Occasion edit', 'OCCASION EDIT', [media.kaftan, media.burgundy, media.beige, media.coffee, media.kaftan], ['Mauve', 'Espresso'], ['S', 'M', 'L'], false, 120),
  make('safa', 'Safa Crochet Cape', 'safa-crochet-cape', 'Crochet', 'crochet', 1890, 2290, 'A light crochet layer that adds texture without taking away from the look.', 'Open crochet stitch · Soft cotton yarn · Layering piece · Hand-finished edge', 'TEXTURE EDIT', [media.crochetTexture, media.crochet, media.beige, media.mauve, media.crochetTexture], ['Cream', 'Natural'], ['S', 'M', 'L'], false, 130),
  make('lina', 'Lina Modest Co-ord Set', 'lina-modest-coord-set', 'Co-ord Sets', 'sets', 3390, 3990, 'A coordinated two-piece set with an easy silhouette and refined detailing.', 'Two-piece set · Soft structured fabric · Relaxed fit · Matching layers', 'CO-ORD FAVOURITE', [media.mauve, media.coffee, media.beige, media.hero, media.mauve], ['Mauve', 'Mocha'], ['S', 'M', 'L', 'XL'], false, 140),
  make('iman', 'Iman Everyday Hijab Set', 'iman-everyday-hijab-set', 'Hijabs', 'hijabs', 990, 1290, 'A coordinated hijab set in soft, versatile shades for everyday styling.', 'Soft-touch fabric · Breathable feel · Easy drape · Two-piece set', 'DAILY ESSENTIAL', [media.mauve, media.beige, media.coffee, media.olive, media.mauve], ['Mauve', 'Sand'], ['One size'], false, 150),
  make('areej', 'Areej Party Abaya', 'areej-party-abaya', 'Abayas', 'abaya', 4590, 5290, 'A graceful occasion abaya with refined embellishment and beautiful movement.', 'Embellished detailing · Fluid sleeves · Premium finish · Full-length', 'EVENT READY', [media.burgundy, media.blackEmbroidered, media.hero, media.floral, media.burgundy], ['Burgundy', 'Onyx'], ['S', 'M', 'L', 'XL'], false, 160),
  make('yusra', 'Yusra Front-Open Abaya', 'yusra-front-open-abaya', 'Abayas', 'abaya', 2990, 3490, 'A versatile front-open abaya designed for effortless layering.', 'Front-open design · Lightweight crepe · Clean finish · Side pockets', 'BESTSELLER', [media.black, media.hero, media.blackEmbroidered, media.olive, media.black], ['Black', 'Olive'], ['S', 'M', 'L', 'XL'], false, 170),
  make('noura', 'Noura Relaxed Kaftan', 'noura-relaxed-kaftan', 'Kaftans', 'kaftans', 3190, 3690, 'A comfortable kaftan with a clean neckline and relaxed, flowing shape.', 'Soft woven fabric · Relaxed cut · Easy movement · Minimal finish', 'NEW ARRIVAL', [media.coffee, media.beige, media.mauve, media.olive, media.coffee], ['Coffee', 'Sand'], ['S', 'M', 'L'], false, 180),
  make('mira-hijab', 'Mira Soft Drape Hijab', 'mira-soft-drape-hijab', 'Hijabs', 'hijabs', 690, 890, 'A soft drape hijab in a muted shade that pairs beautifully with the NOOR wardrobe.', 'Soft-touch finish · Lightweight · Easy styling · Everyday essential', 'WARDROBE STAPLE', [media.mauve, media.beige, media.coffee, media.olive, media.mauve], ['Mauve', 'Taupe'], ['One size'], false, 190),
  make('zoya', 'Zoya Occasion Co-ord', 'zoya-occasion-coord', 'Co-ord Sets', 'sets', 3990, 4590, 'A polished co-ord for occasions that call for a little extra detail.', 'Coordinated two-piece · Refined finish · Comfortable drape · Occasion-ready', 'THE EDIT', [media.beige, media.burgundy, media.coffee, media.hero, media.beige], ['Ivory', 'Burgundy'], ['S', 'M', 'L', 'XL'], false, 200),
];

export const demoCategories = [
  { _id: 'demo-cat-abaya', name: 'Abayas', slug: 'abaya', description: 'Modern classics and considered silhouettes for every day.', imageUrl: media.hero, active: true, demoData: true, subcategories: [
    { _id: 'demo-sub-everyday-abayas', name: 'Everyday Abayas', slug: 'everyday-abayas', active: true },
    { _id: 'demo-sub-occasion-abayas', name: 'Occasion Abayas', slug: 'occasion-abayas', active: true },
    { _id: 'demo-sub-open-abayas', name: 'Open Abayas', slug: 'open-abayas', active: true },
  ] },
  { _id: 'demo-cat-crochet', name: 'Crochet', slug: 'crochet', description: 'Hand-finished texture, thoughtful details and easy layers.', imageUrl: media.crochetTexture, active: true, demoData: true, subcategories: [
    { _id: 'demo-sub-crochet-sets', name: 'Crochet Sets', slug: 'crochet-sets', active: true },
    { _id: 'demo-sub-crochet-layers', name: 'Crochet Layers', slug: 'crochet-layers', active: true },
  ] },
  { _id: 'demo-cat-kaftans', name: 'Kaftans', slug: 'kaftans', description: 'Relaxed drape and quiet elegance.', imageUrl: media.kaftan, active: true, demoData: true, subcategories: [ { _id: 'demo-sub-kaftan-dresses', name: 'Kaftan Dresses', slug: 'kaftan-dresses', active: true } ] },
  { _id: 'demo-cat-sets', name: 'Co-ord Sets', slug: 'sets', description: 'Complete looks with a soft, effortless finish.', imageUrl: media.beige, active: true, demoData: true, subcategories: [ { _id: 'demo-sub-modest-coord-sets', name: 'Modest Co-ord Sets', slug: 'modest-coord-sets', active: true } ] },
  { _id: 'demo-cat-hijabs', name: 'Hijabs', slug: 'hijabs', description: 'The finishing layer for a considered wardrobe.', imageUrl: media.mauve, active: true, demoData: true, subcategories: [ { _id: 'demo-sub-hijab-sets', name: 'Hijab Sets', slug: 'hijab-sets', active: true } ] },
];


const demoSubcategoryByProduct = {
  'the-layla-abaya': ['Everyday Abayas', 'everyday-abayas'], 'the-saira-abaya': ['Occasion Abayas', 'occasion-abayas'],
  'zara-occasion-abaya': ['Occasion Abayas', 'occasion-abayas'], 'amina-everyday-abaya': ['Everyday Abayas', 'everyday-abayas'],
  'amal-open-abaya': ['Open Abayas', 'open-abayas'], 'mira-embroidered-abaya': ['Occasion Abayas', 'occasion-abayas'],
  'hana-everyday-abaya': ['Everyday Abayas', 'everyday-abayas'], 'areej-party-abaya': ['Occasion Abayas', 'occasion-abayas'],
  'yusra-front-open-abaya': ['Open Abayas', 'open-abayas'], 'noor-crochet-set': ['Crochet Sets', 'crochet-sets'],
  'everyday-crochet': ['Crochet Layers', 'crochet-layers'], 'cotton-crochet-layer': ['Crochet Layers', 'crochet-layers'],
  'safa-crochet-cape': ['Crochet Layers', 'crochet-layers'], 'soft-knit-crochet-dress': ['Crochet Sets', 'crochet-sets'],
  'rania-pleated-kaftan': ['Kaftan Dresses', 'kaftan-dresses'], 'noura-relaxed-kaftan': ['Kaftan Dresses', 'kaftan-dresses'],
  'lina-modest-coord-set': ['Modest Co-ord Sets', 'modest-coord-sets'], 'zoya-occasion-coord': ['Modest Co-ord Sets', 'modest-coord-sets'],
  'iman-everyday-hijab-set': ['Hijab Sets', 'hijab-sets'], 'mira-soft-drape-hijab': ['Hijab Sets', 'hijab-sets'],
};
for (const product of demoProducts) {
  const relation = demoSubcategoryByProduct[product.slug];
  if (relation) product.subcategory = { name: relation[0], slug: relation[1] };
}

export const demoStorefrontConfig = {
  home: {
    demoMode: true,
    heroBanner: {
      active: true,
      title: 'A softer kind of statement.',
      subtitle: 'Considered abayas, thoughtful details and handcrafted crochet for the moments that make up your day.',
      imageUrl: '/demo-assets/hero-trio.webp',
      ctaText: 'Discover the collection',
      ctaUrl: '/shop',
    },
    promoCards: [
      { id: 'demo-festive-edit', active: true, title: 'The Festive Edit', description: 'A little celebration for your wardrobe. Use DIWALI20 for a sample 20% saving.', imageUrl: media.diwali, ctaText: 'Explore the edit', ctaUrl: '/shop?category=abaya' },
      { id: 'demo-new-arrivals', active: true, title: 'New Arrivals', description: 'Fresh silhouettes, softer palettes and thoughtful finishing touches.', imageUrl: media.newArrivals, ctaText: 'Shop new pieces', ctaUrl: '/shop' },
      { id: 'demo-crochet-stories', active: true, title: 'Crochet Stories', description: 'Hand-finished texture made to bring a little character to every look.', imageUrl: media.crochetTexture, ctaText: 'Discover crochet', ctaUrl: '/shop?category=crochet' },
    ],
  },
  loadingScreen: { active: true, imageUrl: media.hero, title: 'NOOR', message: 'A softer kind of statement.' },
  checkoutCharges: [
    { key: 'shipping', label: 'Shipping', calculationType: 'fixed', value: 99, calculationBase: 'afterDiscount', freeAbove: 2499, active: true, sortOrder: 10 },
    { key: 'packaging', label: 'Premium packaging (demo)', calculationType: 'fixed', value: 25, calculationBase: 'afterDiscount', freeAbove: null, active: true, sortOrder: 20 },
    { key: 'gst_demo', label: 'Illustrative GST (demo)', calculationType: 'percentage', value: 5, calculationBase: 'afterDiscount', freeAbove: null, active: true, sortOrder: 30 },
  ],
};

export function getProductImage(product) {
  return product?.mainImage?.url || product?.images?.[0]?.url || product?.image || '';
}

export function getProductGallery(product) {
  const gallery = product?.galleryImages?.length ? product.galleryImages : (product?.images || []).slice(1);
  const all = [product?.mainImage || product?.images?.[0], ...gallery].filter(Boolean);
  return all.slice(0, 5).map((item) => typeof item === 'string' ? { url: item } : item);
}

export function getProductStock(product) {
  if (Number.isFinite(product?.stockCount)) return product.stockCount;
  return (product?.variants || []).reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0);
}
