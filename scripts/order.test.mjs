import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateDeposit, computeLine, getEffectiveDiscountPrice, getEffectiveUnitPrice } from '../lib/orderPricing.js';
import { reconcileCartItem } from '../lib/cartReconciliation.mjs';
import { buildProductSchema } from '../lib/productSchema.mjs';

assert.equal(getEffectiveDiscountPrice(25, 16.9), 16.9);
assert.equal(getEffectiveDiscountPrice(25, 25.49), undefined);
assert.equal(getEffectiveDiscountPrice(25, 0), undefined);
assert.equal(getEffectiveDiscountPrice(0, 1), undefined);
assert.equal(getEffectiveUnitPrice(25, 25.49), 25);
assert.equal(calculateDeposit(51.98), 25.99);
assert.equal(calculateDeposit(36), 18);
assert.equal(calculateDeposit(0), 0);

const line = computeLine({ baseUnit: getEffectiveUnitPrice(25, 25.49), quantity: 1 });
assert.equal(line.finalPrice, 25);


function referenceLine({ baseUnit, quantity, boxFee = 0, customerType = null, couponValue = 0, bulkPerUnit = 0 }) {
  const q = Math.max(1, Math.floor(quantity) || 1);
  const bulkOff = q >= 2 ? bulkPerUnit : 0;
  const effectiveUnit = Math.max(0, baseUnit - bulkOff);
  const bulkDiscTotal = bulkOff * q;
  const productSub = effectiveUnit * q + boxFee;
  const discRate = customerType === 'loyal' ? 20 : customerType === 'new' ? 10 : 0;
  const customerDisc = customerType ? Math.round(productSub * discRate / 100 * 100) / 100 : 0;
  const couponBase = productSub - customerDisc;
  const couponDiscount = couponValue > 0 ? Math.min(couponValue, couponBase) : 0;
  const finalPrice = Math.max(0, couponBase - couponDiscount);
  return { quantity: q, effectiveUnit, bulkDiscTotal, productSub, customerDisc, couponDiscount, finalPrice };
}
for (const input of [
  { baseUnit: 25, quantity: 1 },
  { baseUnit: 25, quantity: 2, bulkPerUnit: 1 },
  { baseUnit: 25, quantity: 3, boxFee: 6.5, customerType: 'new', couponValue: 2, bulkPerUnit: 1 },
  { baseUnit: 16.9, quantity: 2, boxFee: 8, customerType: 'loyal', couponValue: 4.33, bulkPerUnit: 1.25 },
]) {
  assert.deepEqual(computeLine(input), referenceLine(input));
}
const productPageSource = readFileSync(new URL('../components/ProductPage.tsx', import.meta.url), 'utf8');
assert.ok(productPageSource.includes('const amount = bulkDiscountPerUnit;'), 'bulk price label reads Sanity bulkDiscountPerUnit');

const savedItem = {
  cartId: 'cart-1', productId: 'p1', productName: 'Köhnə ad', variantIndex: 0,
  modelName: 'Sadə', colorName: 'Qara', images: [], price: 20, discountPrice: 18,
  quantity: 2, customerName: '', phone: '', birthDate: '', isGift: false,
  customerType: null, deliveryType: 'standard', deliveryDetails: '',
  boxPrice: 0, finalTotal: 36, behAmount: 18,
};
const currentProduct = {
  id: 'p1', name: 'Cari ad', variants: [{ modelName: 'Yeni model', colorName: 'Gümüşü', images: [], price: 25, discountPrice: 20, inStock: true }],
  customBoxOptions: [], coupons: [],
};
const reconciled = reconcileCartItem(savedItem, [currentProduct], 1);
assert.equal(reconciled.price, 25);
assert.equal(reconciled.discountPrice, 20);
assert.equal(reconciled.finalTotal, 38);
assert.equal(reconciled.priceChanged, true);
assert.equal(reconciled.cartStatus, undefined);
assert.equal(reconcileCartItem(savedItem, [], 1).cartStatus, 'unavailable');
const outOfStock = { ...currentProduct, variants: [{ ...currentProduct.variants[0], inStock: false }] };
assert.equal(reconcileCartItem(savedItem, [outOfStock], 1).cartStatus, 'unavailable');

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
