import { calculateDeposit, computeLine, getEffectiveDiscountPrice, getEffectiveUnitPrice } from './orderPricing.js';

export function reconcileCartItem(item, products, bulkDiscountPerUnit = 1) {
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
    ? product.coupons?.find((coupon) => coupon.code.toUpperCase() === item.couponCode.toUpperCase())
    : undefined;
  const discountPrice = getEffectiveDiscountPrice(variant.price, variant.discountPrice);
  const boxPrice = item.isGift ? (box?.price ?? 0) : 0;
  const line = computeLine({
    baseUnit: getEffectiveUnitPrice(variant.price, discountPrice),
    quantity: item.quantity,
    boxFee: boxPrice,
    customerType: item.customerType,
    couponValue: validCoupon?.discountValue ?? 0,
    bulkPerUnit: bulkDiscountPerUnit,
  });

  const updated = {
    ...item,
    productName: product.name,
    modelName: variant.modelName || item.modelName,
    colorName: variant.colorName || item.colorName,
    images: variant.images?.length ? variant.images : item.images,
    price: variant.price,
    discountPrice,
    boxPrice,
    boxName: item.isGift ? box?.name : undefined,
    boxImageUrl: item.isGift ? (box?.imageUrl || undefined) : undefined,
    couponCode: validCoupon?.code,
    quantity: line.quantity,
    bulkDiscountAmount: line.bulkDiscTotal,
    customerDiscount: line.customerDisc > 0 ? line.customerDisc : undefined,
    couponDiscount: line.couponDiscount > 0 ? line.couponDiscount : undefined,
    finalTotal: line.finalPrice,
    behAmount: calculateDeposit(line.finalPrice),
    units: item.units?.map((unit, index) => {
      const current = unitVariants[index];
      return { ...unit, colorName: current?.colorName || unit.colorName, image: current?.images?.[0] || unit.image };
    }),
    cartStatus: undefined,
  };
  const changed =
    item.price !== updated.price ||
    item.discountPrice !== updated.discountPrice ||
    (item.boxPrice ?? 0) !== (updated.boxPrice ?? 0) ||
    item.couponCode !== updated.couponCode ||
    Math.abs((item.finalTotal ?? 0) - updated.finalTotal) > 0.009;
  return { ...updated, priceChanged: item.priceChanged || changed };
}
