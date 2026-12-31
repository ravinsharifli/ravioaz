import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { F, FORM_COLORS as C } from '../tokens';
import { ChevronLeft, ChevronRight, Upload, Minus, Plus, Check, Tag, X, ArrowLeft } from 'lucide-react';
import { Product, CartItem, CartUnit, Coupon, BoxOption } from '../types';
import ProductReviews from './ProductReviews';
import ZoomableImage from './ZoomableImage';
import { toWebP, toSrcSet } from '../lib/image';
import { BULK_DISCOUNT_PER_UNIT, getColorSwatchBackground, FONT_STYLES } from '../constants/defaults';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { getLangFromPath } from '../i18n/useLocalizedNav';
import { localizedProductDescription, localizedColorName, localizedProductName } from '../lib/productLocale';
import { getProductH1 } from '../lib/productMeta';
import { calculateDeposit, computeLine, getEffectiveDiscountPrice, getEffectiveUnitPrice } from '../lib/orderPricing.js';
import { PHONE_DISPLAY, WHATSAPP_NUMBER } from '../constants/contact';
import { toCategorySlug } from '../lib/categorySlug';

const FONT = F.sans;

/**
 * Müştəri şəklini yükləmədən əvvəl brauzerdə kiçildir (max 2000px, JPEG ~85%).
 * Telefon şəkilləri 5–12 MB olur; kiçildilmiş şəkil ~0.3–1 MB-dır → yükləmə sürətli olur
 * və server funksiyasının limitinə (4.5 MB) sığır. Şəffaf PNG-nin arxa fonu ağ olur.
 */
async function compressImageToBase64(file: File, maxSide = 2000, quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (!base64) throw new Error('empty image');
    return base64;
  } finally {
    bitmap.close?.();
  }
}

// Rəngin açıq/tünd olduğunu hesablayır ki, üzərindəki tik işarəsi (✓) həmişə oxunaqlı olsun
function isLightColor(hex: string): boolean {
  const h = hex.replace('#', '');
  if (h.length !== 6 && h.length !== 3) return true;
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const r = parseInt(full.substring(0, 2), 16);
  const g = parseInt(full.substring(2, 4), 16);
  const b = parseInt(full.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 165;
}

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.8, textTransform: 'uppercase' as const, color: C.gray, margin: '0 0 10px', fontFamily: FONT }}>
    {children}
  </p>
);

const Sec: React.FC<{ children: React.ReactNode; highlight?: boolean; last?: boolean }> = ({ children, highlight, last }) => (
  <div style={{
    background: C.white,
    border: `1.5px solid ${highlight ? C.blue : C.border}`,
    borderRadius: 12, padding: '14px 16px',
    marginBottom: last ? 0 : 12,
  }}>{children}</div>
);

interface ProductPageProps {
  product: Product;
  initialData?: CartItem;
  coupons?: Coupon[];
  bulkDiscountPerUnit?: number;
  onBack: () => void;
  onAddToCart: (item: CartItem) => void;
}

