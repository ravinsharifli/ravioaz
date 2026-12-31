import { Product } from '../types';
import { getEffectiveDiscountPrice } from './orderPricing.js';

export const PRODUCTS_QUERY = `*[_type == "product"] | order(name asc) {
  _id, name, nameEn, "slug": slug.current, description, descriptionEn, material, giftOccasion, fulfillmentType,
  category->{ name },
  "audienceCategories": audienceCategories[]->slug.current,
  variants[] {
    modelName, colorName, price, discountPrice, inStock,
    images[]{ asset->{ url }, alt }
  },
  allowBoxSelection,
  customBoxOptions[]{ id, name, desc, price, isActive, "imageUrl": image.asset->url },
  hasCoupons, coupons[]{ code, discountValue }
}`;

export const SINGLE_PRODUCT_QUERY = `*[_type == "product" && slug.current == $slug][0]{
  _id, name, nameEn, "slug": slug.current, description, descriptionEn,
  seoTitle, seoDescription, h1Override, material, giftOccasion, fulfillmentType,
  category->{ name },
  "audienceCategories": audienceCategories[]->slug.current,
  variants[] {
    modelName, colorName, price, discountPrice, inStock,
    images[]{ asset->{ url }, alt }
  },
  allowBoxSelection,
  customBoxOptions[]{ id, name, desc, price, isActive, "imageUrl": image.asset->url },
  hasCoupons, coupons[]{ code, discountValue },
  reviews[]{ name, rating, text, date, isActive, "photoUrl": photo.asset->url }
}`;

export const SETTINGS_QUERY = `*[_type == "siteSettings" && _id == "siteSettings"][0]{
  bulkDiscountPerUnit,
  "categoryTranslations": *[_type == "category"]{ name, nameEn },
  "audienceCategories": *[_type == "audienceCategory" && isActive != false] | order(order asc, name asc) {
    name, nameEn, description, descriptionEn, seoTitle, seoDescription, "slug": slug.current
  },
  "metroSchedule": {
    "stations": metroSchedule[]{
      name,
      isActive,
      "daySchedules": daySchedules[]{
        day,
        allDayOpen,
        timeSlots
      }
    }
  },
  "reelPosts": reelPosts[isActive != false]{
    label, title, subtitle, ctaText,
    "imageUrl": image.asset->url,
    "slug": product->slug.current
  },
  "heroSlides": heroSlides[isActive != false]{
    label, title, subtitle, ctaText,
    "imageUrl": image.asset->url
  },
  "campaignBanner": campaignBanner{
    isActive, title, subtitle, ctaText,
    "imageUrl": image.asset->url,
    "linkedProductSlug": linkedProduct->slug.current
  },
  "featuredProduct": featuredProduct{
    isActive, badgeText,
    "productSlug": product->slug.current
  }
}`;

export function mapSanityProduct(raw: any): Product {
  const variants = (raw.variants || []).map((v: any) => ({
    modelName: v.modelName || '',
    colorName: v.colorName || '',
    images: (v.images || [])
      .map((img: any) => (img?.asset?.url ? img.asset.url : typeof img === 'string' ? img : ''))
      .filter(Boolean),
    imageAlts: (v.images || []).map((img: any) => img?.alt || ''),
    price: v.price ?? 0,
    discountPrice: getEffectiveDiscountPrice(v.price, v.discountPrice),
    inStock: v.inStock !== false,
  }));
  return {
    id: raw._id,
    name: raw.name,
    nameEn: raw.nameEn || undefined,
    slug: (raw.slug || '').trim().toLowerCase(),
    category: raw.category?.name || '',
    audienceCategories: (raw.audienceCategories || []).filter(Boolean),
    description: raw.description || '',
    descriptionEn: raw.descriptionEn || undefined,
    seoTitle: raw.seoTitle || undefined,
    seoDescription: raw.seoDescription || undefined,
    h1Override: raw.h1Override || undefined,
    material: raw.material || undefined,
    giftOccasion: (raw.giftOccasion || []).filter(Boolean),
    fulfillmentType: raw.fulfillmentType === 'readyStock' ? 'readyStock' : 'madeToOrder',
    variants,
    allowBoxSelection: raw.allowBoxSelection !== false,
    customBoxOptions: (raw.customBoxOptions || [])
      .filter((b: any) => b.isActive !== false)
      .map((b: any) => ({
        id: b.id && b.id.trim() ? b.id.trim() : b.name,
        name: b.name,
        desc: b.desc || '',
        price: b.price ?? 0,
        imageUrl: b.imageUrl || null,
      })),
    hasCoupons: raw.hasCoupons || false,
    coupons: raw.hasCoupons ? (raw.coupons || []) : [],
    reviews: (raw.reviews || [])
      .filter((r: any) => r.isActive !== false && r.name && r.text)
      .map((r: any) => ({
        name: r.name,
        rating: r.rating ?? 5,
        text: r.text,
        date: r.date || '',
        photoUrl: r.photoUrl || undefined,
        isActive: r.isActive !== false,
      })),
  };
}
