import { Product } from '../types';
import { localizedProductName, localizedProductDescription } from './productLocale';

import { withPrice, clipMetaText } from './priceMeta.mjs';

const META_MAX = 160;

/** Google / OG üçün məhsul description mətni (dilə görə) */
export function getProductMetaDescription(product: Product, lang: 'az' | 'en' = 'az'): string {
  const base = baseMetaDescription(product, lang);
  return lang === 'az' ? withPrice(base, product.variants) : base;
}

function baseMetaDescription(product: Product, lang: 'az' | 'en'): string {
  // Sanity-də 🔍 Qısa təsvir doldurulubsa, əvvəlcə o işlənir
  if (lang === 'az' && product.seoDescription && product.seoDescription.trim().length >= 20) {
    const seo = product.seoDescription.trim();
    return clipMetaText(seo, META_MAX);
  }
  const raw = localizedProductDescription(product, lang).trim();
  if (raw && raw.length >= 20) {
    return clipMetaText(raw, META_MAX);
  }
  const name = localizedProductName(product, lang);
  return lang === 'en'
    ? `${name} — a gift option from Ravio. Personalization options are listed on the product page. Free delivery across Azerbaijan.`
    : `${name} — Ravio-da hədiyyə seçimi. Fərdiləşdirmə imkanları məhsul səhifəsində göstərilir. Standart çatdırılma 3 gün ərzində ödənişsizdir.`;
}

/** Google-da görünən başlıq (Sanity-də 🔍 Qısa başlıq doldurulubsa, o işlənir) */
export function getProductSeoTitle(product: Product, lang: 'az' | 'en' = 'az'): string {
  if (lang === 'az' && product.seoTitle && product.seoTitle.trim()) {
    return product.seoTitle.trim();
  }
  const name = localizedProductName(product, lang);
  const clean = name.replace(/\s*\|\s*Ravio\s*$/i, '').trim();
  return `${clean} | Ravio`;
}

/** Səhifədə H1 kimi görünən başlıq (Sanity-də 📝 Uzun başlıq doldurulubsa, o işlənir) */
export function getProductH1(product: Product, lang: 'az' | 'en' = 'az'): string {
  if (lang === 'az' && product.h1Override && product.h1Override.trim()) {
    return product.h1Override.trim();
  }
  return localizedProductName(product, lang);
}
