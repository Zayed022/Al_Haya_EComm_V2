import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { connectDatabase } from '../config/db.js';

const asset = (name) => `/demo-assets/${name}.webp`;
const media = {
  hero: asset('hero-abaya'),
  trio: asset('hero-trio'),
  black: asset('abaya-black'),
  blackEmbroidered: asset('abaya-black-embroidered'),
  mauve: asset('abaya-mauve'),
  burgundy: asset('abaya-burgundy'),
  coffee: asset('abaya-coffee'),
  beige: asset('abaya-beige'),
  olive: asset('abaya-olive'),
  floral: asset('abaya-floral'),
  kaftan: asset('abaya-kaftan'),
  crochet: asset('crochet-cream'),
  crochetTexture: asset('promo-crochet'),
  diwali: asset('promo-diwali'),
  newArrivals: asset('promo-new-arrivals'),
};

export const demoCategories = [
  { name: 'Abayas', slug: 'abaya', description: 'Modern classics and considered silhouettes for every day.', imageUrl: media.hero, active: true, demoData: true },
  { name: 'Crochet', slug: 'crochet', description: 'Hand-finished texture, thoughtful details and easy layers.', imageUrl: media.crochetTexture, active: true, demoData: true },
  { name: 'Kaftans', slug: 'kaftans', description: 'Relaxed drape and quiet elegance for slower moments.', imageUrl: media.kaftan, active: true, demoData: true },
  { name: 'Co-ord Sets', slug: 'sets', description: 'Complete looks with a soft, effortless finish.', imageUrl: media.beige, active: true, demoData: true },
  { name: 'Hijabs', slug: 'hijabs', description: 'The finishing layer for a considered wardrobe.', imageUrl: media.mauve, active: true, demoData: true },
];

const demoSubcategories = [
  { name: 'Everyday Abayas', slug: 'everyday-abayas', parentSlug: 'abaya', description: 'Comfort-led pieces for everyday dressing.', imageUrl: media.olive },
  { name: 'Occasion Abayas', slug: 'occasion-abayas', parentSlug: 'abaya', description: 'Elevated silhouettes for special moments.', imageUrl: media.burgundy },
  { name: 'Open Abayas', slug: 'open-abayas', parentSlug: 'abaya', description: 'Layer-friendly front-open styles.', imageUrl: media.black },
  { name: 'Crochet Sets', slug: 'crochet-sets', parentSlug: 'crochet', description: 'Coordinated crochet pieces and sets.', imageUrl: media.crochet },
  { name: 'Crochet Layers', slug: 'crochet-layers', parentSlug: 'crochet', description: 'Lightweight layers and textured overlays.', imageUrl: media.crochetTexture },
  { name: 'Kaftan Dresses', slug: 'kaftan-dresses', parentSlug: 'kaftans', description: 'Relaxed kaftan silhouettes.', imageUrl: media.kaftan },
  { name: 'Co-ord Sets', slug: 'modest-coord-sets', parentSlug: 'sets', description: 'Coordinated two-piece looks.', imageUrl: media.beige },
  { name: 'Hijab Sets', slug: 'hijab-sets', parentSlug: 'hijabs', description: 'Coordinated everyday hijab pieces.', imageUrl: media.mauve },
];

const subcategoryForProduct = {
  'the-layla-abaya': 'everyday-abayas', 'the-saira-abaya': 'occasion-abayas', 'zara-occasion-abaya': 'occasion-abayas',
  'amina-everyday-abaya': 'everyday-abayas', 'amal-open-abaya': 'open-abayas', 'mira-embroidered-abaya': 'occasion-abayas',
  'hana-everyday-abaya': 'everyday-abayas', 'areej-party-abaya': 'occasion-abayas', 'yusra-front-open-abaya': 'open-abayas',
  'noor-crochet-set': 'crochet-sets', 'everyday-crochet': 'crochet-layers', 'cotton-crochet-layer': 'crochet-layers',
  'safa-crochet-cape': 'crochet-layers', 'soft-knit-crochet-dress': 'crochet-sets',
  'rania-pleated-kaftan': 'kaftan-dresses', 'noura-relaxed-kaftan': 'kaftan-dresses',
  'lina-modest-coord-set': 'modest-coord-sets', 'zoya-occasion-coord': 'modest-coord-sets',
  'iman-everyday-hijab-set': 'hijab-sets', 'mira-soft-drape-hijab': 'hijab-sets',
};

