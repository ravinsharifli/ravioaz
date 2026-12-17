import { formatAzn } from './llmsFull.mjs';

export function buildPricingSection(products, today) {
  const groups = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    if (!product) continue;
    const category = String(product.category || 'Digər Hədiyyələr').trim();
    const prices = (product.prices || []).map(Number).filter((price) => Number.isFinite(price) && price > 0);
    if (!prices.length) continue;
    const current = groups.get(category) || [];
    current.push(...prices);
    groups.set(category, current);
  }
  if (!groups.size) throw new Error('Qiymət intervalı üçün Sanity məhsul qiymətləri tapılmadı');
  const rows = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'az'))
    .map(([category, prices]) => {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      return '- ' + category + ': ' + formatAzn(min).replace('₼', '₼') + (min === max ? '' : ' – ' + formatAzn(max));
    });
  return [
    '## Məhsul Qiymətləri',
    '',
    'Qiymətlər AZN ilə, Sanity-dəki cari satış qiymətlərinə əsasən hesablanır (son yenilənmə: ' + today + ').',
    '',
    ...rows,
  ].join('\n');
}

export function replacePricingSection(existing, products, today) {
  const start = existing.indexOf('## Məhsul Qiymətləri');
  const end = existing.indexOf('## Hədiyyə Qutuları', start);
  if (start < 0 || end < 0) throw new Error('pricing.md bölmə başlıqları tapılmadı');
  return existing.slice(0, start) + buildPricingSection(products, today) + '\n\n' + existing.slice(end);
}
