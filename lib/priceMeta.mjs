import { getEffectiveUnitPrice } from './orderPricing.js';

// Google təsvirinin əvvəlinə qiymət: inject-seo.mjs (prerender) və lib/productMeta.ts (brauzer) eyni qaydanı işlədir.
const META_MAX = 160;

export function withPrice(desc, variants) {
  const prices = (variants || [])
    .map((v) => getEffectiveUnitPrice(v?.price, v?.discountPrice))
    .filter((p) => typeof p === 'number' && p > 0);
  if (!prices.length) return desc;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const out = `Qiymət: ${min === max ? min : `${min}–${max}`} AZN. ${desc}`;
  return out.length > META_MAX ? `${out.slice(0, META_MAX - 3)}...` : out;
}
