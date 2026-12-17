import { getEffectiveUnitPrice } from './orderPricing.js';

const META_MAX = 160;

/** Truncate metadata at a word boundary and remove obsolete price prefix. */
export function clipMetaText(value, max = META_MAX) {
  const text = String(value ?? '').replace(/^Qiymət:\s*/i, '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const lastSpace = cut.lastIndexOf(' ');
  const safeCut = lastSpace > max * 0.65 ? cut.slice(0, lastSpace) : cut;
  return safeCut.trim() + '…';
}

export function withPrice(desc, variants) {
  const prices = (variants || [])
    .map((v) => getEffectiveUnitPrice(v?.price, v?.discountPrice))
    .filter((p) => typeof p === 'number' && p > 0);
  const cleanDesc = String(desc ?? '').replace(/^Qiymət:\s*/i, '').trim();
  if (!prices.length) return clipMetaText(cleanDesc, META_MAX);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const priceText = min === max ? String(min) : String(min) + '–' + String(max);
  const suffix = ' Qiymət ' + priceText + ' AZN.';
  const available = Math.max(1, META_MAX - suffix.length);
  const clipped = clipMetaText(cleanDesc, available).replace(/[.!?…]+$/, '');
  return (clipped + suffix).trim();
}
