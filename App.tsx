import React, { useState, useEffect, useRef, Suspense, useCallback, useMemo, startTransition } from 'react';
import { C, F } from './tokens';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { client } from './sanityclient';
import { Analytics } from '@vercel/analytics/react';
import { Product, CartItem, ReelPost, AudienceCategory } from './types';
import { PRODUCTS_QUERY, SETTINGS_QUERY, mapSanityProduct } from './lib/sanityProduct';
import { toCategorySlug } from './lib/categorySlug';
import { recalcCartItemForQuantity } from './lib/cartPricing';
import { reconcileCartItem } from './lib/cartReconciliation.mjs';
import { DEFAULT_METRO, BULK_DISCOUNT_PER_UNIT } from './constants/defaults';
import { useTranslation } from 'react-i18next';
import './i18n/config';
import { useLocalizedNav } from './i18n/useLocalizedNav';
import { ENGLISH_ENABLED } from './lib/features.mjs';

import Navbar from './components/Navbar';
import PWAInstallBanner from './components/PWAInstallBanner';
// ── Ana səhifə lazy deyil — birbaşa import: chunk yükləmə gözləməsi sıfırlanır ──
import HomePage from './components/pages/HomePage';
const AboutUs     = React.lazy(() => import('./components/AboutUs'));
const BlogListPage = React.lazy(() => import('./components/pages/BlogListPage'));
const BlogPostPage = React.lazy(() => import('./components/pages/BlogPostPage'));
const DeliveryInfo = React.lazy(() => import('./components/DeliveryInfo'));
const TermsPage = React.lazy(() => import('./components/TermsPage'));
import Footer from './components/Footer';
import DocumentLang from './components/DocumentLang';
import EnglishPausedRedirect from './components/EnglishPausedRedirect';
const ProductsPage = React.lazy(() => import('./components/pages/ProductsPage'));
const SlugPage    = React.lazy(() => import('./components/pages/SlugPage'));
const AudiencePage = React.lazy(() => import('./components/pages/AudiencePage'));
const NotFound    = React.lazy(() => import('./components/pages/NotFound'));

const CartDrawer = React.lazy(() => import('./components/CartDrawer'));

