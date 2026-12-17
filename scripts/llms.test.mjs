// scripts/llms.test.mjs — llms-full.txt qurucusunun sadə yoxlaması (şəbəkəsiz). `npm test` işlədir.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLlmsFull, formatAzn } from '../lib/llmsFull.mjs';
import { buildPricingSection, replacePricingSection } from '../lib/pricingMarkdown.mjs';

assert.equal(formatAzn(19.9), '19.90₼');
assert.equal(formatAzn(4.9), '4.90₼');

const out = buildLlmsFull(
  [
    { name: 'Polad Qolbaq', slug: 'polad-qolbaq', category: 'Qolbaqlar', prices: [19.9, 24.9], desc: 'Lazer yazılı qolbaq.' },
    { name: 'Tək Qiymətli', slug: 'tek', category: 'Qolbaqlar', prices: [9.99] },
    { name: 'Qiymətsiz', slug: 'qiymetsiz', category: 'Breloklar', prices: [] },
    { name: '', slug: 'bos' },
    null,
  ],
  '2026-11-21',
);

assert.ok(out.includes('## Qolbaqlar (2 məhsul)'));
assert.ok(out.includes('## Breloklar (1 məhsul)'));
assert.ok(out.includes('[Polad Qolbaq](https://ravio.az/mehsullar/polad-qolbaq) — 19.90₼ – 24.90₼. Lazer yazılı qolbaq.'));
assert.ok(out.includes('[Tək Qiymətli](https://ravio.az/mehsullar/tek) — 9.99₼'));
assert.ok(out.includes('qiymət səhifədə'));
assert.ok(out.includes('Cəmi 3 məhsul'));
assert.ok(!out.includes('/mehsullar/bos'));

const pricingSection = buildPricingSection([
  { category: 'Breloklar', prices: [16.9, 25] },
  { category: 'Qolbaqlar', prices: [9.99, 34.9] },
], '2026-12-17');
assert.ok(pricingSection.includes('Breloklar: 16.90₼ – 25.00₼'));
assert.ok(pricingSection.includes('Qolbaqlar: 9.99₼ – 34.90₼'));
const updatedPricing = replacePricingSection('# Ravio\n\n## Məhsul Qiymətləri\nold\n\n## Hədiyyə Qutuları\nkeep', [
  { category: 'Breloklar', prices: [16.9, 25] },
], '2026-12-17');
assert.ok(updatedPricing.includes('Breloklar: 16.90₼ – 25.00₼'));
assert.ok(updatedPricing.includes('## Hədiyyə Qutuları\nkeep'));
assert.ok(readFileSync(new URL('../generate-llms.mjs', import.meta.url), 'utf8').includes('discountPrice > 0 && discountPrice < price'));
console.log('✅ llms.test.mjs keçdi');
