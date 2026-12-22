import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Trash2, ShoppingBag, ArrowRight, Edit3, ChevronLeft, Minus, Plus } from 'lucide-react';
import { CartItem, MetroSchedule, Coupon, Product } from '../types';
import { F, FORM_COLORS as C } from '../tokens';
import { WHATSAPP_NUMBER } from '../constants/contact';
import { FONT_STYLES } from '../constants/defaults';
import { toWebP } from '../lib/image';
import { getMaxQuantityForItem } from '../lib/cartPricing';
import { getEffectiveUnitPrice } from '../lib/orderPricing.js';
import { hasMixedColors, colorSummary } from '../lib/unitColors';
import { getUtm } from '../lib/utm';
import { useTranslation } from 'react-i18next';
import { getLangFromPath } from '../i18n/useLocalizedNav';
import { localizedProductName, localizedColorName } from '../lib/productLocale';
import '../styles/cart-drawer.css';

const FONT = F.sans;

const MONTHS_AZ = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'İyun',
  'İyul',
  'Avqust',
  'Sentyabr',
  'Oktyabr',
  'Noyabr',
  'Dekabr',
];

// MONTHS_AZ ilə eyni indeks sırası — Select-də göstərilən etiket üçün.
// Saxlanan DƏYƏR (kurMonth/bdMonth state) həmişə Azərbaycanca qalır ki,
// MONTHS_AZ.indexOf() və WhatsApp sifariş mesajı toxunulmaz işləsin;
// yalnız istifadəçiyə göstərilən mətn dilə görə dəyişir.
const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS_LIST = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));

const ORDER_YEARS = Array.from({ length: 3 }, (_, i) => String(new Date().getFullYear() + i));
const currentYear = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: currentYear - 1969 }, (_, i) => String(1970 + i)).reverse();

function getMinDeliveryDate(days = 3): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

function azDateStr(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS_AZ[date.getMonth()]} ${date.getFullYear()}`;
}

// Sanity-də metro günü həftənin günü kimi saxlanır (məs. "Çərşənbə").
// Müştəriyə və WhatsApp mesajına isə YALNIZ real tarix (məs. "05 Noyabr 2026") çıxır.
const WEEKDAY_INDEX: Record<string, number> = {
  'Bazar': 0,
  'Bazar ertəsi': 1,
  'Çərşənbə axşamı': 2,
  'Çərşənbə': 3,
  'Cümə axşamı': 4,
  'Cümə': 5,
  'Şənbə': 6,
};
const WEEKDAY_NAMES_BY_INDEX = ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'];
const METRO_DATES_PER_WEEKDAY = 4;

// Verilmiş həftə günü üçün ən yaxın tarixləri qaytarır (minimum tarixdən başlayaraq).
function getUpcomingDatesForWeekday(weekdayName: string, count: number, minDays = 3): Date[] {
  const target = WEEKDAY_INDEX[weekdayName];
  if (target === undefined) return [];
  const first = getMinDeliveryDate(minDays);
  while (first.getDay() !== target) first.setDate(first.getDate() + 1);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(first);
    d.setDate(first.getDate() + i * 7);
    return d;
  });
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function fromDateKey(key: string): Date | null {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  products?: Product[];
  onRemove: (cartId: string) => void;
  onEdit: (item: CartItem) => void;
  onUpdateQuantity?: (cartId: string, quantity: number) => void;
  onGoToProducts?: () => void;
  onClearCart?: () => void;
  metroSchedule?: MetroSchedule;
  coupons?: Coupon[];
}

function getItemSubtotal(item: CartItem): number {
  if (item.finalTotal !== undefined) return item.finalTotal;
  const base = getEffectiveUnitPrice(item.price, item.discountPrice);
  return base * item.quantity + (item.boxPrice ?? 0);
}

function money(value: number): string {
  return `${value.toFixed(2)} ₼`;
}

// Yazı: tək yazıdırsa əvvəlki kimi "- Yazı: ...", çox sətirlidirsə nömrələnmiş siyahı:
// YAZILAR (30):\n1. Aysel\n2. Murad ...
function formatCustomText(text?: string): string {
  if (!text || !text.trim()) return '';
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length <= 1) return `- Yazı: ${lines[0] ?? ''}`;
  return [`- YAZILAR (${lines.length}):`, ...lines.map((l, i) => `${i + 1}. ${l}`)].join('\n');
}

// Son göndərilən sifariş (7 gün ərzində) — çatdırılma vaxtını dəyişmək üçün
function readLastOrder(): { title: string } | null {
  try {
    const raw = localStorage.getItem('ravio_last_order');
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o?.title || Date.now() - Number(o.ts) > 7 * 24 * 3600 * 1000) return null;
    return { title: String(o.title) };
  } catch { return null; }
}

function openWhatsAppMessage(message: string) {
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

// Sanity CDN linkini ravio.az üzərindən keçən "təmiz" linkə çevirir. Bunsuz
// WhatsApp mesajında layihə ID-si ("w7scii42") 2 dəfə görünürdü: həm avtomatik
// link-önizləmə kartında, həm mesajın öz mətnində. İndi hər ikisində YALNIZ
// "ravio.az" görünür, cdn.sanity.io/layihə ID-si heç görünmür. /api/img
// serverless funksiyası əsl Sanity linkinə 302 ilə yönləndirir (bax: api/img.js).
function toCleanImageUrl(sanityUrl: string | undefined): string {
  if (!sanityUrl) return '';
  const match = sanityUrl.match(/\/production\/([a-f0-9]+-\d+x\d+\.\w+)$/i);
  if (!match) return sanityUrl; // Format tanınmadı, orijinal linki saxla (heç vaxt sındırma)
  return `https://ravio.az/api/img?f=${match[1]}`;
}

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p style={{ fontSize: 11, fontWeight: 700, color: C.gray, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 0.4 }}>
    {children}
  </p>
);

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input
    {...props}
    style={{
      width: '100%',
      background: C.white,
      border: `1px solid ${C.border}`,
      borderRadius: 8,
      padding: '12px 14px',
      color: C.black,
      fontSize: 14,
      fontFamily: FONT,
      outline: 'none',
      boxSizing: 'border-box',
      ...props.style,
    }}
  />
);

