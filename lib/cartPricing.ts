import { Product, CartItem, Coupon } from '../types';
import { BULK_DISCOUNT_PER_UNIT } from '../constants/defaults';
import { computeLine, getEffectiveUnitPrice } from './orderPricing.js';
import { resizeUnits } from './unitColors';

/**
 * Səbətdə məhsulun sayı (quantity) birbaşa dəyişdirildikdə bütün qiymətə bağlı
 * sahələri (bulkDiscountAmount, customerDiscount, couponDiscount, finalTotal,
 * behAmount) YENİDƏN hesablayır.
 *
 * VACİB: Düstur (lib/orderPricing.js) ProductPage.tsx-dəki handleAddToCart məntiqi ilə
 * BİRƏBİR eynidir (bulk endirim → müştəri tipi endirimi → kupon endirimi ardıcıllığı).
 * ProductPage.tsx və səbət eyni computeLine funksiyasından istifadə edir.
 */
export function recalcCartItemForQuantity(
  item: CartItem,
  newQuantity: number,
  coupons: Coupon[],
  bulkDiscountPerUnit: number = BULK_DISCOUNT_PER_UNIT,
): CartItem {
  const coupon = item.couponCode
    ? coupons.find((c) => c.code === item.couponCode)
    : undefined;

  // Düstur lib/orderPricing.js-dədir.
  const line = computeLine({
    baseUnit: getEffectiveUnitPrice(item.price, item.discountPrice),
    quantity: newQuantity,
    boxFee: item.boxPrice ?? 0,
    customerType: item.customerType,
    couponValue: coupon ? coupon.discountValue : 0,
    bulkPerUnit: bulkDiscountPerUnit,
  });

  return {
    ...item,
    units: resizeUnits(item, line.quantity),
    quantity: line.quantity,
    bulkDiscountAmount: line.bulkDiscTotal,
    customerDiscount: line.customerDisc > 0 ? line.customerDisc : undefined,
    couponDiscount: line.couponDiscount > 0 ? line.couponDiscount : undefined,
    finalTotal: line.finalPrice,
    behAmount: Math.ceil(line.finalPrice * 0.5),
  };
}


/**
 * Səbətdəki saxlanmış sətri cari Sanity məhsulu ilə tutuşdurur.
 * Məhsul/variant/stok/qutu yoxdursa sətri checkout üçün əlçatmaz işarələyir.
 */
export function reconcileCartItem(
  item: CartItem,
  products: Product[],
  bulkDiscountPerUnit: number = BULK_DISCOUNT_PER_UNIT,
): CartItem {
  const product = products.find((p) => p.id === item.productId);
  const variant = product?.variants?.[item.variantIndex];
  if (!product || !variant || variant.inStock === false) {
    return { ...item, cartStatus: 'unavailable' };
  }

  const unitVariants = item.units?.map((unit) => product.variants?.[unit.variantIndex]);
  if (unitVariants?.some((unit) => !unit || unit.inStock === false)) {
    return { ...item, cartStatus: 'unavailable' };
  }

  const box = item.isGift
    ? product.customBoxOptions?.find((option) => option.id === item.boxType)
    : undefined;
  if (item.isGift && !box) {
    return { ...item, cartStatus: 'unavailable' };
  }

  const validCoupon = item.couponCode
    ? product.coupons?.find((coupon) => coupon.code.toUpperCase() === item.couponCode?.toUpperCase())
    : undefined;
  const nextDiscountPrice = getEffectiveDiscountPrice(variant.price, variant.discountPrice);
  const nextBoxPrice = item.isGift ? (box?.price ?? 0) : 0;
  const nextItem: CartItem = {
    ...item,
    productName: product.name,
    modelName: variant.modelName || item.modelName,
    colorName: variant.colorName || item.colorName,
    images: variant.images?.length ? variant.images : item.images,
    price: variant.price,
    discountPrice: nextDiscountPrice,
    boxPrice: nextBoxPrice,
    boxName: item.isGift ? box?.name : undefined,
    boxImageUrl: item.isGift ? (box?.imageUrl || undefined) : undefined,
    couponCode: validCoupon?.code,
    cartStatus: undefined,
    units: item.units?.map((unit, index) => {
      const current = unitVariants[index];
      return { ...unit, colorName: current?.colorName || unit.colorName, image: current?.images?.[0] || unit.image };
    }),
  };
  const recalculated = recalcCartItemForQuantity(
    nextItem,
    item.quantity,
    validCoupon ? [validCoupon] : [],
    bulkDiscountPerUnit,
  );
  const changed =
    item.price !== recalculated.price ||
    item.discountPrice !== recalculated.discountPrice ||
    (item.boxPrice ?? 0) !== (recalculated.boxPrice ?? 0) ||
    item.couponCode !== recalculated.couponCode ||
    Math.abs((item.finalTotal ?? 0) - (recalculated.finalTotal ?? 0)) > 0.009;
  return { ...recalculated, priceChanged: item.priceChanged || changed, cartStatus: undefined };
}

/**
 * Səbətdəki bir məhsul üçün icazə verilən maksimum say.
 * Stok say ilə deyil, sadə "stokda var/yox" açarı ilə izlənir: variant
 * stokda deyilsə əlavə sifariş verilə bilməz (0), stokdadırsa təsadüfən
 * həddindən artıq rəqəm yazılmasının qarşısını almaq üçün təhlükəsiz
 * tavan (99) tətbiq olunur.
 */
export function getMaxQuantityForItem(item: CartItem, product: Product | undefined): number {
  const variant = product?.variants?.[item.variantIndex];
  if (variant && variant.inStock === false) return 0;
  return 99;
}