const measurementForSize = (size) => ({ S: ['38', '54'], M: ['40', '54'], L: ['42', '56'], XL: ['44', '56'], XXL: ['46', '58'] }[String(size).toUpperCase()] || ['', '']);

const catalog = [
  { name: 'The Layla Abaya', slug: 'the-layla-abaya', category: 'abaya', price: 2890, compareAtPrice: 3490, description: 'A fluid, everyday abaya with a beautifully relaxed drape. Designed to move with you from slow mornings to late evenings.', details: 'Soft premium crepe · Relaxed silhouette · Front open · Lightweight feel', badge: 'BESTSELLER', images: [media.black, media.blackEmbroidered, media.hero, media.olive, media.black], colors: ['Onyx', 'Mocha'], sizes: ['S', 'M', 'L', 'XL'], featured: true },
  { name: 'Noor Crochet Set', slug: 'noor-crochet-set', category: 'crochet', price: 3250, compareAtPrice: 3890, description: 'An airy, hand-finished crochet set with a soft texture and an easy, graceful fit.', details: 'Cotton-blend crochet · Two-piece set · Breathable texture · Hand-finished details', badge: 'NEW ARRIVAL', images: [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], colors: ['Oat', 'Cream'], sizes: ['S', 'M', 'L'], featured: true },
  { name: 'The Saira Abaya', slug: 'the-saira-abaya', category: 'abaya', price: 3490, compareAtPrice: 4190, description: 'A refined silhouette with subtle texture, made for the occasions you want to remember.', details: 'Textured nida · Statement cuffs · Full-length silhouette · Soft inner finish', badge: 'LIMITED EDIT', images: [media.burgundy, media.blackEmbroidered, media.hero, media.coffee, media.burgundy], colors: ['Sand', 'Black'], sizes: ['S', 'M', 'L', 'XL'], featured: true },
  { name: 'Everyday Crochet', slug: 'everyday-crochet', category: 'crochet', price: 2190, compareAtPrice: 2590, description: 'The easy layer you will keep reaching for. Lightweight, tactile, and effortlessly styled.', details: 'Open-knit texture · Relaxed fit · Easy layering · Soft-touch yarn', badge: 'EVERYDAY EDIT', images: [media.crochetTexture, media.crochet, media.beige, media.mauve, media.crochetTexture], colors: ['Cream', 'Taupe'], sizes: ['S', 'M', 'L'], featured: true },
  { name: 'Zara Occasion Abaya', slug: 'zara-occasion-abaya', category: 'abaya', price: 4290, compareAtPrice: 4990, description: 'A polished occasion piece with an elegant finish and generous movement through the hem.', details: 'Occasion crepe · Draped sleeve · Concealed fastening · Full-length', badge: 'OCCASION', images: [media.blackEmbroidered, media.black, media.hero, media.floral, media.blackEmbroidered], colors: ['Midnight', 'Espresso'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'The Cotton Crochet Layer', slug: 'cotton-crochet-layer', category: 'crochet', price: 2490, compareAtPrice: 2890, description: 'A softly structured crochet layer that brings texture to the simplest outfit.', details: 'Cotton-rich yarn · Textured open stitch · Layering piece · Easy care', badge: 'JUST IN', images: [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], colors: ['Natural', 'Black'], sizes: ['S', 'M', 'L'] },
  { name: 'Amina Everyday Abaya', slug: 'amina-everyday-abaya', category: 'abaya', price: 2790, compareAtPrice: 3190, description: 'An uncomplicated essential with a clean line, understated details, and day-long comfort.', details: 'Matte nida · Side pockets · Easy-care fabric · Regular fit', badge: 'CUSTOMER FAVOURITE', images: [media.olive, media.black, media.hero, media.coffee, media.olive], colors: ['Olive', 'Black'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Soft Knit Crochet Dress', slug: 'soft-knit-crochet-dress', category: 'crochet', price: 2990, compareAtPrice: 3490, description: 'A soft, beautifully textured dress that feels considered without feeling overdone.', details: 'Soft knit texture · Full length · Easy movement · Layer-friendly', badge: 'TEXTURE STORY', images: [media.crochet, media.crochetTexture, media.beige, media.mauve, media.crochet], colors: ['Oat', 'Blush'], sizes: ['S', 'M', 'L'] },
  { name: 'Amal Open Abaya', slug: 'amal-open-abaya', category: 'abaya', price: 3190, compareAtPrice: 3690, description: 'An open-front layer with a flowing line and an easy, versatile finish.', details: 'Soft matte crepe · Open-front styling · Side pockets · Full-length', badge: 'NEW SEASON', images: [media.coffee, media.mauve, media.hero, media.black, media.coffee], colors: ['Mocha', 'Onyx'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Mira Embroidered Abaya', slug: 'mira-embroidered-abaya', category: 'abaya', price: 3890, compareAtPrice: 4490, description: 'Fine embroidery adds a quiet statement to this modern modest silhouette.', details: 'Embroidered cuffs · Premium nida · Relaxed fit · Occasion-ready', badge: 'HAND-FINISHED', images: [media.blackEmbroidered, media.black, media.hero, media.floral, media.blackEmbroidered], colors: ['Onyx', 'Burgundy'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Hana Everyday Abaya', slug: 'hana-everyday-abaya', category: 'abaya', price: 2390, compareAtPrice: 2790, description: 'An understated wardrobe foundation with a soft hand-feel and comfortable drape.', details: 'Lightweight fabric · Straight silhouette · Easy-care finish · Everyday wear', badge: 'EVERYDAY ESSENTIAL', images: [media.beige, media.coffee, media.mauve, media.hero, media.beige], colors: ['Sand', 'Coffee'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Rania Pleated Kaftan', slug: 'rania-pleated-kaftan', category: 'kaftans', price: 3590, compareAtPrice: 4190, description: 'A softly pleated kaftan with elegant movement and a relaxed fit.', details: 'Fine pleating · Relaxed kaftan shape · Soft drape · Occasion edit', badge: 'OCCASION EDIT', images: [media.kaftan, media.burgundy, media.beige, media.coffee, media.kaftan], colors: ['Mauve', 'Espresso'], sizes: ['S', 'M', 'L'] },
  { name: 'Safa Crochet Cape', slug: 'safa-crochet-cape', category: 'crochet', price: 1890, compareAtPrice: 2290, description: 'A light crochet layer that adds texture without taking away from the look.', details: 'Open crochet stitch · Soft cotton yarn · Layering piece · Hand-finished edge', badge: 'TEXTURE EDIT', images: [media.crochetTexture, media.crochet, media.beige, media.mauve, media.crochetTexture], colors: ['Cream', 'Natural'], sizes: ['S', 'M', 'L'] },
  { name: 'Lina Modest Co-ord Set', slug: 'lina-modest-coord-set', category: 'sets', price: 3390, compareAtPrice: 3990, description: 'A coordinated two-piece set with an easy silhouette and refined detailing.', details: 'Two-piece set · Soft structured fabric · Relaxed fit · Matching layers', badge: 'CO-ORD FAVOURITE', images: [media.mauve, media.coffee, media.beige, media.hero, media.mauve], colors: ['Mauve', 'Mocha'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Iman Everyday Hijab Set', slug: 'iman-everyday-hijab-set', category: 'hijabs', price: 990, compareAtPrice: 1290, description: 'A coordinated hijab set in soft, versatile shades for everyday styling.', details: 'Soft-touch fabric · Breathable feel · Easy drape · Two-piece set', badge: 'DAILY ESSENTIAL', images: [media.mauve, media.beige, media.coffee, media.olive, media.mauve], colors: ['Mauve', 'Sand'], sizes: ['One size'] },
  { name: 'Areej Party Abaya', slug: 'areej-party-abaya', category: 'abaya', price: 4590, compareAtPrice: 5290, description: 'A graceful occasion abaya with refined embellishment and beautiful movement.', details: 'Embellished detailing · Fluid sleeves · Premium finish · Full-length', badge: 'EVENT READY', images: [media.burgundy, media.blackEmbroidered, media.hero, media.floral, media.burgundy], colors: ['Burgundy', 'Onyx'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Yusra Front-Open Abaya', slug: 'yusra-front-open-abaya', category: 'abaya', price: 2990, compareAtPrice: 3490, description: 'A versatile front-open abaya designed for effortless layering.', details: 'Front-open design · Lightweight crepe · Clean finish · Side pockets', badge: 'BESTSELLER', images: [media.black, media.hero, media.blackEmbroidered, media.olive, media.black], colors: ['Black', 'Olive'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Noura Relaxed Kaftan', slug: 'noura-relaxed-kaftan', category: 'kaftans', price: 3190, compareAtPrice: 3690, description: 'A comfortable kaftan with a clean neckline and relaxed, flowing shape.', details: 'Soft woven fabric · Relaxed cut · Easy movement · Minimal finish', badge: 'NEW ARRIVAL', images: [media.coffee, media.beige, media.mauve, media.olive, media.coffee], colors: ['Coffee', 'Sand'], sizes: ['S', 'M', 'L'] },
  { name: 'Mira Soft Drape Hijab', slug: 'mira-soft-drape-hijab', category: 'hijabs', price: 690, compareAtPrice: 890, description: 'A soft drape hijab in a muted shade that pairs beautifully with the NOOR wardrobe.', details: 'Soft-touch finish · Lightweight · Easy styling · Everyday essential', badge: 'WARDROBE STAPLE', images: [media.mauve, media.beige, media.coffee, media.olive, media.mauve], colors: ['Mauve', 'Taupe'], sizes: ['One size'] },
  { name: 'Zoya Occasion Co-ord', slug: 'zoya-occasion-coord', category: 'sets', price: 3990, compareAtPrice: 4590, description: 'A polished co-ord for occasions that call for a little extra detail.', details: 'Coordinated two-piece · Refined finish · Comfortable drape · Occasion-ready', badge: 'THE EDIT', images: [media.beige, media.burgundy, media.coffee, media.hero, media.beige], colors: ['Ivory', 'Burgundy'], sizes: ['S', 'M', 'L', 'XL'] },
];

const viewLabels = ['front view', 'back view', 'left-side view', 'right-side view', 'fabric and detail view'];
const legacyDemoCategorySlugs = new Set(['abaya', 'crochet']);
const legacyDemoProductSlugs = new Set(catalog.slice(0, 8).map((item) => item.slug));
function galleryForColor(color) {
  const value = String(color || '').toLowerCase();
  let files;
  if (/black|onyx|midnight/.test(value)) files = [media.black, media.blackEmbroidered, media.hero, media.olive, media.floral];
  else if (/burgundy|wine/.test(value)) files = [media.burgundy, media.floral, media.coffee, media.mauve, media.blackEmbroidered];
  else if (/mauve|blush|pink/.test(value)) files = [media.mauve, media.beige, media.coffee, media.hero, media.mauve];
  else if (/olive|green/.test(value)) files = [media.olive, media.black, media.coffee, media.hero, media.olive];
  else if (/cream|oat|natural|ivory|white|sand|beige/.test(value)) files = [media.beige, media.crochet, media.crochetTexture, media.mauve, media.beige];
  else files = [media.coffee, media.mauve, media.beige, media.hero, media.coffee];
  return files.map((url, index) => ({ url, alt: `Demo ${color} garment ${viewLabels[index]}` }));
}

export async function seedCatalog() {
  const categoryMap = {};
  for (const categoryData of demoCategories) {
    const existing = await Category.findOne({ slug: categoryData.slug });
    let category = existing;
    if (!existing || existing.demoData || legacyDemoCategorySlugs.has(categoryData.slug) || process.env.DEMO_SEED_OVERWRITE === 'true') {
      category = await Category.findOneAndUpdate(
        { slug: categoryData.slug },
        { $set: { ...categoryData, parentCategory: null } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      );
    } else {
      console.log(`Preserved existing non-demo category: ${categoryData.slug}`);
    }
    categoryMap[category.slug] = category;
  }

  const subcategoryMap = {};
  for (const subcategoryData of demoSubcategories) {
    const parent = categoryMap[subcategoryData.parentSlug];
    const { parentSlug, ...fields } = subcategoryData;
    const existing = await Category.findOne({ slug: fields.slug });
    if (!existing || existing.demoData || process.env.DEMO_SEED_OVERWRITE === 'true') {
      const category = await Category.findOneAndUpdate(
        { slug: fields.slug },
        { $set: { ...fields, parentCategory: parent._id, active: true, demoData: true } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      );
      subcategoryMap[category.slug] = category;
    } else {
      subcategoryMap[existing.slug] = existing;
      console.log(`Preserved existing non-demo subcategory: ${fields.slug}`);
    }
  }

  for (const [index, item] of catalog.entries()) {
    const { images, colors, sizes, category, ...details } = item;
    const colorGalleries = colors.map((color) => ({ color, images: galleryForColor(color) }));
    const variants = colors.flatMap((color, colorIndex) => sizes.map((size, sizeIndex) => {
      const [bust, length] = measurementForSize(size);
      return {
        sku: `${item.slug.toUpperCase().replace(/-/g, '').slice(0, 10)}-${colorIndex + 1}-${String(size).toUpperCase().replace(/\s+/g, '')}`,
        color, size: ['One size'].includes(size) ? 'One size' : '', bust, length,
        stock: Math.max(7, 18 - colorIndex * 3 - (sizeIndex % 3)),
      };
    }));
    const subcategorySlug = subcategoryForProduct[item.slug];
    const fabric = String(item.details || '').split('·')[0].trim();
    const record = {
      ...details,
      category: categoryMap[category]._id,
      subcategory: subcategoryMap[subcategorySlug]?._id || null,
      fabrics: fabric ? [fabric] : [],
      mainImage: { url: images[0], alt: `${item.name} demo main product view` },
      galleryImages: images.slice(1, 5).map((url, galleryIndex) => ({ url, alt: `${item.name} demo detail view ${galleryIndex + 1}` })),
      colorGalleries,
      images: [],
      variants,
      active: true,
      featured: Boolean(item.featured),
      trending: true,
      trendingOrder: (index + 1) * 10,
      unitsSold: Math.max(24, 320 - index * 13),
      demoData: true,
    };
    const existingProduct = await Product.findOne({ slug: item.slug }).select('demoData').lean();
    if (existingProduct && !existingProduct.demoData && !legacyDemoProductSlugs.has(item.slug) && process.env.DEMO_SEED_OVERWRITE !== 'true') {
      console.log(`Preserved existing non-demo product: ${item.slug}`);
      continue;
    }
    await Product.findOneAndUpdate(
      { slug: item.slug },
      { $set: record },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
  }
  console.log(`Demo catalogue seed processed ${catalog.length} sample products across ${demoCategories.length} categories. Existing non-demo products were preserved unless DEMO_SEED_OVERWRITE=true.`);
  return { categoryMap, subcategoryMap, productCount: catalog.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  connectDatabase()
    .then(seedCatalog)
    .catch((error) => { console.error('Demo catalogue seed failed:', error); process.exitCode = 1; })
    .finally(async () => { const mongoose = await import('mongoose'); await mongoose.default.disconnect().catch(() => {}); });
}
