export interface Variant {
  modelName?: string;
  colorName?: string;
  images: string[];
  imageAlts?: string[];
  price: number;
  discountPrice?: number;
  inStock: boolean;
}

// ── Qutu seçimi ────────────────────────────────────────────────
export interface BoxOption {
  id: string;
  name: string;
  desc?: string;
  price: number;
  imageUrl?: string | null;
  isActive?: boolean;
}

export interface CustomerReview {
  name: string;
  rating: number;
  text: string;
  date: string;
  photoUrl?: string;
  isActive?: boolean;
}

export interface Product {
  id: string;
  name: string;
  nameEn?: string;
  slug?: string;
  category?: string;
  audienceCategories?: string[];
  description?: string;
  descriptionEn?: string;
  seoTitle?: string;
  seoDescription?: string;
  h1Override?: string;
  material?: string;
  giftOccasion?: string[];
  fulfillmentType?: 'madeToOrder' | 'readyStock';
  variants: Variant[];
  allowBoxSelection?: boolean;
  customBoxOptions?: BoxOption[];
  hasCoupons?: boolean;
  coupons?: Coupon[];
  reviews?: CustomerReview[];
}

// ── "Kimə alırsan?" bölməsi (Sanity-dən gəlir) ─────────────────
export interface AudienceCategory {
  name: string;
  nameEn?: string;
  slug: string;
  /** Səhifə mətni (paraqraflar boş sətirlə ayrılır). Boşdursa səhifədə göstərilmir. */
  description?: string;
  descriptionEn?: string;
  /** Google başlığı / təsviri (yalnız AZ; boşdursa avtomatik şablon). */
  seoTitle?: string;
  seoDescription?: string;
}

// ── Blog ─────────────────────────────────────────────────────
export interface BlogPostSummary {
  id: string;
  title: string;
  titleEn?: string;
  slug: string;
  excerpt: string;
  excerptEn?: string;
  coverImageUrl: string;
  publishedAt: string;
}

export interface BlogPostDetail extends BlogPostSummary {
  body: any[];
  bodyEn?: any[];
  seoTitle?: string;
  seoDescription?: string;
}

// ── Metro cədvəli — hər günün öz saatları ──────────────────────
export interface DaySchedule {
  day: string;
  allDayOpen: boolean;
  timeSlots: string[];
}

export interface MetroStation {
  name: string;
  isActive: boolean;
  daySchedules: DaySchedule[];
}

export interface MetroSchedule {
  stations: MetroStation[];
}

// ── Real İşlər post (Sanity-dən gəlir) ────────────────────────
export interface ReelPost {
  imageUrl: string;
  label?: string;
  title: string;
  subtitle?: string;
  ctaText?: string;
  slug?: string;
}

export interface Coupon {
  code: string;
  discountValue: number; // ₼ məbləği (sabit endirim)
}

/** Cüt/çox ədədli sifarişdə hər ədədin öz rəngi (yalnız rənglər fərqli seçiləndə doldurulur). */
export interface CartUnit {
  variantIndex: number;
  colorName: string;
  image?: string;
}

export interface CartItem {
  cartId: string;
  productId: string;
  productName: string;
  variantIndex: number;
  modelName: string;
  colorName: string;
  /** Hər ədədin rəngi (units[0] = əsas seçim). Yalnız rənglər qarışıq olduqda mövcuddur. */
  units?: CartUnit[];
  images: string[];
  price: number;
  discountPrice?: number;
  quantity: number;
  specialRequest?: string;
  customText?: string;
  printFontId?: 'script' | 'classic' | 'elegant';
  printNote?: string;
  customerName: string;
  phone: string;
  birthDate: string;
  isGift: boolean;
  isFirstOrSecondOrder?: boolean;
  customerType: 'new' | 'loyal' | null;
  deliveryType: 'standard' | 'urgent' | 'express';
  deliveryDetails: string;
  bulkDiscountAmount?: number;
  boxType?: string;
  boxName?: string;
  boxImageUrl?: string;
  boxPrice?: number;
  couponCode?: string;
  couponDiscount?: number;
  customerDiscount?: number;
  hasQrCode?: boolean;
  lazerPrice?: number;
  deliveryMethod?: 'metro' | 'kuryer';
  metroStation?: string;
  metroDay?: string;
  metroTime?: string;
  finalTotal?: number;
  behAmount?: number;
  /** Səbət Sanity ilə tutuşdurulandan sonra məhsul/variant mövcud deyilsə checkout bloklanır. */
  cartStatus?: 'unavailable';
  /** Saxlanmış səbət qiyməti yenilənibsə müştəriyə bildiriş göstərilir. */
  priceChanged?: boolean;
}