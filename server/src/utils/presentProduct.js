export function presentProduct(product) {
  const record = typeof product?.toObject === 'function' ? product.toObject() : { ...product };
  const legacyImages = Array.isArray(record.images) ? record.images : [];
  const mainImage = record.mainImage?.url ? record.mainImage : (legacyImages[0] || { url: '', alt: record.name || 'Product image' });
  const existingGallery = Array.isArray(record.galleryImages) && record.galleryImages.length
    ? record.galleryImages
    : legacyImages.slice(1, 5);
  const galleryImages = existingGallery.slice(0, 4);
  const variants = record.variants || [];
  const savedGroups = Array.isArray(record.colorGalleries) ? record.colorGalleries : [];
  const groupMap = new Map(savedGroups.map((group) => [String(group.color || '').trim().toLowerCase(), group]));
  // Compatibility for catalogue records saved before product-level colour galleries existed.
  for (const variant of variants) {
    const key = String(variant.color || '').trim().toLowerCase();
    if (!key || groupMap.has(key)) continue;
    const images = Array.isArray(variant.images) && variant.images.length
      ? variant.images.slice(0, 5)
      : (variant.image?.url ? [variant.image] : []);
    if (images.length) groupMap.set(key, { color: variant.color, images });
  }
  const colorGalleries = [...groupMap.values()];
  const normalizedVariants = variants.map((variant) => {
    const group = groupMap.get(String(variant.color || '').trim().toLowerCase());
    return {
      ...variant,
      bust: variant.bust || '',
      length: variant.length || '',
      images: Array.isArray(variant.images) && variant.images.length ? variant.images : (group?.images || (variant.image?.url ? [variant.image] : [])),
    };
  });
  return {
    ...record,
    fabrics: Array.isArray(record.fabrics) ? record.fabrics : [],
    colorGalleries,
    mainImage,
    galleryImages,
    images: [mainImage, ...galleryImages],
    variants: normalizedVariants,
    stockCount: normalizedVariants.reduce((total, variant) => total + Math.max(0, Number(variant.stock) || 0), 0),
  };
}