function AppShell() {
  const { navigate, lang } = useLocalizedNav();
  const location = useLocation();
  const { i18n: i18nInstance, t } = useTranslation();

  // URL-dəki dil prefiksi ilə i18next dilini sinxronlaşdırır.
  // Məs: /en/mehsullar-a keçəndə bütün UI mətnləri avtomatik İngiliscəyə keçir.
  useEffect(() => {
    if (i18nInstance.language !== lang) {
      i18nInstance.changeLanguage(lang);
    }
  }, [lang, i18nInstance]);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('ravio_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  const [settings, setSettings] = useState<any>(null);

  // Tətbiq ekrana çıxdı: robot mətnini (data-seo-shell) "hazır" kimi işarələ — skeleton gizlənir
  useEffect(() => {
    document.getElementById('root')?.removeAttribute('data-seo-shell');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('ravio_cart', JSON.stringify(cart));
    } catch {
      console.warn('Cart localStorage-a yazıla bilmədi');
    }
  }, [cart]);

  useEffect(() => {
    // Settings (hero slaydlar) AYRICA və DƏRHAL tətbiq olunur — startTransition-a
    // bükülmür, çünki bu kiçik state yeniləməsidir (uzun blocking render riski yoxdur).
    // Məqsəd: hero şəkli real datanı ALDIQDAN dərhal sonra göstərsin, gecikməsin.
    // Əvvəllər Promise.all ilə products sorğusuna bağlı idi — böyük kataloq cavabı
    // gecikəndə hero da onunla bağlı gecikirdi. İndi tam müstəqildir (index.html-dəki
    // <link rel="preload" as="fetch"> bu sorğunu artıq erkən isitmiş olur).
    client.fetch(SETTINGS_QUERY)
      .then((s: any) => setSettings(s))
      .catch((err) => console.error('[Sanity] Settings yüklənmə xətası:', err));

    client.fetch(PRODUCTS_QUERY)
      .then((rawProducts: any[]) => {
        // startTransition: bu state yeniləməsini "təcili olmayan" kimi işarələyir —
        // React bütün məhsul siyahısını bir dəfəyə bloklayıcı şəkildə render etmək
        // əvəzinə, işi kiçik hissələrə bölüb render edir. Nəticə eynidir (dizayn
        // dəyişmir), sadəcə main-thread-i bir dəfəlik uzun "long task" ilə bloklamır.
        startTransition(() => {
          setProducts(rawProducts.map(mapSanityProduct));
          setLoading(false);
        });
      })
      .catch((err) => {
        console.error('[Sanity] Products yüklənmə xətası:', err);
        setLoading(false);
      });
  }, []);

  const firstRouteRef = useRef(true);
  useEffect(() => {
    window.scrollTo(0, 0);
    // SPA route dəyişikliyi — GA4 + Meta-ya yeni page_view göndər
    // React Router hər /mehsullar/slug keçidini brauzer yenilənməsi kimi görmür,
    // ona görə biz bunu əl ilə bildirməliyik.
    // İLK açılış istisnadır: GA4 (config → send_page_view) və Meta Pixel (init → PageView)
    // ilk səhifəni özləri sayır; burada da göndərsək ilk səhifə iki dəfə sayılırdı.
    if (firstRouteRef.current) {
      firstRouteRef.current = false;
      return;
    }
    const w = window as any;
    // Skript hələ yüklənməyibsə (flag === false) onun öz ilk PageView-u cari səhifəni sayacaq.
    // Köhnə keşlənmiş skriptdə flag yoxdur (undefined) → əvvəlki davranış saxlanılır.
    if (typeof w.gtag === 'function' && w.__gaInited !== false) {
      w.gtag('event', 'page_view', {
        page_title: document.title,
        page_location: window.location.href,
      });
    }
    if (typeof w.fbq === 'function' && w.__pixelInited !== false) {
      w.fbq('track', 'PageView');
    }
  }, [location.pathname]);

  const metroSchedule = settings?.metroSchedule || DEFAULT_METRO;
  const reelPosts: ReelPost[] = settings?.reelPosts || [];
  const heroSlides: any[] = settings?.heroSlides || [];
  const bulkDiscountPerUnit: number = settings?.bulkDiscountPerUnit ?? BULK_DISCOUNT_PER_UNIT;

  // ── Ana səhifə: Kampaniya banneri + Seçilmiş məhsul kartı ─────────────────
  // Hər ikisi siteSettings-də "isActive" olanda görünür, olmayanda adi başlıq qalır.
  const campaignBanner = settings?.campaignBanner ?? null;
  const featuredProductSlug: string | null =
    settings?.featuredProduct?.isActive && settings.featuredProduct.productSlug
      ? settings.featuredProduct.productSlug
      : null;
  const featuredProductBadge: string = settings?.featuredProduct?.badgeText || '';
  const featuredProduct = useMemo(
    () => (featuredProductSlug ? products.find((p) => p.slug === featuredProductSlug) || null : null),
    [products, featuredProductSlug]
  );

  // ── "Kimə alırsan?" menyusu — Sanity-də audienceCategory sənədləri ────────
  const audienceCategories: AudienceCategory[] = settings?.audienceCategories || [];

  // Kateqoriya adlarının Azərbaycanca → İngiliscə xəritəsi (/en səhifələrində
  // sidebar, filtr düymələri və breadcrumb-larda göstərmək üçün). Tərcüməsi
  // hələ Sanity-də doldurulmayan kateqoriyalar üçün boş sətir filtr olunur —
  // bu, localizedCategoryName-in Azərbaycanca ada geri düşməsini təmin edir.
  const categoryNameMap = useMemo(() => {
    const raw = (settings?.categoryTranslations || []) as { name?: string; nameEn?: string }[];
    return Object.fromEntries(
      raw
        .filter((c) => c.name && c.nameEn && c.nameEn.trim())
        .map((c) => [c.name as string, (c.nameEn as string).trim()])
    );
  }, [settings]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[],
    [products]
  );
  const filteredProducts = useMemo(
    () => (activeCategory ? products.filter((p) => p.category === activeCategory) : products),
    [products, activeCategory]
  );
  const allCoupons = useMemo(() => products.flatMap((p) => p.coupons || []), [products]);

  // Sanity məhsulları yüklənəndə localStorage-dakı səbət köhnə qiymət/stokla qalmamalıdır.
  useEffect(() => {
    if (loading || products.length === 0) return;
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const updated = reconcileCartItem(item, products, bulkDiscountPerUnit);
        if (JSON.stringify(updated) !== JSON.stringify(item)) changed = true;
        return updated;
      });
      return changed ? next : prev;
    });
  }, [loading, products, bulkDiscountPerUnit]);

  const handleAddToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.cartId === item.cartId);
      return idx >= 0 ? prev.map((c, i) => (i === idx ? item : c)) : [...prev, item];
    });
  }, []);

  const handleProductAddToCart = useCallback((item: CartItem) => {
    handleAddToCart(item);
    setCartOpen(true);
  }, [handleAddToCart]);

  const handleRemove = (cartId: string) => setCart((prev) => prev.filter((c) => c.cartId !== cartId));

  // Səbətdə "+/−" və ya inputla sayı birbaşa dəyişmək üçün — məhsul səhifəsinə
  // qayıtmağa ehtiyac qalmır. Qiymət/endirim sahələri ProductPage.tsx-dəki EYNİ
  // düsturla (bax: lib/cartPricing.ts) yenidən hesablanır ki, yekun məbləğ həmişə
  // göstərilən sayla üst-üstə düşsün.
  const handleUpdateQuantity = useCallback((cartId: string, quantity: number) => {
    setCart((prev) => prev.map((item) =>
      item.cartId === cartId
        ? recalcCartItemForQuantity(item, quantity, allCoupons, bulkDiscountPerUnit)
        : item
    ));
  }, [allCoupons, bulkDiscountPerUnit]);

  const handleEdit = (item: CartItem) => {
    const p = products.find((prod) => prod.id === item.productId);
    if (p?.slug) {
      try {
        window.sessionStorage.setItem('ravio_cart_edit_item', JSON.stringify(item));
      } catch {}
      setCartOpen(false);
      navigate(`/mehsullar/${p.slug}`, { state: { editItem: item } });
    }
  };

  const handleClearCart = () => {
    setCart([]);
    localStorage.removeItem('ravio_cart');
  };

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  const openProduct = (p: Product) => {
    if (p.slug) {
      navigate(`/mehsullar/${p.slug}`);
    }
  };

  const goToProducts = (cat?: string | null) => {
    if (cat) {
      navigate(`/mehsullar/${toCategorySlug(cat)}`);
    } else {
      setActiveCategory(null);
      navigate('/mehsullar');
    }
  };

  // Bir dilin bütün səhifə marşrutları. prefix: '' (AZ) və ya '/en' (EN).
  // Sanity-də nameEn/descriptionEn dolduruqca məhsul adları İngiliscə görünür
  // (bax: lib/productLocale.ts — boşdursa Azərbaycanca ada geri düşür).
  const pageRoutes = (prefix: '' | '/en') => (
    <>
      <Route
        path={prefix || '/'}
        element={
          <HomePage
            visible={visible}
            reelPosts={reelPosts}
            heroSlides={heroSlides}
            categories={categories}
            categoryNameMap={categoryNameMap}
            filteredProducts={filteredProducts}
            loading={loading}
            activeCategory={activeCategory}
            setActiveCategory={setActiveCategory}
            goToProducts={goToProducts}
            openProduct={openProduct}
            campaignBanner={campaignBanner}
            featuredProduct={featuredProduct}
            featuredProductBadge={featuredProductBadge}
          />
        }
      />
      <Route
        path={`${prefix}/mehsullar`}
        element={
          <ProductsPage
            categories={categories}
            categoryNameMap={categoryNameMap}
            products={products}
            loading={loading}
            openProduct={openProduct}
          />
        }
      />
      <Route
        path={`${prefix}/mehsullar/:slug`}
        element={
          <SlugPage
            products={products}
            loading={loading}
            categories={categories}
            categoryNameMap={categoryNameMap}
            setActiveCategory={setActiveCategory}
            openProduct={openProduct}
            onAddToCart={handleProductAddToCart}
            bulkDiscountPerUnit={bulkDiscountPerUnit}
          />
        }
      />
      <Route
        path={`${prefix}/kime/:slug`}
        element={
          <AudiencePage
            audienceCategories={audienceCategories}
            products={products}
            loading={loading}
            openProduct={openProduct}
          />
        }
      />
      <Route path={`${prefix}/haqqimizda`} element={<AboutUs />} />
      {/* köhnə /elaqe linki — ayrıca əlaqə səhifəsi yoxdur, ana səhifəyə yönləndirilir */}
      <Route path={`${prefix}/elaqe`} element={<Navigate to={prefix || '/'} replace />} />
      <Route path={`${prefix}/blog`} element={<BlogListPage />} />
      <Route path={`${prefix}/blog/:slug`} element={<BlogPostPage />} />
      <Route path={`${prefix}/catdirilma`} element={<DeliveryInfo />} />
      <Route path={`${prefix}/qaydalar`} element={<TermsPage />} />
    </>
  );

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: F.sans, color: C.black }}>
      <DocumentLang />
      <a
        href="#main-content"
        style={{
          position: 'absolute',
          top: -999,
          left: 0,
          zIndex: 9999,
          background: C.black,
          color: C.white,
          padding: '10px 20px',
          fontWeight: 700,
          fontSize: 14,
          borderRadius: '0 0 8px 0',
          textDecoration: 'none',
          fontFamily: F.sans,
        }}
        onFocus={(e) => {
          e.currentTarget.style.top = '0';
        }}
        onBlur={(e) => {
          e.currentTarget.style.top = '-999px';
        }}
      >
        {t('common.skipToContent')}
      </a>

      <Navbar
        cartCount={cartCount}
        onCartClick={() => setCartOpen(true)}
        products={products}
        audienceCategories={audienceCategories}
      />

      <main id="main-content">
      <Suspense fallback={<div style={{minHeight:'60vh'}} />}>
        <Routes>
          {/* Azərbaycanca (default, prefikssiz) və İngiliscə (/en prefiksli) EYNİ komponentlərdir —
              yalnız URL prefiksi fərqlənir. Əvvəl hər marşrut iki dəfə yazılırdı. */}
          {pageRoutes('')}
          {/* İngilis versiya (lib/features.mjs → ENGLISH_ENABLED) dayandırılıbsa /en/... marşrutları qurulmur;
              əvəzinə Azərbaycanca ekvivalentə yönləndirilir (əsas daimi yönləndirmə vercel.json-dadır). */}
          {ENGLISH_ENABLED
            ? pageRoutes('/en')
            : <Route path="/en/*" element={<EnglishPausedRedirect />} />}
          <Route path="*" element={<NotFound onHome={() => navigate('/')} />} />
        </Routes>
        </Suspense>
      </main>

      <Footer />

      <Suspense fallback={null}>
        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          products={products}
          onRemove={handleRemove}
          onEdit={handleEdit}
          onUpdateQuantity={handleUpdateQuantity}
          onClearCart={handleClearCart}
          onGoToProducts={() => {
            setCartOpen(false);
            navigate('/mehsullar');
          }}
          metroSchedule={metroSchedule}
          coupons={allCoupons}
        />
      </Suspense>

      <PWAInstallBanner />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
      <Analytics />
    </BrowserRouter>
  );
}