const Select: React.FC<{
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  ariaLabel?: string;
  getLabel?: (option: string) => string;
}> = ({ value, onChange, options, placeholder, ariaLabel, getLabel }) => (
  <select
    value={value}
    aria-label={ariaLabel || placeholder}
    onChange={(event) => onChange(event.target.value)}
    style={{
      width: '100%',
      minWidth: 0,
      background: C.white,
      border: `1px solid ${C.border}`,
      borderRadius: 8,
      padding: '12px 6px',
      color: value ? C.black : C.grayLt,
      fontSize: 13,
      textOverflow: 'ellipsis',
      fontFamily: FONT,
      outline: 'none',
      boxSizing: 'border-box',
    }}
  >
    <option value="" disabled>{placeholder}</option>
    {options.map((option) => (
      <option key={option} value={option}>{getLabel ? getLabel(option) : option}</option>
    ))}
  </select>
);

const Section: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, padding: 14, marginBottom: 12 }}>
    {children}
  </div>
);

const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  products,
  onRemove,
  onEdit,
  onUpdateQuantity,
  onGoToProducts,
  onClearCart,
  metroSchedule,
}) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const lang = getLangFromPath(location.pathname);
  // Yalnız SƏBƏTİN GÖRÜNTÜSÜ üçün — WhatsApp mesajı və Meta CAPI item_name
  // isə həmişə item.productName (Azərbaycanca, sifariş zamanı çəkilmiş ad)
  // istifadə etməyə davam edir, çünki sifarişlər birbaşa istehsalçıya gedir
  // və orda dəqiq Azərbaycanca ad lazımdır.
  const displayProductName = (item: CartItem): string => {
    const linked = products?.find((p) => p.id === item.productId);
    return linked ? localizedProductName(linked, lang) : item.productName;
  };
  // Saxlanan dəyər (kurMonth/bdMonth) həmişə Azərbaycanca ay adıdır — yalnız
  // dropdown-da göstərilən mətni dilə görə dəyişirik, WhatsApp mesajı və
  // MONTHS_AZ.indexOf() məntiqi toxunulmaz qalır.
  const monthLabel = (azMonth: string): string =>
    lang === 'en' ? (MONTHS_EN[MONTHS_AZ.indexOf(azMonth)] ?? azMonth) : azMonth;
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPolicyNotice, setShowPolicyNotice] = useState(false);

  const [custName, setCustName] = useState('');
  const [phone, setPhone] = useState('');
  const [bdDay, setBdDay] = useState('');
  const [bdMonth, setBdMonth] = useState('');
  const [bdYear, setBdYear] = useState('');

  const [delivery, setDelivery] = useState<'kuryer' | 'metro' | 'post'>('kuryer');
  const [isExpressDelivery, setIsExpressDelivery] = useState(false);
  const [address, setAddress] = useState('');
  const [courierLocation, setCourierLocation] = useState('');
  const [courierSettlement, setCourierSettlement] = useState('');
  const [kurDay, setKurDay] = useState('');
  const [kurMonth, setKurMonth] = useState('');
  const [kurYear, setKurYear] = useState(String(new Date().getFullYear()));
  const [metro, setMetro] = useState('');
  const [metroDate, setMetroDate] = useState(''); // "YYYY-MM-DD"
  const [metroTime, setMetroTime] = useState('');

  if (!isOpen) return null;

  const stations = (metroSchedule?.stations ?? []).filter((station) => station.isActive !== false);
  const selectedStation = stations.find((station) => station.name === metro);
  // Stansiyanın hər aktiv həftə günü üçün real tarixlər, tarix sırası ilə
  const metroDateOptions = (selectedStation?.daySchedules ?? [])
    .flatMap((day) => getUpcomingDatesForWeekday(day.day, METRO_DATES_PER_WEEKDAY, isExpressDelivery ? 1 : 3))
    .sort((a, b) => a.getTime() - b.getTime())
    .map((date) => ({ key: toDateKey(date), label: azDateStr(date), date }));
  const selectedMetroDateObj = metroDate ? fromDateKey(metroDate) : null;
  // Seçilmiş tarixin həftə günü — yalnız Sanity cədvəlindən saatları tapmaq üçün (müştəriyə göstərilmir)
  const metroDay = selectedMetroDateObj ? WEEKDAY_NAMES_BY_INDEX[selectedMetroDateObj.getDay()] : '';
  const selectedMetroSchedule = selectedStation?.daySchedules?.find((day) => day.day === metroDay);
  const metroTimes = selectedMetroSchedule?.allDayOpen
    ? ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00']
    : selectedMetroSchedule?.timeSlots ?? [];

  const baseTotal = items.reduce((sum, item) => sum + getItemSubtotal(item), 0);
  const deliveryFee = isExpressDelivery && delivery !== 'post' ? 9.9 : 0;
  const grandTotal = baseTotal + deliveryFee;
  const deposit = Math.ceil(grandTotal * 0.5);
  const remaining = grandTotal - deposit;

  // Endirim xülasəsi üçün hesablamalar
  const originalTotal = items.reduce((sum, item) => sum + item.price * item.quantity + (item.boxPrice ?? 0), 0);
  const totalSaleDiscount = items.reduce((sum, item) => {
    if (item.discountPrice && item.discountPrice < item.price) {
      return sum + (item.price - item.discountPrice) * item.quantity;
    }
    return sum;
  }, 0);
  const totalBulkDiscount = items.reduce((sum, item) => sum + (item.bulkDiscountAmount ?? 0), 0);
  const totalCustomerDiscount = items.reduce((sum, item) => sum + (item.customerDiscount ?? 0), 0);
  const totalCouponDiscount = items.reduce((sum, item) => sum + (item.couponDiscount ?? 0), 0);
  const hasAnyDiscount = totalSaleDiscount > 0 || totalBulkDiscount > 0 || totalCustomerDiscount > 0 || totalCouponDiscount > 0;
  const customerTypeLabel = items.find(i => i.customerType === 'loyal') ? 'Daimi müştəri (−20%)' :
                            items.find(i => i.customerType === 'new')   ? 'Yeni müştəri (−10%)'  : '';
  // Səbətdə göstərilən etiket seçilmiş dildədir (yuxarıdakı customerTypeLabel isə WhatsApp mesajı üçün Azərbaycancadır)
  const customerTypeLabelUi = items.find(i => i.customerType === 'loyal') ? t('cartDrawer.customerLoyalLabel') :
                              items.find(i => i.customerType === 'new')   ? t('cartDrawer.customerNewLabel')   : '';
  const couponCodeLabel = items.map(i => i.couponCode).filter(Boolean).join(', ');

  const birthDate = bdDay && bdMonth && bdYear ? `${bdDay} ${bdMonth} ${bdYear}` : 'Bildirilməyib';
  const deliveryLabel = delivery === 'metro' ? 'Metro' : delivery === 'post' ? 'Poçt' : 'Ünvana çatdırılma';
  const deliveryDate = delivery === 'metro'
    ? (selectedMetroDateObj ? azDateStr(selectedMetroDateObj) : '')
    : `${kurDay} ${kurMonth} ${kurYear}`;
  const deliveryTime = delivery === 'metro' ? metroTime : 'Gün ərzində';
  const deliveryPlace = delivery === 'metro' ? metro : delivery === 'kuryer' ? [courierLocation, courierSettlement, address].filter(Boolean).join(', ') : address;

  const minDeliveryDate = getMinDeliveryDate(isExpressDelivery ? 1 : 3);
  const minDateDisplay = azDateStr(minDeliveryDate);
  const selectedDeliveryDate: Date | null = (() => {
    if (delivery === 'metro' || !kurDay || !kurMonth || !kurYear) return null;
    const mi = MONTHS_AZ.indexOf(kurMonth);
    if (mi === -1) return null;
    return new Date(parseInt(kurYear), mi, parseInt(kurDay));
  })();
  const deliveryDateValid = delivery === 'metro'
    ? (selectedMetroDateObj !== null && selectedMetroDateObj >= minDeliveryDate)
    : (selectedDeliveryDate !== null && selectedDeliveryDate >= minDeliveryDate);

  // Yalnız +994XXXXXXXXX (13 simvol) və ya 0XXXXXXXXX (10 rəqəm); boşluq/tire yoxdur
  const phoneValid = /^(\+994\d{9}|0\d{9})$/.test(phone);

  const hasUnavailableItems = items.some((item) => item.cartStatus === 'unavailable');
  const checkoutValid =
    !hasUnavailableItems &&
    custName.trim().length > 0 &&
    phoneValid &&
    deliveryDateValid &&
    (delivery === 'metro'
      ? metro.trim().length > 0 && metroDate.trim().length > 0 && metroTime.trim().length > 0
      : address.trim().length > 0 && (delivery !== 'kuryer' || courierLocation.trim().length > 0) && kurDay.trim().length > 0 && kurMonth.trim().length > 0 && kurYear.trim().length > 0);

  function makeOrderNumber(date: Date) {
    return `RV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}${String(date.getSeconds()).padStart(2, '0')}`;
  }

  // WhatsApp mesajının başlığı üçün tarix-saat kodu: "11.11.26-08:35:12"
  // (Daxili orderNumber — RV-YYYYMMDD-HHMMSS — izləmə/dublikat qoruması üçün olduğu kimi qalır)
  function makeOrderTitle(date: Date) {
    const p2 = (n: number) => String(n).padStart(2, '0');
    return `Ravio - ${p2(date.getDate())}.${p2(date.getMonth() + 1)}.${String(date.getFullYear()).slice(-2)}-${p2(date.getHours())}:${p2(date.getMinutes())}:${p2(date.getSeconds())}`;
  }

  function buildMessage(orderNumber: string, orderTitle: string, policyAcceptedAt: string, policyVersion: string) {
    // Cəmi neçə ədəd məhsul var (sayları toplayırıq) — 2 və daha çoxdursa istehsalçıya qeyd əlavə olunur
    const totalUnits = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
    // İSTEHSALÇI hissəsi: yalnız istehsalçıya lazım olanlar — yazı, yazı tipi və linklər.
    // Telefon, ünvan, qiymət bu hissədə YOXDUR.
    const producerNote = totalUnits > 1
      ? `- Cəmi ${totalUnits} məhsul var. Hər məhsul ayrı qutu və ayrı paketdə hazırlansın.`
      : '';

    const producerItemsText = items.map((item, index) => {
      // Məhsul şəkli: ravio.az/api/img linki (məhsulun özünü göstərir)
      const productUrl = toCleanImageUrl(item.images?.[0]);

      // 1) Yazı qrupu: yazı + yazı tipi (+ varsa yazı barədə əlavə qeyd)
      const textBlock = [
        formatCustomText(item.customText),
        item.customText && item.printFontId ? `- Yazı forması: ${FONT_STYLES.find(f => f.id === item.printFontId)?.name ?? ''}` : '',
        item.printNote ? `- Əlavə qeyd: ${item.printNote}` : '',
        index === 0 ? producerNote : '', // "Cəmi N məhsul var" — Əlavə qeyddən sonra, bir dəfə
      ].filter(Boolean).join('\n');

      // 2) Link qrupu: qutu şəkli (yalnız fərqli qutu seçilibsə), müştəri şəkli, məhsul şəkli
      const boxLine = item.boxName
        ? (item.boxImageUrl
            ? `- Qutu şəkli: ${toCleanImageUrl(item.boxImageUrl)}`
            : `- Qutu: ${item.boxName}`) // qutunun şəkli yoxdursa adı yazılır ki, məlumat itməsin
        : '';
      const customerPhotoUrls = (item.specialRequest?.match(/https?:\/\/\S+/g) ?? []);
      const customerPhotoLines = customerPhotoUrls.map((u, i) =>
        customerPhotoUrls.length === 1 ? `- Müştəri şəkli: ${u}` : `- Müştəri şəkli ${i + 1}: ${u}`);
      // Qarışıq rəng (məs. 1 gümüşü + 1 qızılı): hər ədədin öz rəngi və öz şəkli ayrıca yazılır
      const mixedUnits = hasMixedColors(item) && item.units ? item.units : null;
      const productLines = mixedUnits
        ? mixedUnits.map((u, k) => {
            const url = toCleanImageUrl(u.image);
            return `- ${k + 1}-ci ədəd (${u.colorName}): ${url || '—'}`;
          })
        : [productUrl ? `- Məhsul şəkli: ${productUrl}` : ''];
      const linkBlock = [
        boxLine,
        ...customerPhotoLines,
        ...productLines,
      ].filter(Boolean).join('\n');

      // Say yalnız 1-dən çoxdursa yazılır (bot default olaraq 1 ədəd qəbul edir)
      const qtyLine = item.quantity > 1 ? `- Say: ${item.quantity} ədəd` : '';

      // Yazı qrupu ilə link qrupu arasında düz 1 boş sətir
      return [`MƏHSUL ${index + 1}`, qtyLine].filter(Boolean).join('\n')
        + '\n' + [textBlock, linkBlock].filter(Boolean).join('\n\n');
    }).join('\n\n');

    const priceLines: string[] = [
      `- İlkin qiymət: ${money(originalTotal)}`,
    ];
    if (totalSaleDiscount > 0) priceLines.push(`- Satış endirimi: −${money(totalSaleDiscount)}`);
    if (totalBulkDiscount > 0) priceLines.push(`- Toplu endirim: −${money(totalBulkDiscount)}`);
    if (totalCustomerDiscount > 0) priceLines.push(`- Müştəri endirimi${customerTypeLabel ? ` (${customerTypeLabel})` : ''}: −${money(totalCustomerDiscount)}`);
    if (totalCouponDiscount > 0) priceLines.push(`- Kupon endirimi${couponCodeLabel ? ` (${couponCodeLabel})` : ''}: −${money(totalCouponDiscount)}`);
    if (deliveryFee > 0) priceLines.push(`- Təcili çatdırılma: ${money(deliveryFee)}`);
    priceLines.push(`- Yekun məbləğ: ${money(grandTotal)}`);
    priceLines.push(`- Beh (50%): ${money(deposit)}`);
    priceLines.push(`- Qalıq: ${money(remaining)}`);

    return [
      `SİFARİŞ: ${orderTitle}`,
      '',
      producerItemsText,
      '',
      '═════ ÇATDIRILMA ═════',
      `- Metod: ${deliveryLabel}${isExpressDelivery && delivery !== 'post' ? ' — TƏCİLİ (48 saat ərzində)' : ''}`,
      ...(isExpressDelivery && delivery !== 'post' ? ['- Təcili çatdırılma haqqı: 9,90 ₼'] : []),
      `- Müştəri: ${custName}`,
      `- Əlaqə: ${phone}`,
      `- ${delivery === 'metro' ? 'Metro' : 'Ünvan'}: ${deliveryPlace}`,
      `- Tarix: ${deliveryDate}`,
      `- Saat: ${deliveryTime}`,
      `- Doğum tarixi: ${birthDate}`,
      '',
      '─────────────────',
      'MƏBLƏĞ',
      ...priceLines,
      '',
      '═════ MÜŞTƏRİ TƏSDİQİ ═════',
      'Müştəri çatdırılma və qaytarılma şərtlərini oxuyub qəbul etdiyini təsdiqləyib.',
      `- Təsdiq vaxtı: ${new Date(policyAcceptedAt).toLocaleString('az-AZ', { timeZone: 'Asia/Baku' })}`,
      `- Qaydaların versiyası: ${policyVersion}`,
    ].join('\n');
  }

  function handleWhatsApp() {
    if (!checkoutValid || isSubmitting) return;
    setIsSubmitting(true);

    const now = new Date();
    const orderNumber = makeOrderNumber(now);
    const orderTitle = makeOrderTitle(now);
    const policyAcceptedAt = now.toISOString();
    const policyVersion = '2026-12-15-v2';
    const message = buildMessage(orderNumber, orderTitle, policyAcceptedAt, policyVersion);

    // Müştəri təsdiqi WhatsApp mətninə daxil edilir; sifariş Sanity-də saxlanılmır.
    openWhatsAppMessage(message);

    if (typeof (window as any).trackEvent !== 'undefined') {
      (window as any).trackEvent('generate_lead', {
        value: grandTotal, currency: 'AZN', method: 'whatsapp',
        lead_source: 'whatsapp_order', lead_stage: 'whatsapp_opened', order_number: orderNumber,
      });
    }
    if (typeof (window as any).fbq !== 'undefined') {
      (window as any).fbq('track', 'Lead', {
        value: grandTotal, currency: 'AZN',
        content_ids: items.map(i => i.productId), content_type: 'product',
      }, { eventID: orderNumber });
    }
    try {
      localStorage.setItem('ravio_has_ordered', '1');
      localStorage.setItem('ravio_last_order', JSON.stringify({ title: orderTitle, ts: now.getTime() }));
    } catch {}

    fetch('/api/capi', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'Lead', eventId: orderNumber, value: grandTotal,
        contentIds: items.map(i => i.productId), phone,
      }),
    }).catch((err) => console.error('Lead izləmə sorğusu uğursuz oldu (sifarişə təsiri yoxdur):', err));

    onClearCart?.();
    setIsCheckingOut(false);
    onClose();
    setIsSubmitting(false);
  }

  const lastOrder = items.length === 0 ? readLastOrder() : null;

  return (
    <div
      role="presentation"
      style={{ position: 'fixed', inset: 0, zIndex: 1500, background: 'rgba(0,0,0,0.5)', fontFamily: FONT }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
          setIsCheckingOut(false);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('cartDrawer.ariaLabel')}
        className="ravio-cart-drawer"
        style={{ background: C.bg }}
      >
        <div style={{ background: C.white, borderBottom: `1px solid ${C.border}`, padding: '18px 20px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {isCheckingOut && (
                <button
                  onClick={() => setIsCheckingOut(false)}
                  aria-label={t('cartDrawer.back')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', color: C.gray }}
                >
                  <ChevronLeft size={20} />
                </button>
              )}
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.black }}>
                {isCheckingOut ? t('cartDrawer.checkoutButton') : `${t('cartDrawer.title')} (${items.length})`}
              </h2>
            </div>
            <button
              aria-label={t('cartDrawer.close')}
              onClick={() => {
                onClose();
                setIsCheckingOut(false);
              }}
              style={{ width: 32, height: 32, borderRadius: '50%', background: C.bg, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {items.length === 0 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
            <ShoppingBag size={48} color={C.grayLt} />
            <p style={{ fontSize: 15, color: C.gray, margin: 0, textAlign: 'center' }}>{t('cartDrawer.emptyText')}</p>
            <button
              onClick={onGoToProducts}
              style={{ padding: '12px 28px', background: C.orange, color: C.white, border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}
            >
              {t('cartDrawer.browseCta')}
            </button>
            {lastOrder && (
              <div style={{ marginTop: 8, padding: 16, border: `1px solid ${C.border}`, borderRadius: 10, background: C.white, textAlign: 'center', maxWidth: 320 }}>
                <p style={{ fontSize: 13, color: C.gray, margin: '0 0 10px', lineHeight: 1.5 }}>{t('cartDrawer.changeDeliveryText', { order: lastOrder.title })}</p>
                <button
                  onClick={() => openWhatsAppMessage(`Salam, ${lastOrder.title} nömrəli sifarişimin çatdırılma vaxtını dəyişmək istəyirəm.\nYeni tarix/saat: `)}
                  style={{ padding: '10px 20px', background: C.white, color: C.orange, border: `1.5px solid ${C.orange}`, borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: FONT }}
                >
                  {t('cartDrawer.changeDeliveryCta')}
                </button>
              </div>
            )}
          </div>
        )}

        {items.length > 0 && !isCheckingOut && (
          <>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
              {items.map((item) => (
                <div key={item.cartId} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, padding: 14, marginBottom: 10 }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    {item.images?.[0] && (
                      <img
                        src={toWebP(item.images[0], 128)}
                        alt={displayProductName(item)}
                        style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: `1px solid ${C.border}`, flexShrink: 0 }}
                        loading="lazy"
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.black, marginBottom: 3 }}>{displayProductName(item)}</div>
                      {item.cartStatus === 'unavailable' && (
                        <p style={{ fontSize: 12, color: C.red, margin: '0 0 6px', fontWeight: 600 }}>
                          {t('cartDrawer.itemUnavailable')}
                        </p>
                      )}
                      {item.priceChanged && item.cartStatus !== 'unavailable' && (
                        <p style={{ fontSize: 12, color: C.orange, margin: '0 0 6px', fontWeight: 600 }}>
                          {t('cartDrawer.priceUpdated')}
                        </p>
                      )}
                      <div style={{ fontSize: 12, color: C.gray, marginBottom: 6 }}>
                        {[
                          item.modelName,
                          hasMixedColors(item) && item.units
                            ? colorSummary(item.units, (c) => localizedColorName(c, lang))
                            : localizedColorName(item.colorName, lang),
                        ].filter(Boolean).join(' · ')}
                      </div>
                      {item.customText && (() => {
                        const f = FONT_STYLES.find(fs => fs.id === item.printFontId);
                        return (
                          <div style={{ fontSize: 11, color: C.blue, background: '#EFF6FF', borderRadius: 6, padding: '4px 8px', display: 'inline-block', marginBottom: 6, whiteSpace: 'pre-line', maxHeight: 120, overflowY: 'auto', maxWidth: '100%' }}>
                            <span style={{ fontFamily: f?.family, fontStyle: f?.italic ? 'italic' : 'normal', fontSize: 13 }}>
                              {item.customText}
                            </span>
                            {f && <span style={{ opacity: 0.7 }}> · {f.name}</span>}
                          </div>
                        );
                      })()}
                      {item.printNote && (
                        <div style={{ fontSize: 11, color: C.gray, marginBottom: 6 }}>
                          ★ {item.printNote}
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' as const, gap: 8 }}>
                        {(() => {
                          const product = products?.find((p) => p.id === item.productId);
                          const maxQty = getMaxQuantityForItem(item, product);
                          const atMin = item.quantity <= 1;
                          const atMax = item.quantity >= maxQty;
                          return (
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity?.(item.cartId, item.quantity - 1)}
                                disabled={atMin}
                                aria-label={t('cartDrawer.decreaseQty')}
                                style={{
                                  width: 28, height: 28, borderRadius: '6px 0 0 6px',
                                  border: `1px solid ${C.border}`, background: C.bg,
                                  cursor: atMin ? 'default' : 'pointer', opacity: atMin ? 0.4 : 1,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}
                              >
                                <Minus size={11} />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                value={item.quantity}
                                min={1}
                                max={maxQty}
                                aria-label={`${displayProductName(item)} ${t('cartDrawer.itemQtyLabel')}`}
                                onChange={(event) => {
                                  const raw = parseInt(event.target.value, 10);
                                  if (Number.isNaN(raw)) return;
                                  onUpdateQuantity?.(item.cartId, Math.min(maxQty, Math.max(1, raw)));
                                }}
                                onBlur={(event) => {
                                  if (!event.target.value) onUpdateQuantity?.(item.cartId, 1);
                                }}
                                style={{
                                  width: 38, height: 28, border: `1px solid ${C.border}`,
                                  borderLeft: 'none', borderRight: 'none',
                                  textAlign: 'center', fontSize: 13, fontWeight: 700,
                                  background: C.white, color: C.black, fontFamily: FONT, outline: 'none',
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity?.(item.cartId, item.quantity + 1)}
                                disabled={atMax}
                                aria-label={t('cartDrawer.increaseQty')}
                                style={{
                                  width: 28, height: 28, borderRadius: '0 6px 6px 0',
                                  border: `1px solid ${C.border}`, background: C.bg,
                                  cursor: atMax ? 'default' : 'pointer', opacity: atMax ? 0.4 : 1,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}
                              >
                                <Plus size={11} />
                              </button>
                              {maxQty <= 10 && (
                                <span style={{ fontSize: 11, color: C.grayLt, marginLeft: 8 }}>{t('cartDrawer.maxQty')} {maxQty}</span>
                              )}
                            </div>
                          );
                        })()}
                        <span style={{ fontSize: 15, fontWeight: 800, color: C.black }}>{money(getItemSubtotal(item))}</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
                    <button
                      onClick={() => onEdit(item)}
                      style={{ flex: 1, padding: 9, borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.gray, fontSize: 12, cursor: 'pointer', fontFamily: FONT, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    >
                      <Edit3 size={13} /> {t('cartDrawer.edit')}
                    </button>
                    <button
                      onClick={() => onRemove(item.cartId)}
                      style={{ flex: 1, padding: 9, borderRadius: 8, background: '#FFF5F5', border: '1px solid #FFC9C9', color: C.red, fontSize: 12, cursor: 'pointer', fontFamily: FONT, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    >
                      <Trash2 size={13} /> {t('cartDrawer.remove')}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '14px 20px 28px', background: C.white, borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ fontSize: 14, color: C.gray }}>{items.length} {t('cartDrawer.itemsCount')}</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: C.black }}>{money(baseTotal)}</span>
              </div>
              {hasUnavailableItems && <p style={{ fontSize: 12, color: C.red, margin: '0 0 10px', textAlign: 'center' }}>{t('cartDrawer.itemUnavailable')}</p>}
              <button
                disabled={hasUnavailableItems}
                onClick={() => {
                  setIsCheckingOut(true);
                  // GA4 begin_checkout
                  if (typeof (window as any).trackEvent !== 'undefined') {
                    (window as any).trackEvent('begin_checkout', {
                      currency: 'AZN',
                      value: grandTotal,
                      items: items.map(item => ({
                        item_id: item.productId,
                        item_name: item.productName,
                        price: item.discountPrice ?? item.price,
                        quantity: item.quantity,
                      })),
                    });
                  }
                  // Meta Pixel InitiateCheckout
                  if (typeof (window as any).fbq !== 'undefined') {
                    (window as any).fbq('track', 'InitiateCheckout', {
                      value: grandTotal,
                      currency: 'AZN',
                      num_items: items.length,
                    });
                  }
                }}
                style={{ width: '100%', padding: 15, borderRadius: 8, border: 'none', background: C.orange, color: C.white, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: FONT, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                {t('cartDrawer.checkoutButton')} <ArrowRight size={18} />
              </button>
            </div>
          </>
        )}

        {items.length > 0 && isCheckingOut && (
          <>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px 20px' }}>
              <Section>
                <Label>{t('cartDrawer.deliveryMethod')}</Label>
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  {([
                    { id: 'kuryer' as const, label: t('cartDrawer.courier'), icon: '🛵', note: t('cartDrawer.courierNote') },
                    { id: 'metro' as const,  label: t('cartDrawer.metro'),   icon: '🚇', note: t('cartDrawer.metroNote') },
                    { id: 'post' as const,   label: t('cartDrawer.post'),    icon: '📮', note: t('cartDrawer.postNote') },
                  ] as const).map((opt) => {
                    const active = delivery === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => { setDelivery(opt.id); if (opt.id === 'post') setIsExpressDelivery(false); if (opt.id === 'metro') { setMetroDate(''); setMetroTime(''); } }}
                        style={{
                          flex: 1, padding: '10px 6px', borderRadius: 10,
                          border: active ? 'none' : `1px solid ${C.border}`,
                          cursor: 'pointer', fontFamily: FONT,
                          background: active ? C.orange : C.white,
                          color: active ? C.white : C.black,
                        }}
                      >
                        <div style={{ fontSize: 18, lineHeight: 1, marginBottom: 5 }}>{opt.icon}</div>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{opt.label}</div>
                        <div style={{ fontSize: 10, marginTop: 2, opacity: active ? 0.85 : 0.45 }}>{opt.note}</div>
                      </button>
                    );
                  })}
                </div>
                {delivery !== 'post' && (
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, marginTop: 10, border: `1px solid ${isExpressDelivery ? C.orange : C.border}`, borderRadius: 10, cursor: 'pointer', background: isExpressDelivery ? '#FFF7ED' : C.white }}>
                    <input type="checkbox" checked={isExpressDelivery} onChange={(event) => { setIsExpressDelivery(event.target.checked); if (delivery === 'metro') { setMetroDate(''); setMetroTime(''); } }} style={{ marginTop: 3, accentColor: C.orange }} />
                    <span style={{ display: 'block', minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: 13, color: C.black }}>⚡ {t('cartDrawer.expressDelivery')}</strong>
                      
                    </span>
                  </label>
                )}
                <div style={{ fontSize: 12, color: '#16A34A', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span>✓</span>
                  <span>{isExpressDelivery ? 'Əlavə 9.90 ₼ ilə 48 saat ərzində təhvil.' : t('cartDrawer.freeDeliveryNote')}</span>
                </div>
              </Section>

              {delivery !== 'metro' && (
                <Section>
                  {delivery === 'kuryer' && (
                    <p style={{ fontSize: 12, color: C.grayLt, margin: '0 0 12px', lineHeight: 1.55 }}>
                      {t('cartDrawer.courierDesc')}
                    </p>
                  )}
                  {delivery === 'post' && (
                    <p style={{ fontSize: 12, color: C.grayLt, margin: '0 0 12px', lineHeight: 1.55 }}>
                      {t('cartDrawer.postDesc')}
                    </p>
                  )}
                  {delivery === 'kuryer' && (
                    <>
                      <Label>{t('cartDrawer.courierArea')}</Label>
                      <Input
                        value={courierLocation}
                        onChange={(event) => setCourierLocation(event.target.value)}
                        placeholder={t('cartDrawer.courierAreaPlaceholder')}
                        autoComplete="address-level2"
                        style={{ marginBottom: 10 }}
                      />
                      <Label>{t('cartDrawer.courierSettlement')}</Label>
                      <Input
                        value={courierSettlement}
                        onChange={(event) => setCourierSettlement(event.target.value)}
                        placeholder={t('cartDrawer.courierSettlementPlaceholder')}
                        autoComplete="address-level3"
                        style={{ marginBottom: 7 }}
                      />
                      <p style={{ fontSize: 11, color: C.grayLt, margin: '0 0 12px', lineHeight: 1.5 }}>
                        {t('cartDrawer.courierAreaHint')}
                      </p>
                    </>
                  )}
                  <Label>{delivery === 'post' ? t('cartDrawer.cityAndAddress') : t('cartDrawer.deliveryAddress')}</Label>
                  <Input
                    value={address}
                    aria-label={t('cartDrawer.deliveryAddress')}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder={delivery === 'post' ? t('cartDrawer.postAddressPlaceholder') : t('cartDrawer.streetAddressPlaceholder')}
                    autoComplete="street-address"
                    style={{ marginBottom: 10 }}
                  />
                  <Label>{t('cartDrawer.deliveryDay')}</Label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.8fr) minmax(0, 1.1fr)', gap: 6 }}>
                    <Select value={kurDay} onChange={setKurDay} options={DAYS_LIST.filter((day) => {
                      const candidate = new Date(Number(kurYear), MONTHS_AZ.indexOf(kurMonth || MONTHS_AZ[new Date().getMonth()]), Number(day));
                      return candidate >= minDeliveryDate;
                    })} placeholder={t('cartDrawer.day')} />
                    <Select value={kurMonth} onChange={setKurMonth} options={MONTHS_AZ} getLabel={monthLabel} placeholder={t('cartDrawer.month')} />
                    <Select value={kurYear} onChange={setKurYear} options={ORDER_YEARS} placeholder={t('cartDrawer.year')} />
                  </div>
                  {kurDay && kurMonth && kurYear && !deliveryDateValid && (
                    <p style={{ fontSize: 12, color: C.red, margin: '8px 0 0' }}>
                      {t('cartDrawer.earliestDate', { date: minDateDisplay })}
                    </p>
                  )}
                  {!kurDay && !kurMonth && (
                    <p style={{ fontSize: 12, color: C.grayLt, margin: '8px 0 0' }}>
                      {t('cartDrawer.earliestDateHint', { date: minDateDisplay })}
                    </p>
                  )}
                </Section>
              )}

              {delivery === 'metro' && (
                <Section>
                  <Label>{t('cartDrawer.metroStation')}</Label>
                  <select
                    value={metro}
                    aria-label={t('cartDrawer.selectMetroStation')}
                    onChange={(event) => {
                      setMetro(event.target.value);
                      setMetroDate('');
                      setMetroTime('');
                    }}
                    style={{ width: '100%', background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, marginBottom: 10, fontFamily: FONT }}
                  >
                    <option value="">{t('cartDrawer.selectMetro')}</option>
                    {stations.map((station) => (
                      <option key={station.name} value={station.name}>{station.name}</option>
                    ))}
                  </select>

                  <Label>{t('cartDrawer.day')}</Label>
                  <select
                    value={metroDate}
                    aria-label={t('cartDrawer.selectDay')}
                    onChange={(event) => {
                      setMetroDate(event.target.value);
                      setMetroTime('');
                    }}
                    style={{ width: '100%', background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, marginBottom: 10, fontFamily: FONT }}
                  >
                    <option value="">{t('cartDrawer.selectDay')}</option>
                    {metroDateOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {lang === 'en'
                          ? `${String(option.date.getDate()).padStart(2, '0')} ${MONTHS_EN[option.date.getMonth()]} ${option.date.getFullYear()}`
                          : option.label}
                      </option>
                    ))}
                  </select>

                  <Label>{t('cartDrawer.hour')}</Label>
                  <select
                    value={metroTime}
                    aria-label={t('cartDrawer.selectHour')}
                    onChange={(event) => setMetroTime(event.target.value)}
                    style={{ width: '100%', background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, fontFamily: FONT }}
                  >
                    <option value="">{t('cartDrawer.selectHour')}</option>
                    {metroTimes.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </Section>
              )}

              <Section>
                <Label>{t('cartDrawer.contactInfo')}</Label>
                <Input value={custName} aria-label={t('cartDrawer.yourName')} onChange={(event) => setCustName(event.target.value)} placeholder={t('cartDrawer.yourName')} autoComplete="name" style={{ marginBottom: 10 }} />
                <Input value={phone} aria-label={t('cartDrawer.phoneNumber')} onChange={(event) => setPhone(event.target.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 13))} placeholder={t('cartDrawer.phonePlaceholder')} type="tel" inputMode="tel" autoComplete="tel" style={{ marginBottom: phone && !phoneValid ? 4 : 10 }} />
                {phone && !phoneValid && (
                  <p style={{ fontSize: 12, color: C.red, margin: '0 0 10px' }}>{t('cartDrawer.phoneInvalid')}</p>
                )}
                <Label>{t('cartDrawer.birthDate')}</Label>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.8fr) minmax(0, 1.1fr)', gap: 6 }}>
                  <Select value={bdDay} onChange={setBdDay} options={DAYS_LIST} placeholder={t('cartDrawer.day')} />
                  <Select value={bdMonth} onChange={setBdMonth} options={MONTHS_AZ} getLabel={monthLabel} placeholder={t('cartDrawer.month')} />
                  <Select value={bdYear} onChange={setBdYear} options={BIRTH_YEARS} placeholder={t('cartDrawer.year')} />
                </div>
              </Section>

              <Section>
                <Label>{t('cartDrawer.orderSummary')}</Label>
                {items.map((item) => (
                  <div key={item.cartId} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                    <span style={{ color: C.gray }}>{displayProductName(item)} ×{item.quantity}</span>
                    <span style={{ color: C.grayLt, textDecoration: hasAnyDiscount ? 'line-through' : 'none' }}>
                      {money(item.price * item.quantity + (item.boxPrice ?? 0))}
                    </span>
                  </div>
                ))}

                <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10, marginTop: 8 }}>
                  {/* İlkin qiymət */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                    <span style={{ color: C.gray }}>{t('cartDrawer.initialPrice')}</span>
                    <span style={{ color: hasAnyDiscount ? C.grayLt : C.black, textDecoration: hasAnyDiscount ? 'line-through' : 'none' }}>
                      {money(originalTotal)}
                    </span>
                  </div>

                  {/* Satış endirimi */}
                  {totalSaleDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, color: C.green }}>
                      <span>{t('cartDrawer.saleDiscount')}</span>
                      <span>−{money(totalSaleDiscount)}</span>
                    </div>
                  )}

                  {/* Toplu endirim */}
                  {totalBulkDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, color: C.green }}>
                      <span>{t('cartDrawer.bulkDiscount')}</span>
                      <span>−{money(totalBulkDiscount)}</span>
                    </div>
                  )}

                  {/* Müştəri endirimi */}
                  {totalCustomerDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, color: C.green }}>
                      <span>− {customerTypeLabelUi || t('cartDrawer.customerDiscountLabel')}</span>
                      <span>−{money(totalCustomerDiscount)}</span>
                    </div>
                  )}

                  {/* Kupon endirimi */}
                  {totalCouponDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, color: C.green }}>
                      <span>{t('cartDrawer.couponLabel')}{couponCodeLabel ? ` (${couponCodeLabel})` : ''}</span>
                      <span>−{money(totalCouponDiscount)}</span>
                    </div>
                  )}

                  {deliveryFee > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                      <span style={{ color: C.gray }}>Təcili çatdırılma</span>
                      <span>{money(deliveryFee)}</span>
                    </div>
                  )}

                  {/* Yekun məbləğ */}
                  <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10, marginTop: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontWeight: 700 }}>{t('cartDrawer.grandTotal')}</span>
                      <strong style={{ fontSize: 16, color: hasAnyDiscount ? C.green : C.black }}>{money(grandTotal)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: C.orange }}>
                      <span>{t('cartDrawer.deposit')}</span>
                      <strong>{money(deposit)}</strong>
                    </div>
                  </div>
                </div>
              </Section>

              </div>

            <div style={{ padding: '14px 20px 28px', background: C.white, borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
              {hasUnavailableItems && <p style={{ fontSize: 12, color: C.red, textAlign: 'center', margin: '0 0 10px' }}>{t('cartDrawer.itemUnavailable')}</p>}
              {!checkoutValid && !hasUnavailableItems && (
                <p style={{ fontSize: 12, color: C.grayLt, textAlign: 'center', margin: '0 0 10px' }}>
                  {t('cartDrawer.fillRequiredFields')}
                </p>
              )}
              <button
                disabled={!checkoutValid || isSubmitting}
                onClick={() => setShowPolicyNotice(true)}
                style={{
                  width: '100%',
                  padding: 15,
                  borderRadius: 8,
                  border: 'none',
                  background: checkoutValid && !isSubmitting ? '#25D366' : C.bg,
                  color: checkoutValid && !isSubmitting ? C.white : C.grayLt,
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: checkoutValid && !isSubmitting ? 'pointer' : 'not-allowed',
                  fontFamily: FONT,
                }}
              >
                {t('cartDrawer.sendViaWhatsApp')}
              </button>
              <p style={{ fontSize: 12, color: C.grayLt, textAlign: 'center' as const, lineHeight: 1.5, margin: '10px 0 0' }}>
                {t('cartDrawer.returnNote')}{' '}
                <a href={lang === 'en' ? '/en/qaydalar' : '/qaydalar'} target="_blank" rel="noopener noreferrer" style={{ color: C.orange, fontWeight: 600, textDecoration: 'underline' }}>
                  {t('cartDrawer.returnLink')}
                </a>
              </p>
            </div>
          </>
        )}
      </div>

      {showPolicyNotice && (
        <div
          role="presentation"
          onClick={(event) => event.stopPropagation()}
          style={{
            position: 'fixed', inset: 0, zIndex: 3000,
            background: 'rgba(0,0,0,0.68)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ravio-order-policy-title"
            style={{
              width: '100%', maxWidth: 520, maxHeight: '85vh',
              overflowY: 'auto', background: C.white, color: C.black,
              borderRadius: 14, padding: 22, boxSizing: 'border-box',
              boxShadow: '0 18px 60px rgba(0,0,0,0.28)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
              <h3 id="ravio-order-policy-title" style={{ margin: 0, fontSize: 18, lineHeight: 1.35 }}>
                Sifarişdən əvvəl vacib məlumat
              </h3>
              <button
                type="button"
                aria-label="Bildirişi bağla"
                onClick={() => setShowPolicyNotice(false)}
                style={{ border: 0, background: 'transparent', color: C.gray, cursor: 'pointer', padding: 2 }}
              >
                <X size={20} />
              </button>
            </div>

            <h4 style={{ fontSize: 14, margin: '18px 0 6px' }}>Çatdırılma</h4>
            <p style={{ fontSize: 13, lineHeight: 1.65, margin: '0 0 8px' }}>
              {delivery === 'kuryer'
                ? 'Bakı və ətraf kənd-qəsəbələr, Masazır, Xırdalan və Sumqayıta avtomobil kuryeri ilə gün ərzində çatdırılır. Kuryer marşrut üzrə işləyir; ünvanda olmadıqda çatdırılma növbəti günə qala bilər.'
                : delivery === 'metro'
                  ? 'Sifariş seçdiyiniz metro stansiyasında piyada kuryer vasitəsilə təhvil verilir.'
                  : 'Sifariş poçt və ya Expargo ilə göndərilir. Poçtla göndəriş adətən poçta təhvil verildikdən sonra 48 saat ərzində çatır; izləmə kodu təqdim edilir və bağlamanı poçt şöbəsindən götürməyiniz xahiş olunur.'}
            </p>
            {isExpressDelivery && delivery !== 'post' ? (
              <p style={{ fontSize: 13, lineHeight: 1.65, margin: '0 0 8px' }}>
                Sifariş verildikdən sonra məhsul 48 saat ərzində təhvil verilir. Rayonlara çatdırılma bu xidmətə aid deyil.
              </p>
            ) : (
              <p style={{ fontSize: 12, lineHeight: 1.5, margin: '0 0 8px', color: C.green, fontWeight: 600 }}>
                Bütün çatdırılmalar ödənişsizdir.
              </p>
            )}

            <h4 style={{ fontSize: 14, margin: '16px 0 6px' }}>Qaytarılma və əvəzlənmə</h4>
            <p style={{ fontSize: 13, lineHeight: 1.65, margin: '0 0 8px' }}>
              Beh ödənişi edildikdən və çap üçün təsdiqiniz alındıqdan sonra məhsul hazırlanır. Çap tamamlandıqdan sonra geri ödəniş və qaytarılma mümkün deyil. Problem Ravio tərəfindən yaranarsa, məhsul əlavə ödənişsiz yenisi ilə əvəz olunur.
            </p>

            <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 16, paddingTop: 16 }}>
              <label
                htmlFor="ravio-policy-accept"
                style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: 13, lineHeight: 1.55, fontWeight: 600 }}
              >
                <input
                  id="ravio-policy-accept"
                  type="checkbox"
                  onChange={(event) => {
                    if (event.target.checked) {
                      setShowPolicyNotice(false);
                      handleWhatsApp();
                    }
                  }}
                  style={{ width: 18, height: 18, flexShrink: 0, marginTop: 1, accentColor: C.orange }}
                />
                Oxudum və çatdırılma, qaytarılma və dəyişdirilmə şərtlərini qəbul edirəm.
              </label>
              <p style={{ fontSize: 11, color: C.grayLt, lineHeight: 1.5, margin: '10px 0 0' }}>
                Təsdiqiniz sifariş mesajına əlavə olunur və Ravio-ya göndərilir.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default CartDrawer;