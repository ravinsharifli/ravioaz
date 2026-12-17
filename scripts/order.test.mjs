import assert from 'node:assert/strict';
import { computeLine, getEffectiveDiscountPrice, getEffectiveUnitPrice } from '../lib/orderPricing.js';
import { buildProductSchema } from '../lib/productSchema.mjs';

assert.equal(getEffectiveDiscountPrice(25, 16.9), 16.9);
assert.equal(getEffectiveDiscountPrice(25, 25.49), undefined);
assert.equal(getEffectiveDiscountPrice(25, 0), undefined);
assert.equal(getEffectiveDiscountPrice(0, 1), undefined);
assert.equal(getEffectiveUnitPrice(25, 25.49), 25);

const line = computeLine({ baseUnit: getEffectiveUnitPrice(25, 25.49), quantity: 1 });
assert.equal(line.finalPrice, 25);

const schema = buildProductSchema({
  name: 'Lipa Brelok',
  url: 'https://ravio.az/mehsullar/lipa-brelok-minimalist-metal',
  variantPrices: [{ price: 25, discountPrice: 25.49, inStock: true }],
});
assert.equal(schema.offers.price, '25');
assert.notEqual(schema.offers.price, '25.49');

const validSchema = buildProductSchema({
  name: 'Lipa Brelok',
  url: 'https://ravio.az/mehsullar/lipa-brelok-minimalist-metal',
  variantPrices: [{ price: 25, discountPrice: 16.9, inStock: true }],
});
assert.equal(validSchema.offers.price, '16.9');

console.log('PASS pricing: invalid discount prices are ignored');
