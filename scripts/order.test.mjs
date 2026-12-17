import assert from 'node:assert/strict';
import { computeLine, getEffectiveDiscountPrice, getEffectiveUnitPrice } from '../lib/orderPricing.js';
import { reconcileCartItem } from '../lib/cartReconciliation.mjs';
import { buildProductSchema } from '../lib/productSchema.mjs';

assert.equal(getEffectiveDiscountPrice(25, 16.9), 16.9);
assert.equal(getEffectiveDiscountPrice(25, 25.49), undefined);
assert.equal(getEffectiveDiscountPrice(25, 0), undefined);
assert.equal(getEffectiveDiscountPrice(0, 1), undefined);
assert.equal(getEffectiveUnitPrice(25, 25.49), 25);

const line = computeLine({ baseUnit: getEffectiveUnitPrice(25, 25.49), quantity: 1 });
assert.equal(line.finalPrice, 25);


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
