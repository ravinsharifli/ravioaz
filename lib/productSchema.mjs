// lib/productSchema.mjs — Product JSON-LD builder used by prerendered product pages.
// Only emits Offer data when a real positive price exists; never invents a zero-price offer.
const SITE = 'https://ravio.az';

export function buildProductSchema(product) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: String(product.name || '').replace(/\\s*\\|\\s*Ravio\\s*$/i, '').trim(),
    description: product.desc,
    image: product.image,
    url: product.url,
    brand: { '@type': 'Brand', name: 'Ravio' },
  };

  const variants = Array.isArray(product.variantPrices) ? product.variantPrices : [];
  const effectivePrices = variants
    .map((variant) => {
      const sale = Number(variant.discountPrice);
      const regular = Number(variant.price);
      return Number.isFinite(sale) && sale > 0 ? sale : regular;
    })
    .filter((price) => Number.isFinite(price) && price > 0);

  if (effectivePrices.length === 0) {
    const fallbackPrice = Number(product.price);
    if (Number.isFinite(fallbackPrice) && fallbackPrice > 0) effectivePrices.push(fallbackPrice);
  }

  // A product with no trustworthy price must not be advertised as a zero-price Offer.
  if (effectivePrices.length > 0) {
    const anyInStock = variants.length === 0 || variants.some((variant) => variant.inStock !== false);
    const availability = anyInStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
    const shippingDetails = {
      '@type': 'OfferShippingDetails',
      shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'AZN' },
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'AZ' },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
      },
    };
    const returnPolicy = {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'AZ',
      returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    };
    const min = Math.min(...effectivePrices);
    const max = Math.max(...effectivePrices);
    const offer = {
      priceCurrency: 'AZN',
      availability,
      url: product.url,
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'Ravio', url: SITE },
      shippingDetails,
      hasMerchantReturnPolicy: returnPolicy,
    };
    schema.offers = min === max
      ? { '@type': 'Offer', ...offer, price: String(min) }
      : { '@type': 'AggregateOffer', ...offer, lowPrice: String(min), highPrice: String(max), offerCount: effectivePrices.length };
  }

  return schema;
}