const ProductPage: React.FC<ProductPageProps> = ({
  product, initialData, coupons = [], bulkDiscountPerUnit = BULK_DISCOUNT_PER_UNIT, onBack, onAddToCart,
}) => {
  const { t } = useTranslation();
  const location = useLocation();
  const lang = getLangFromPath(location.pathname);
  const displayDescription = localizedProductDescription(product, lang);

  const variants = product.variants || [];

  const allImages = variants.flatMap((v, vIdx) =>
    (v.images || []).map((url) => ({
      url,
      vIdx,
      label: [v.modelName, localizedColorName(v.colorName, lang)].filter(Boolean).join(' · ') || `Variant ${vIdx + 1}`,
    }))
  );

  const [imgIdx,     setImgIdx]    = useState(() => {
    if (initialData?.variantIndex) {
      const fi = allImages.findIndex(img => img.vIdx === initialData.variantIndex);
      return fi >= 0 ? fi : 0;
    }
    return 0;
  });
  const [variantIdx, setVariantIdx] = useState(initialData?.variantIndex ?? 0);
  const [qty,        setQty]        = useState(initialData?.quantity ?? 1);
  const [printText,  setPrintText]  = useState(initialData?.customText ?? '');
  // Yazı qutusu yazdıqca böyüyür (az yazıda yığcam, çox yazıda hündürlüyü avtomatik artır)
  const printTextRef = useRef<HTMLTextAreaElement>(null);

  // Bir məhsula 3-ə qədər şəkil yüklənə bilər (hər biri ayrıca imgbb linki)
  const MAX_IMAGES = 3;
  const [uploadedImgs, setUploadedImgs] = useState<{ id: string; preview: string; url: string | null }[]>(() =>
    (initialData?.specialRequest?.match(/https?:\/\/\S+/g) ?? []).slice(0, 3).map((url, i) => ({ id: `init${i}`, preview: url, url }))
  );
  const [uploadingCount,     setUploadingCount]     = useState(0);
  const uploadLoading = uploadingCount > 0;
  const [uploadError,        setUploadError]        = useState('');
  const [addedToCart,        setAddedToCart]        = useState(false);

  // ── Endirim seçimləri ──────────────────────────────────────────
  const [customerType,  setCustomerType]  = useState<'new' | 'loyal' | null>(initialData?.customerType ?? null);

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(
    () => coupons.find(c => c.code === initialData?.couponCode) ?? null
  );
  const [couponInput,   setCouponInput]   = useState('');
  const [couponError,   setCouponError]   = useState('');
  const [couponFocused, setCouponFocused] = useState(false);
  const [bulkNoticeDismissed, setBulkNoticeDismissed] = useState(false);
  // Redaktə olunan səbət sətri yalnız BİR dəfə əvəz olunur; sonrakı "Səbətə at" yeni sətir yaradır
  const editingCartId = useRef(initialData?.cartId);

  // YALNIZ bu məhsula Sanity-də əlavə olunmuş qutular istifadə olunur.
  // Ümumi/default qutu siyahısına HEÇ VAXT geri qayıtmır — konkret məhsulda
  // qutu şəkli/qiyməti yüklənməyibsə, sual heç göstərilmir.
  const effectiveBoxes: BoxOption[] = (product as any).customBoxOptions || [];
  const [boxId, setBoxId] = useState<string>(initialData?.boxType ?? effectiveBoxes[0]?.id ?? '');
  const [wantsDifferentBox, setWantsDifferentBox] = useState<boolean>(
    !!initialData?.boxType && initialData.boxType !== effectiveBoxes[0]?.id
  );

  // Lazer çap seçimi: yazı və/və ya şəkil. Hər ikisi seçilə bilər (2 tərəfli çap).
  const [wantsText,  setWantsText]  = useState<boolean>(!!initialData?.customText);
  const [wantsImage, setWantsImage] = useState<boolean>(!!initialData?.specialRequest);
  const [fontStyle, setFontStyle] = useState<'script' | 'classic' | 'elegant'>(
    initialData?.printFontId ?? 'script'
  );
  const selectedFont = FONT_STYLES.find(f => f.id === fontStyle) ?? FONT_STYLES[0];
  const [printNote, setPrintNote] = useState<string>(initialData?.printNote ?? '');
  // Cüt sifariş (say = 2): 2-ci ədədin rəngi (variant indeksi) — 1-ci ədədin rəngindən TAM MÜSTƏQİLDİR.
  const [secondIdx, setSecondIdx] = useState<number | null>(initialData?.units?.[1]?.variantIndex ?? null);

  // view_item — məhsul səhifəsi açıldıqda GA4 + Meta-ya göndər
  // NOT: Bu useEffect mütləq conditional return-dan ƏVVƏL gəlməlidir (React Hooks qaydası)
  useEffect(() => {
    const v = variants[0];
    if (!v) return;
    if (typeof (window as any).trackEvent !== 'undefined') {
      (window as any).trackEvent('view_item', {
        currency: 'AZN',
        value: getEffectiveUnitPrice(v.price, v.discountPrice),
        items: [{ item_id: product.id, item_name: product.name, price: v.discountPrice ?? v.price }],
      });
    }
    if (typeof (window as any).fbq !== 'undefined') {
      (window as any).fbq('track', 'ViewContent', {
        content_ids: [product.id],
        content_name: product.name,
        content_type: 'product',
        value: v.discountPrice ?? v.price,
        currency: 'AZN',
      });
    }
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const variant  = variants[variantIdx] || variants[0];
  useLayoutEffect(() => {
    const el = printTextRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [printText, fontStyle, qty, wantsText]);

  // Say 2 olduqda 2-ci ədədin rəngi həmin anda 1-cinin rəngi ilə başlayır, bundan sonra ayrıca dəyişir
  useEffect(() => {
    if (qty === 2 && secondIdx === null) setSecondIdx(variantIdx);
  }, [qty]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!variant) return null;

  // ── Model / Rəng seçimi üçün unikal siyahılar ──────────────────
  // Əgər bütün variantlarda modelName eynidir (yaxud boşdur) -> model seçimi göstərilmir, sadəcə rəng dairələri.
  // Əgər fərqli modellər varsa -> əvvəl model (kiçik yazı düymələri), sonra seçilmiş modelin rəngləri (dairə).
  const uniqueModels = Array.from(
    new Set(variants.map(v => (v.modelName || '').trim()).filter(Boolean))
  );
  const hasMultipleModels = uniqueModels.length > 1;

  const currentModel = hasMultipleModels ? (variant.modelName || '').trim() : null;

  // Seçilmiş modelə uyğun rəng variantları (model yoxdursa bütün variantlar)
  const colorVariants = hasMultipleModels
    ? variants.map((v, i) => ({ v, i })).filter(({ v }) => (v.modelName || '').trim() === currentModel)
    : variants.map((v, i) => ({ v, i }));

  const hasMultipleColors = colorVariants.length > 1
    && colorVariants.some(({ v }) => (v.colorName || '').trim());

  // ── Hər ədəd üçün ayrıca rəng (məs. 1 gümüşü + 1 qızılı) ────────
  // Yalnız əsas variantla EYNİ qiymətli və stokda olan rənglər təklif olunur — beləliklə
  // server tərəfdəki qiymət hesabı (əsas variantdan) heç vaxt pozulmur.
  const sameDisplayPrice = (a: typeof variant, b: typeof variant) =>
    (a.discountPrice ?? a.price) === (b.discountPrice ?? b.price) && a.price === b.price;
  const unitColorOptions = colorVariants.filter(({ v, i }) =>
    i === variantIdx || (v.inStock !== false && sameDisplayPrice(v, variant)));
  const perUnitColors = hasMultipleColors && qty === 2 && unitColorOptions.length > 1;
  // 2-ci ədədin həqiqi rəngi (seçim artıq mümkün deyilsə — məs. model/qiymət dəyişib — əsas rəngə düşür)
  const secondResolved = secondIdx !== null && unitColorOptions.some(o => o.i === secondIdx) ? secondIdx : variantIdx;
  const extraResolved: number[] = qty === 2 ? [secondResolved] : [];

  function setExtraColor(_k: number, vIdx: number) {
    setSecondIdx(vIdx);
  }

  // Rəng dairələri — həm əsas (1-ci ədəd), həm də əlavə ədədlər üçün eyni görünüş
  // "1-ci ədəd: Gümüş rəngli" — səliqəli, kiçik hərflərlə (böyük hərf deyil)
  const UnitLabel = ({ n, color }: { n: number; color: string }) => (
    <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600, color: C.gray, fontFamily: FONT }}>
      {t('productPage.unitN', { n })}: <span style={{ color: C.black }}>{color}</span>
    </p>
  );

  const renderSwatches = (
    selIdx: number,
    options: { v: typeof variant; i: number }[],
    onPick: (i: number) => void,
  ) => (
    <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 8 }}>
      {options.map(({ v, i }) => {
        const oos = v.inStock === false;
        const sel = selIdx === i;
        const swatch = getColorSwatchBackground(v.colorName);
        return (
          <button
            key={i}
            type="button"
            onClick={() => !oos && onPick(i)}
            disabled={oos}
            aria-label={localizedColorName(v.colorName, lang) || `${t('productPage.colorAriaFallback')} ${i + 1}`}
            aria-pressed={sel}
            title={localizedColorName(v.colorName, lang)}
            style={{
              width: 24, height: 24, borderRadius: '50%', padding: 0,
              cursor: oos ? 'not-allowed' : 'pointer',
              background: swatch,
              border: `1px solid ${C.border}`,
              opacity: oos ? 0.35 : 1,
              position: 'relative' as const,
              transition: 'box-shadow 0.15s',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: sel ? `0 0 0 2px ${C.white}, 0 0 0 3px ${C.black}` : 'none',
            }}
          >
            {sel && !oos && (
              <Check
                size={11}
                strokeWidth={3.5}
                color={isLightColor(swatch) ? C.black : C.white}
              />
            )}
            {oos && (
              <span style={{
                position: 'absolute' as const, inset: 0, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{ width: '120%', height: 1.5, background: C.red, transform: 'rotate(45deg)' }} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  function selectVariant(i: number) {
    const v = variants[i];
    if (v.inStock === false) return;
    setVariantIdx(i);
    const firstIdx = allImages.findIndex(img => img.vIdx === i);
    setImgIdx(firstIdx >= 0 ? firstIdx : 0);
  }

  function selectModel(modelName: string) {
    // Bu modelin ilk mövcud (stokda olan, ya da ilk) variantına keç
    const candidates = variants.map((v, i) => ({ v, i })).filter(({ v }) => (v.modelName || '').trim() === modelName);
    const available = candidates.find(({ v }) => v.inStock !== false);
    const target = available || candidates[0];
    if (target) selectVariant(target.i);
  }

  const totalImgs  = allImages.length;
  const origPrice  = variant.price;
  const salePrice  = getEffectiveDiscountPrice(origPrice, variant.discountPrice);
  const baseUnit   = salePrice ?? origPrice;
  const isOnSale   = !!(salePrice && salePrice < origPrice);
  const salePct    = isOnSale ? Math.round(((origPrice - baseUnit) / origPrice) * 100) : 0;

  const showBulkNotice = qty >= 10 && !bulkNoticeDismissed;

  const boxAvailable = effectiveBoxes.length > 0;
  const showBox = boxAvailable && wantsDifferentBox;
  const box    = showBox ? (effectiveBoxes.find((b: BoxOption) => b.id === boxId) ?? effectiveBoxes[0]) : null;
  const boxFee = showBox ? (box?.price ?? 0) : 0;

  // ── Endirim hesablamaları: məhsul səhifəsi və səbət eyni saf düsturu işlədir ──
  const hasCouponAvailable = coupons.length > 0;
  const discRate = customerType === 'loyal' ? 20 : customerType === 'new' ? 10 : 0;
  const linePricing = computeLine({
    baseUnit,
    quantity: qty,
    boxFee,
    customerType,
    couponValue: appliedCoupon?.discountValue ?? 0,
    bulkPerUnit: bulkDiscountPerUnit,
  });
  const bulkOff = qty >= 2 ? bulkDiscountPerUnit : 0;
  const effectiveUnit = linePricing.effectiveUnit;
  const bulkDiscTotal = linePricing.bulkDiscTotal;
  const productSub = linePricing.productSub;
  const customerDisc = linePricing.customerDisc;
  const couponDiscount = linePricing.couponDiscount;
  const finalPrice = linePricing.finalPrice;

  // Sticky bar üçün: say × (kampaniyasız əsl qiymət) + qutu — xətli göstərmək üçün
  const origSub = origPrice * qty + boxFee;
  const hasAnyDiscount = isOnSale || bulkOff > 0 || customerDisc > 0 || couponDiscount > 0;

  const handleApplyCoupon = () => {
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) { setCouponError(t('productPage.couponEnterCode')); return; }
    const found = coupons.find(c => c.code.toUpperCase() === trimmed);
    if (!found) { setCouponError(t('productPage.couponNotFound')); return; }
    setCouponError('');
    setAppliedCoupon(found);
    setCouponInput('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // eyni faylı yenidən seçmək mümkün olsun
    if (!files.length) return;
    const room = MAX_IMAGES - uploadedImgs.length;
    const chosen = files.slice(0, Math.max(room, 0));
    if (!chosen.length) return;
    setUploadError(files.length > room ? t('productPage.uploadMaxImages', { count: MAX_IMAGES }) : '');
    // Ardıcıl yükləyirik (server tərəfdə dəqiqədə limit var, paralel yükləmə limiti aşa bilər)
    for (const file of chosen) {
      if (file.size > 20 * 1024 * 1024) { setUploadError(t('productPage.uploadTooLarge')); continue; }
      const id = Math.random().toString(36).slice(2, 9);
      const preview = URL.createObjectURL(file);
      setUploadedImgs(prev => [...prev, { id, preview, url: null }]);
      setUploadingCount(c => c + 1);
      try {
        const base64 = await compressImageToBase64(file);
        const response = await fetch('/api/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: base64 }),
        });
        if (!response.ok) throw new Error('upload failed');
        const data = await response.json();
        if (!(data?.ok && data.url)) throw new Error('upload failed');
        setUploadedImgs(prev => prev.map(im => im.id === id ? { ...im, url: data.url } : im));
      } catch {
        setUploadedImgs(prev => prev.filter(im => im.id !== id));
        setUploadError(t('productPage.uploadFailed'));
      } finally {
        setUploadingCount(c => c - 1);
      }
    }
  };

  const handleRemoveImage = (id: string) => { setUploadedImgs(prev => prev.filter(im => im.id !== id)); setUploadError(''); };

  const readyImageUrls = uploadedImgs.filter(im => im.url).map(im => im.url as string);
  // 1 şəkil: "Müştəri şəkli: link" (köhnə format); 2+ şəkil: hər biri ayrı sətirdə
  const specialRequestText = readyImageUrls.length === 1
    ? `Müştəri şəkli: ${readyImageUrls[0]}`
    : readyImageUrls.map((u, i) => `Müştəri şəkli ${i + 1}: ${u}`).join('\n');

  const handleAddToCart = () => {
    if (uploadLoading) return;
    // Hər ədədin rəngi — yalnız fərqli rəng seçilibsə yazılır (əks halda köhnə davranış)
    const unitIdxs = perUnitColors ? [variantIdx, ...extraResolved] : [];
    const mixed = unitIdxs.some(i => i !== variantIdx);
    const units: CartUnit[] | undefined = mixed
      ? unitIdxs.map(i => ({
          variantIndex: i,
          colorName: variants[i]?.colorName || '—',
          image: variants[i]?.images?.[0],
        }))
      : undefined;
    const item: CartItem = {
      cartId:               editingCartId.current || Math.random().toString(36).substr(2, 9),
      productId:            product.id,
      productName:          product.name,
      variantIndex:         variantIdx,
      modelName:            variant.modelName || '—',
      colorName:            variant.colorName || '—',
      units,
      images:               variant.images || [],
      price:                origPrice,
      discountPrice:        salePrice,
      quantity:             qty,
      customText:           printText,
      printFontId:          printText.trim() ? fontStyle : undefined,
      printNote:            printNote.trim() || undefined,
      specialRequest:       specialRequestText,
      customerName:         '',
      phone:                '',
      birthDate:            '',
      isGift: showBox && boxId !== 'simple',
      customerType:         customerType,
      deliveryType:         'standard',
      deliveryDetails:      '',
      bulkDiscountAmount:   bulkDiscTotal,
      boxType:              boxId,
      boxName:              showBox ? box?.name : undefined,
      boxImageUrl:          showBox ? (box?.imageUrl || undefined) : undefined,
      boxPrice:             boxFee,
      couponCode:           appliedCoupon?.code,
      couponDiscount:       couponDiscount > 0 ? couponDiscount : undefined,
      customerDiscount:     customerDisc > 0 ? customerDisc : undefined,
      hasQrCode:            readyImageUrls.length > 0,
      deliveryMethod:       'kuryer' as any,
      finalTotal:           finalPrice,
      behAmount:            calculateDeposit(finalPrice),
    };
    onAddToCart(item);
    editingCartId.current = undefined;

    // GA4 add_to_cart
    if (typeof (window as any).trackEvent !== 'undefined') {
      (window as any).trackEvent('add_to_cart', {
        currency: 'AZN',
        value: finalPrice,
        items: [{ item_id: product.id, item_name: product.name, price: effectiveUnit, quantity: qty }],
      });
    }
    // Meta Pixel AddToCart
    if (typeof (window as any).fbq !== 'undefined') {
      (window as any).fbq('track', 'AddToCart', {
        content_ids: [product.id],
        content_name: product.name,
        content_type: 'product',
        value: finalPrice,
        currency: 'AZN',
      });
    }

    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2500);
  };

  const prevImg = () => setImgIdx(i => (i - 1 + totalImgs) % totalImgs);
  const nextImg = () => setImgIdx(i => (i + 1) % totalImgs);
  const currentImgVariant = allImages[imgIdx];

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: FONT }}>
      <style>{`
        .ravio-page-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 32px;
          align-items: flex-start;
        }
        .ravio-img-col { position: sticky; top: 100px; }
        .ravio-detail-col { min-width: 0; }
        @media (max-width: 900px) {
          .ravio-page-grid { grid-template-columns: 1fr !important; gap: 0 !important; }
          .ravio-img-col { position: static !important; }
        }
        .ravio-thumb-strip {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 12px;
        }
        .ravio-thumb-btn {
          border: none;
          padding: 0;
          cursor: pointer;
          border-radius: 8px;
          overflow: hidden;
          transition: all 0.15s;
          flex-shrink: 0;
        }
        @keyframes ravio-spin { to { transform: rotate(360deg); } }
      `}</style>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: 'clamp(16px,3vw,32px) clamp(16px,3vw,24px) 80px' }}>

        {/* Breadcrumb / Geri düyməsi */}
        <button
          onClick={onBack}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: C.gray, fontSize: 13, fontWeight: 600, fontFamily: FONT,
            padding: '8px 0', marginBottom: 24,
          }}
        >
          <ArrowLeft size={16} />
          {t('productPage.backBtn')}
        </button>

        <div className="ravio-page-grid">

          {/* ── Sol: Şəkil qalereyası ── */}
          <div className="ravio-img-col">
            {totalImgs > 0 ? (
              <>
                {/* Əsas şəkil */}
                <div
                  style={{
                    position: 'relative', background: C.white,
                    borderRadius: 16, overflow: 'hidden',
                    border: `1px solid ${C.border}`,
                    aspectRatio: '1/1',
                  }}>
                  <ZoomableImage
                    src={toWebP(allImages[imgIdx]?.url ?? '', 720, 80)}
                    srcSet={toSrcSet(allImages[imgIdx]?.url ?? '', [240, 480, 720], 80)}
                    sizes="(max-width: 640px) 90vw, (max-width: 1280px) 50vw, 640px"
                    zoomSrc={toWebP(allImages[imgIdx]?.url ?? '', 1400, 85)}
                    alt={localizedProductName(product, lang)}
                    loading="eager"
                    fetchPriority="high"
                    zoomLabel={t('productPage.zoomIn')}
                    closeLabel={t('productPage.zoomOut')}
                    onSwipeLeft={totalImgs > 1 ? nextImg : undefined}
                    onSwipeRight={totalImgs > 1 ? prevImg : undefined}
                    onError={e => { (e.target as HTMLImageElement).src = 'https://placehold.co/600x600/F5F2EC/AAAAAA?text=Şəkil+yoxdur'; }}
                  />

                  {isOnSale && (
                    <div style={{
                      position: 'absolute', top: 16, left: 16,
                      background: C.orange, color: C.white,
                      fontSize: 13, fontWeight: 800, padding: '5px 12px', borderRadius: 8,
                    }}>−{salePct}%</div>
                  )}

                  {currentImgVariant?.label && (
                    <div style={{
                      position: 'absolute', bottom: 48, left: 12,
                      background: 'rgba(0,0,0,0.55)', color: C.white,
                      fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 100,
                    }}>{currentImgVariant.label}</div>
                  )}

                  {totalImgs > 1 && (
                    <>
                      <button onClick={prevImg} aria-label={t('productPage.prevImage')} style={{
                        position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(255,255,255,0.95)', border: `1px solid ${C.border}`,
                        borderRadius: '50%', width: 40, height: 40, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.12)', zIndex: 2,
                      }}><ChevronLeft size={20} color={C.black} /></button>

                      <button onClick={nextImg} aria-label={t('productPage.nextImage')} style={{
                        position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(255,255,255,0.95)', border: `1px solid ${C.border}`,
                        borderRadius: '50%', width: 40, height: 40, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.12)', zIndex: 2,
                      }}><ChevronRight size={20} color={C.black} /></button>

                      <div style={{
                        position: 'absolute', bottom: 14, right: 14,
                        background: 'rgba(0,0,0,0.45)', color: C.white,
                        fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 100,
                      }}>{imgIdx + 1} / {totalImgs}</div>
                    </>
                  )}
                </div>

                {/* Kiçik thumbnail-lər */}
                {totalImgs > 1 && (
                  <div className="ravio-thumb-strip">
                    {allImages.map((img, i) => (
                      <button
                        key={i}
                        className="ravio-thumb-btn"
                        onClick={() => { setImgIdx(i); setVariantIdx(img.vIdx); }}
                        aria-label={`${i + 1}-ci şəkil`}
                        style={{
                          width: 64, height: 64,
                          border: `2px solid ${i === imgIdx ? C.orange : C.border}`,
                          opacity: i === imgIdx ? 1 : 0.65,
                        }}
                      >
                        <img
                          src={toWebP(img.url, 128)}
                          alt={img.label}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div style={{
                background: C.white, borderRadius: 16, border: `1px solid ${C.border}`,
                aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: C.grayLt, fontSize: 14,
              }}>{t('productPage.noImage')}</div>
            )}
          </div>

          {/* ── Sağ: Məhsul detalları ── */}
          <div className="ravio-detail-col">

            {/* Başlıq */}
            <div style={{ marginBottom: 20 }}>
              {product.category && (
                <a
                  href={(lang === 'en' ? '/en' : '') + '/mehsullar/' + toCategorySlug(product.category)}
                  style={{ fontSize: 11, color: C.grayLt, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' as const, display: 'inline-block', marginBottom: 6, textDecoration: 'underline', textUnderlineOffset: 3 }}
                  aria-label={product.category + ' kateqoriyasına keç'}
                >
                  {product.category}
                </a>
              )}
              <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(22px,3vw,30px)', fontWeight: 800, color: C.black, lineHeight: 1.25, letterSpacing: '-0.3px' }}>
                {getProductH1(product, lang)}
              </h1>
              {!variants.every(v => v.inStock === false) && (
                <p style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 700, color: product.fulfillmentType === 'readyStock' ? '#2563EB' : C.gray, letterSpacing: 0.1 }}>
                  {t(product.fulfillmentType === 'readyStock' ? 'productGrid.readyStock' : 'productGrid.madeToOrder')}
                </p>
              )}
            </div>

            {(displayDescription || product.material || product.giftOccasion?.length) && (
              <Sec>
                {displayDescription && (
                  <>
                    <h2 style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: C.gray, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                      {t('product.aboutHeading', 'Məhsul haqqında')}
                    </h2>
                    <p style={{ margin: 0, fontSize: 13, color: C.gray, lineHeight: 1.65 }}>{displayDescription}</p>
                  </>
                )}
                {product.material && (
                  <p style={{ margin: displayDescription ? '10px 0 0' : 0, fontSize: 13, color: C.gray, lineHeight: 1.6 }}>
                    <strong style={{ color: C.black }}>Material:</strong> {product.material}.
                  </p>
                )}
                {product.giftOccasion?.length ? (
                  <p style={{ margin: '8px 0 0', fontSize: 13, color: C.gray, lineHeight: 1.6 }}>
                    <strong style={{ color: C.black }}>Uyğun hədiyyə günləri:</strong> {product.giftOccasion.join(', ')}.
                  </p>
                ) : null}
              </Sec>
            )}
            {/* Müştəri növü */}
            <Sec>
              <Label>{t('productPage.customerType')}</Label>
              <div style={{ display: 'flex', gap: 8 }}>
                {([
                  { id: 'new'   as const, label: t('productPage.newCustomer'),  sub: t('productPage.newCustomerSub') },
                  { id: 'loyal' as const, label: t('productPage.loyalCustomer'), sub: t('productPage.loyalCustomerSub') },
                ] as const).map(opt => {
                  const sel = customerType === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setCustomerType(sel ? null : opt.id)}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCustomerType(sel ? null : opt.id); } }}
                      role="button"
                      tabIndex={0}
                      aria-pressed={sel}
                      style={{
                        flex: 1, display: 'flex', alignItems: 'center', gap: 8,
                        padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                        background: sel ? C.bg : C.white,
                        border: `1.5px solid ${sel ? C.blue : C.border}`,
                        transition: 'all 0.15s',
                      }}>
                      <div style={{
                        width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
                        border: `2px solid ${sel ? C.blue : C.border}`,
                        background: sel ? C.blue : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {sel && <div style={{ width: 5, height: 5, borderRadius: '50%', background: C.white }} />}
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: sel ? 600 : 400, color: C.black, lineHeight: 1.2 }}>{opt.label}</div>
                        <div style={{ fontSize: 10, color: sel ? C.blue : C.grayLt, marginTop: 1 }}>{opt.sub}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {customerType && (
                <div style={{ marginTop: 8, padding: '8px 12px', background: C.blueBg, border: `1px solid ${C.blueBd}`, borderRadius: 8, fontSize: 12, color: C.blue, fontWeight: 600 }}>
                  ✓ {discRate}% {t('productPage.discountApplied')} — {customerDisc.toFixed(2)} ₼ {t('productPage.savings')}
                </div>
              )}
            </Sec>

            {/* Endirim kodu — yalnız Sanity-dən aktiv kupon varsa göstər */}
            {hasCouponAvailable && (
              <Sec>
                <Label>{t('productPage.couponLabel')}</Label>
                {appliedCoupon ? (
                  <div style={{
                    background: C.greenBg, border: `1.5px solid #BBF7D0`,
                    borderRadius: 10, padding: '12px 14px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Check size={16} color={C.green} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: C.green }}>{appliedCoupon.code}</div>
                        <div style={{ fontSize: 11, color: '#166534', marginTop: 1 }}>
                          −{couponDiscount.toFixed(2)} ₼ {t('productPage.couponDiscountApplied')}
                        </div>
                      </div>
                    </div>
                    <button onClick={() => setAppliedCoupon(null)} aria-label={t('productPage.couponRemove')} style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: C.gray, padding: 4, display: 'flex', alignItems: 'center',
                    }}><X size={16} /></button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ flex: 1, position: 'relative' as const }}>
                        <Tag size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: C.grayLt, pointerEvents: 'none' }} />
                        <input
                          value={couponInput}
                          aria-label={t('productPage.couponCodeLabel')}
                          onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError(''); }}
                          onKeyDown={e => e.key === 'Enter' && handleApplyCoupon()}
                          placeholder={t('productPage.couponPlaceholder')}
                          onFocus={() => setCouponFocused(true)}
                          onBlur={() => setCouponFocused(false)}
                          style={{
                            width: '100%', background: C.white,
                            border: `1px solid ${couponError ? C.red : couponFocused ? C.blue : C.border}`,
                            borderRadius: 8, padding: '11px 12px 11px 34px',
                            color: C.black, fontSize: 13, fontFamily: FONT,
                            outline: 'none', boxSizing: 'border-box' as const,
                            letterSpacing: 1, transition: 'border-color 0.15s',
                          }}
                        />
                      </div>
                      <button
                        onClick={handleApplyCoupon}
                        style={{
                          padding: '0 16px', background: C.black, color: C.white,
                          border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600,
                          cursor: 'pointer', fontFamily: FONT, whiteSpace: 'nowrap' as const, flexShrink: 0,
                        }}
                      >{t('productPage.applyButton')}</button>
                    </div>
                    {couponError && (
                      <p style={{ margin: '6px 0 0', fontSize: 12, color: C.red }}>{couponError}</p>
                    )}
                  </>
                )}
              </Sec>
            )}

            {/* Model + Rəng seçimi — tək, yığcam blokda (bellita.net tərzi) */}
            {(hasMultipleModels || hasMultipleColors) && (
              <Sec>
                {hasMultipleModels && (
                  <div style={{ marginBottom: hasMultipleColors ? 14 : 0 }}>
                    <Label>{t('productPage.model')}</Label>
                    <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 6 }}>
                      {uniqueModels.map((m) => {
                        const sel = currentModel === m;
                        const modelOos = variants
                          .filter(v => (v.modelName || '').trim() === m)
                          .every(v => v.inStock === false);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => !modelOos && selectModel(m)}
                            disabled={modelOos}
                            style={{
                              padding: '7px 14px', borderRadius: 20, cursor: modelOos ? 'not-allowed' : 'pointer',
                              background: sel ? C.black : C.white,
                              color: sel ? C.white : modelOos ? C.grayLt : C.black,
                              border: `1.5px solid ${sel ? C.black : C.border}`,
                              opacity: modelOos ? 0.45 : 1, transition: 'all 0.15s',
                              fontSize: 13, fontWeight: sel ? 600 : 500, fontFamily: FONT,
                            }}
                          >
                            {m}{modelOos && t('productPage.outOfStockSuffix')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {hasMultipleColors && (
                  /* Cüt sifariş: 1-ci və 2-ci ədəd yan-yana (yer qənaəti); uzun rəng adı sütun daxilində sətir keçir */
                  <div style={perUnitColors ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 } : undefined}>
                    <div>
                      {perUnitColors
                        ? <UnitLabel n={1} color={localizedColorName(variant.colorName, lang)} />
                        : <Label>{t('productPage.color')}<span style={{ color: C.black, textTransform: 'none' as const, letterSpacing: 0, fontWeight: 600 }}>{localizedColorName(variant.colorName, lang)}</span></Label>}
                      {renderSwatches(variantIdx, colorVariants, selectVariant)}
                    </div>

                    {perUnitColors && extraResolved.map((vIdx, k) => (
                      <div key={k}>
                        <UnitLabel n={k + 2} color={localizedColorName(variants[vIdx]?.colorName, lang)} />
                        {renderSwatches(vIdx, unitColorOptions, (i) => setExtraColor(k, i))}
                      </div>
                    ))}
                  </div>
                )}
              </Sec>
            )}

            {/* Say */}
            <Sec>
              <Label>{t('productPage.quantity')}</Label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const }}>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label={t('productPage.decreaseQty')} style={{
                    width: 32, height: 32, borderRadius: '6px 0 0 6px',
                    border: `1px solid ${C.border}`, background: C.bg,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}><Minus size={12} /></button>
                  <div style={{
                    width: 40, height: 32, border: `1px solid ${C.border}`,
                    borderLeft: 'none', borderRight: 'none',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 700, background: C.white, color: C.black,
                  }}>{qty}</div>
                  {/* maxQty: sadə tavan (99) — stok say ilə yox, on/off açarı ilə izlənir
                      (bax: lib/cartPricing.ts-dəki eyni məntiq, səbətdəki input üçün) */}
                  <button
                    onClick={() => setQty(q => Math.min(99, q + 1))}
                    disabled={qty >= 99}
                    aria-label={t('productPage.increaseQty')}
                    style={{
                      width: 32, height: 32, borderRadius: '0 6px 6px 0',
                      border: `1px solid ${C.border}`, background: C.bg,
                      cursor: qty >= 99 ? 'default' : 'pointer',
                      opacity: qty >= 99 ? 0.4 : 1,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  ><Plus size={12} /></button>
                </div>

                {(() => {
                  const amount = bulkDiscountPerUnit;
                  const isActive = qty >= 2;
                  const disc = Math.max(0, baseUnit - amount);
                  return (
                    <span style={{ fontSize: 12, fontWeight: 600, color: isActive ? C.green : C.grayLt }}>
                      {t('productPage.bulkPricePerUnit', { price: disc.toFixed(2) })}
                    </span>
                  );
                })()}
              </div>

              {showBulkNotice && (
                <div style={{
                  display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 10,
                  padding: '10px 12px', background: C.orangeBg, border: `1px solid ${C.orangeBd}`,
                  borderRadius: 8,
                }}>
                  <span style={{ fontSize: 12, color: '#7C2D12', lineHeight: 1.5, flex: 1 }}>
                    {t('productPage.bulkNotice')}{' '}
                    <a href={`tel:+${WHATSAPP_NUMBER}`} style={{ color: C.orange, fontWeight: 700, textDecoration: 'none' }}>
                      {PHONE_DISPLAY}
                    </a>
                  </span>
                  <button
                    onClick={() => setBulkNoticeDismissed(true)}
                    aria-label={t('productPage.dismissNotice')}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: '#7C2D12', flexShrink: 0, display: 'flex', padding: 2,
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </Sec>

            {/* Lazer çap seçimi — əvvəlcə yazı/şəkil seçilir, sonra müvafiq bölmə açılır */}
            <Sec>
              <Label>{t('productPage.customizationQuestion')}</Label>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  aria-pressed={wantsText}
                  onClick={() => setWantsText(v => !v)}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '12px 10px', borderRadius: 10, cursor: 'pointer', fontFamily: FONT,
                    border: `1.5px solid ${wantsText ? C.black : C.border}`,
                    background: wantsText ? C.black : C.white,
                    color: wantsText ? C.white : C.black,
                    fontSize: 13, fontWeight: 600, transition: 'all 0.15s',
                  }}
                >
                  {t('productPage.wantsTextBtn')}
                </button>
                <button
                  type="button"
                  aria-pressed={wantsImage}
                  onClick={() => setWantsImage(v => !v)}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '12px 10px', borderRadius: 10, cursor: 'pointer', fontFamily: FONT,
                    border: `1.5px solid ${wantsImage ? C.black : C.border}`,
                    background: wantsImage ? C.black : C.white,
                    color: wantsImage ? C.white : C.black,
                    fontSize: 13, fontWeight: 600, transition: 'all 0.15s',
                  }}
                >
                  {t('productPage.wantsImageBtn')}
                </button>
              </div>
              {(wantsText && wantsImage) && (
                <p style={{ margin: '10px 0 0', fontSize: 12, color: C.gray }}>
                  {t('productPage.twoSidedNote')}
                </p>
              )}
            </Sec>

            {/* Xüsusi yazı — yalnız "Yazı" seçilibsə görünür */}
            {wantsText && (
            <Sec>
              <Label>{t('productPage.enterYourText')}</Label>
              <textarea
                ref={printTextRef}
                value={printText}
                onChange={e => setPrintText(e.target.value)}
                maxLength={qty > 1 ? 1500 : 300}
                rows={1}
                placeholder={qty > 1 ? t('productPage.multiTextPlaceholder') : t('productPage.textPlaceholder')}
                style={{
                  width: '100%', background: C.white, border: `1px solid ${C.border}`,
                  borderRadius: 8, padding: '11px 14px', color: C.black,
                  fontFamily: selectedFont.family,
                  fontStyle: selectedFont.italic ? 'italic' : 'normal',
                  outline: 'none', boxSizing: 'border-box' as const,
                  resize: 'none' as const, overflow: 'hidden', minHeight: 44,
                  // Boşdursa placeholder yığcam (qeyd qutusu kimi incə), yazdıqca seçilən şriftlə böyüyür
                  fontSize: !printText ? 16 : fontStyle === 'script' ? 22 : 18,
                  lineHeight: 1.4,
                } as React.CSSProperties}
                onFocus={e => e.currentTarget.style.borderColor = C.blue}
                onBlur={e => e.currentTarget.style.borderColor = C.border}
              />
              {qty > 1 && (() => {
                const lines = printText.split('\n').map(l => l.trim()).filter(Boolean).length;
                const mismatch = lines > 1 && lines !== qty;
                return (
                  <div style={{ marginTop: 6, fontFamily: FONT }}>
                    <p style={{ margin: '0 0 4px', fontSize: 12, color: C.gray, lineHeight: 1.5 }}>{t('productPage.multiTextHint')}</p>
                    {lines > 0 && (
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: mismatch ? '#B45309' : C.gray }}>
                        {lines === 1
                          ? t('productPage.multiTextSame', { qty })
                          : mismatch
                            ? t('productPage.multiTextMismatch', { lines, qty })
                            : `✓ ${t('productPage.multiTextCount', { lines, qty })}`}
                      </p>
                    )}
                  </div>
                );
              })()}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 5 }}>
                <span style={{ fontSize: 11, color: C.grayLt, fontFamily: FONT }}>{printText.length}/{qty > 1 ? 1500 : 300}</span>
              </div>

              {/* Yazı forması — hər düymə öz şriftinin ADINI öz şriftində göstərir.
                  Bu üsul seçildikdə mətnin ÖZÜ yuxarıdakı sahədə canlı dəyişir —
                  uzun yazılarda kiçik kartlarda kəsilmə problemi olmur. */}
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
                <p style={{ margin: '0 0 9px', fontSize: 12, fontWeight: 600, color: C.gray, fontFamily: FONT }}>
                  {t('productPage.fontStyleQuestion')}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {FONT_STYLES.map((f) => {
                    const active = fontStyle === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFontStyle(f.id)}
                        style={{
                          display: 'flex', flexDirection: 'column' as const, alignItems: 'center',
                          justifyContent: 'center', gap: 4, minHeight: 56,
                          padding: '10px 6px', borderRadius: 10, cursor: 'pointer',
                          border: `1.5px solid ${active ? C.black : C.border}`,
                          background: active ? '#FAFAF8' : C.white,
                          transition: 'border-color 0.15s',
                        }}
                      >
                        <span style={{
                          fontFamily: f.family,
                          fontStyle: f.italic ? 'italic' : 'normal',
                          fontSize: f.id === 'script' ? 18 : 14,
                          color: C.black,
                          lineHeight: 1.2,
                        }}>
                          {f.id === 'script' ? 'Ravio' : f.name.split(' ')[0]}
                        </span>
                        <span style={{ fontSize: 10, color: active ? C.black : C.grayLt, fontFamily: FONT, fontWeight: active ? 700 : 400, textAlign: 'center' as const }}>
                          {f.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Sec>
            )}

            {/* Əlavə qeyd — Yazı VƏ ya Şəkil seçilibsə görünür. QƏSDƏN yazı sahəsindən
                AYRI saxlanılıb: yazı sahəsi seçilən şriftlə (məs. kursiv əlyazma)
                göstərilir, amma qeyd sahəsi HƏMİŞƏ adi, oxunaqlı şriftdədir — çünki
                bura yazılan "ölçünü kiçildin", "sağa tərəf yazın" kimi qeydlər
                istehsalçı üçündür, bəzəkli şriftdə çətin oxunardı. */}
            {(wantsText || wantsImage) && (
            <Sec>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, marginBottom: 8 }}>
                <span style={{ color: C.orange, fontSize: 13, lineHeight: '18px' }}>★</span>
                <span style={{ fontSize: 12, color: C.gray, lineHeight: 1.5, fontFamily: FONT }}>
                  {t('productPage.additionalNoteLabel')}
                </span>
              </div>
              <textarea
                value={printNote}
                onChange={e => setPrintNote(e.target.value)}
                maxLength={200}
                rows={2}
                placeholder={t('productPage.additionalNotePlaceholder')}
                style={{
                  width: '100%', background: C.white, border: `1px solid ${C.border}`,
                  borderRadius: 8, padding: '11px 14px', color: C.black, fontFamily: FONT,
                  outline: 'none', boxSizing: 'border-box' as const,
                  resize: 'vertical' as const, minHeight: 60, fontSize: 16,
                } as React.CSSProperties}
                onFocus={e => e.currentTarget.style.borderColor = C.blue}
                onBlur={e => e.currentTarget.style.borderColor = C.border}
              />
            </Sec>
            )}

            {/* Şəkil yüklə — yalnız "Şəkil" seçilibsə görünür */}
            {wantsImage && (
            <Sec>
              <Label>
                {t('productPage.addImageLabel')}{' '}
                <span style={{ fontWeight: 400, textTransform: 'none' as const, letterSpacing: 0, color: C.grayLt, fontSize: 10 }}>
                  {t('productPage.freeLabel')}
                </span>
              </Label>
              <div style={{ background: C.blueBg, border: `1px solid ${C.blueBd}`, borderRadius: 8, padding: '10px 13px', marginBottom: 12, fontSize: 12, color: '#1E40AF', lineHeight: 1.65 }}>
                {t('productPage.imageUploadHint')}
              </div>

              {uploadedImgs.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
                  {uploadedImgs.map(im => (
                    <div key={im.id} style={{ position: 'relative' }}>
                      <img src={im.preview} alt={t('productPage.uploadedAlt')} style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 8, background: C.bg, border: `1px solid ${im.url ? C.green : C.blueBd}`, opacity: im.url ? 1 : 0.5 }} />
                      {im.url ? (
                        <button type="button" onClick={() => handleRemoveImage(im.id)} aria-label="×" style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.55)', border: 'none', borderRadius: '50%', width: 24, height: 24, color: C.white, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <X size={12} />
                        </button>
                      ) : (
                        <svg width="22" height="22" viewBox="0 0 18 18" style={{ position: 'absolute', top: '50%', left: '50%', marginTop: -11, marginLeft: -11, animation: 'ravio-spin 0.8s linear infinite' }}>
                          <circle cx="9" cy="9" r="7" fill="none" stroke={C.blueBd} strokeWidth="2.5" />
                          <path d="M9 2 A7 7 0 0 1 16 9" fill="none" stroke={C.blue} strokeWidth="2.5" strokeLinecap="round" />
                        </svg>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {uploadedImgs.length < MAX_IMAGES && (
                <label style={{
                  display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '20px', border: `1.5px dashed ${C.border}`, borderRadius: 10, cursor: 'pointer', background: C.bg,
                }}>
                  <Upload size={20} color={C.grayLt} />
                  <span style={{ fontSize: 13, color: C.gray }}>
                    {uploadedImgs.length === 0 ? t('productPage.clickToChooseImage') : t('productPage.addAnotherImage', { current: uploadedImgs.length, max: MAX_IMAGES })}
                  </span>
                  <span style={{ fontSize: 11, color: C.grayLt }}>{t('productPage.imageFormatHint')}</span>
                  <input type="file" multiple accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleImageUpload} />
                </label>
              )}

              {readyImageUrls.length > 0 && !uploadLoading && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, padding: '8px 12px', background: C.greenBg, border: '1px solid #BBF7D0', borderRadius: 8 }}>
                  <Check size={14} color={C.green} strokeWidth={2.5} />
                  <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>{t('productPage.imageReady')}</span>
                </div>
              )}

              {uploadError && <p style={{ fontSize: 12, color: C.red, margin: '6px 0 0' }}>{uploadError}</p>}
            </Sec>
            )}

            {/* Qablaşdırma — YALNIZ bu məhsul üçün Sanity-də qutu təyin olunubsa görünür */}
            {boxAvailable && (
              <Sec last>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: C.black, fontFamily: FONT }}>
                    {t('productPage.boxQuestion')}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wantsDifferentBox}
                    aria-label={t('productPage.boxQuestion')}
                    onClick={() => setWantsDifferentBox(v => !v)}
                    style={{
                      flexShrink: 0, width: 44, height: 26, borderRadius: 13, border: 'none',
                      background: wantsDifferentBox ? C.green : C.border, position: 'relative',
                      cursor: 'pointer', transition: 'background 0.15s', padding: 0,
                    }}
                  >
                    <span style={{
                      position: 'absolute', top: 3, left: wantsDifferentBox ? 21 : 3,
                      width: 20, height: 20, borderRadius: '50%', background: C.white,
                      transition: 'left 0.15s', boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                    }} />
                  </button>
                </div>

                {wantsDifferentBox && (
                <div style={{ marginTop: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
                  {effectiveBoxes.map((b: BoxOption) => {
                    const sel = boxId === b.id;
                    return (
                      <div
                        key={b.id}
                        onClick={() => setBoxId(b.id)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBoxId(b.id); } }}
                        role="button"
                        tabIndex={0}
                        aria-pressed={sel}
                        style={{
                          position: 'relative', cursor: 'pointer',
                          border: `2px solid ${sel ? C.black : C.border}`,
                          borderRadius: 10, overflow: 'hidden', transition: 'all 0.15s',
                          background: sel ? '#F8F8F8' : C.white,
                        }}>
                        <div style={{ aspectRatio: '1/1', background: C.bg, overflow: 'hidden' }}>
                          {b.imageUrl ? (
                            <img src={toWebP(b.imageUrl, 200)} alt={b.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
                          ) : (
                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>📦</div>
                          )}
                        </div>
                        <div style={{ padding: '7px 8px' }}>
                          <div style={{ fontSize: 11, fontWeight: 600, color: sel ? C.black : C.gray, marginBottom: 2 }}>{b.name}</div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: sel ? C.orange : b.price > 0 ? C.orange : C.green }}>
                            {b.price === 0 ? t('productPage.free') : `+${b.price.toFixed(2)} ₼`}
                          </div>
                        </div>
                        {sel && (
                          <div style={{ position: 'absolute', top: 6, right: 6, background: C.black, borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Check size={12} color={C.white} strokeWidth={3} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {box?.desc && <p style={{ margin: '10px 0 0', fontSize: 12, color: C.grayLt }}>{box.desc}</p>}
                </div>
                )}
              </Sec>
            )}

            {/* Səbətə əlavə et — sticky footer on mobile, inline on desktop */}
            <div style={{
              marginTop: 20,
              position: 'sticky' as const,
              bottom: 0,
              background: C.bg,
              padding: '12px 0 max(16px, env(safe-area-inset-bottom, 16px))',
              borderTop: `1px solid ${C.border}`,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 13, color: C.gray }}>
                  {qty} {t('productPage.unitSuffix')}{boxFee > 0 ? ` + ${box?.name}` : ''}
                </span>
                {hasAnyDiscount ? (
                  <div style={{ textAlign: 'right' as const }}>
                    <span style={{ fontSize: 13, color: C.grayLt, textDecoration: 'line-through', display: 'block' }}>
                      {origSub.toFixed(2)} ₼
                    </span>
                    <span style={{ fontSize: 18, fontWeight: 800, color: C.green }}>
                      {finalPrice.toFixed(2)} ₼
                    </span>
                  </div>
                ) : (
                  <span style={{ fontSize: 18, fontWeight: 800, color: C.black }}>
                    {finalPrice.toFixed(2)} ₼
                  </span>
                )}
              </div>
              {(bulkDiscTotal > 0 || customerDisc > 0 || couponDiscount > 0) && (
                <div style={{ fontSize: 11, color: C.green, fontWeight: 600, textAlign: 'right' as const, marginBottom: 8 }}>
                  {bulkDiscTotal > 0 && t('productPage.quantityDiscount', { amount: bulkDiscTotal.toFixed(2) })}
                  {bulkDiscTotal > 0 && (customerDisc > 0 || couponDiscount > 0) && ' · '}
                  {customerDisc > 0 && t('productPage.customerDiscount', { amount: customerDisc.toFixed(2) })}
                  {customerDisc > 0 && couponDiscount > 0 && ' · '}
                  {couponDiscount > 0 && t('productPage.couponDiscount', { amount: couponDiscount.toFixed(2) })}
                </div>
              )}
              <button
                onClick={handleAddToCart}
                disabled={uploadLoading}
                style={{
                  width: '100%', padding: '16px', borderRadius: 12, border: 'none',
                  background: addedToCart ? C.green : uploadLoading ? C.grayLt : C.orange,
                  color: C.white, fontSize: 16, fontWeight: 700,
                  cursor: uploadLoading ? 'not-allowed' : 'pointer',
                  fontFamily: FONT,
                  boxShadow: (uploadLoading || addedToCart) ? 'none' : '0 4px 16px rgba(255,106,0,0.28)',
                  transition: 'background 0.2s',
                  minHeight: 54,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                }}
              >
                {addedToCart
                  ? <><Check size={18} /> {t('productPage.addedToCart')}</>
                  : uploadLoading
                    ? t('productPage.uploadingShort')
                    : t('productPage.addToCartButton')}
              </button>
              <p style={{ fontSize: 12, color: C.grayLt, textAlign: 'center' as const, lineHeight: 1.5, margin: '10px 0 0' }}>
                {t('productPage.returnNote')}{' '}
                <a href={lang === 'en' ? '/en/qaydalar' : '/qaydalar'} target="_blank" rel="noopener noreferrer" style={{ color: C.orange, fontWeight: 600, textDecoration: 'underline' }}>
                  {t('productPage.returnLink')}
                </a>
              </p>
            </div>

          </div>{/* /detail col */}
        </div>{/* /grid */}
      </div>

      {product.reviews && product.reviews.length > 0 && (
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 16px' }}>
          <h2 style={{ margin: '24px 0 8px', fontSize: 11, fontWeight: 700, color: C.gray, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            {t('product.reviewsHeading', 'Rəylər')}
          </h2>
        </div>
      )}
      {product.reviews && product.reviews.length > 0 && (
        <ProductReviews reviews={product.reviews} />
      )}

    </div>
  );
};

export default ProductPage;