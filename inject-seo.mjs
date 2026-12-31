/**
 * inject-seo.mjs
 *
 * vite build-dan SONRA işləyir.
 * Sanity-dən hər məhsulun məlumatını çəkir,
 * dist/index.html-i template kimi istifadə edərək
 * dist/mehsullar/[slug]/index.html yaradır.
 *
 * Google botu bu statik HTML-i görür → məhsul indekslənir.
 * Puppeteer yoxdur, Vercel-də 100% işləyir.
 */

import { createClient } from '@sanity/client';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { CATEGORY_PAGES } from './seo-categories.mjs';
import { toCategorySlug } from './lib/slug.mjs';
import { ENGLISH_ENABLED } from './lib/features.mjs';
import { homeShellAz, visibleTextLength } from './lib/shellContent.mjs';
import { faqPageSchema } from './lib/faqSchema.mjs';
import { withPrice, clipMetaText } from './lib/priceMeta.mjs';
import { pageHtmlToMarkdown, mdPathForDir } from './lib/shellMarkdown.mjs';
import { buildProductSchema } from './lib/productSchema.mjs';
import { jsonLdTag, serializeJsonLd } from './lib/jsonLd.mjs';

function blogDateLabel(value, lang) {
  return value
    ? new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : 'az-AZ', { year: 'numeric', month: 'long', day: 'numeric' })
    : '';
}

function blogListFlowShellHtml(posts, lang) {
  const cards = posts.map((post) => {
    const title = lang === 'en' && post.titleEn ? post.titleEn : post.title;
    const excerpt = lang === 'en' && post.excerptEn ? post.excerptEn : post.excerpt;
    const date = blogDateLabel(post.publishedAt, lang);
    const href = pathFor(`/blog/${post.slug}`, lang);
    return `<article style="border:1px solid #EDEBE7;border-radius:16px;overflow:hidden;background:#fff;display:flex;flex-direction:column">
      <div aria-hidden="true" style="aspect-ratio:16/10;background:#F5F2EC"></div>
      <div style="padding:18px;display:flex;flex-direction:column;flex:1">
        ${date ? `<span style="font-size:11px;font-weight:600;color:#777;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px">${esc(date)}</span>` : ''}
        <h2 style="font-size:16px;font-weight:700;margin:0 0 8px;line-height:1.35"><a href="${esc(href)}" style="color:inherit;text-decoration:none">${esc(title)}</a></h2>
        <p style="font-size:13px;color:#555;line-height:1.5;margin:0 0 14px;flex:1">${esc(excerpt)}</p>
        <span style="font-size:13px;font-weight:700;color:#E75F00">${lang === 'en' ? 'Read →' : 'Oxu →'}</span>
      </div>
    </article>`;
  }).join('');
  return `<main style="padding:32px 24px 56px;max-width:1120px;margin:0 auto;font-family:Inter,Arial,sans-serif">
    <h1 style="font-size:30px;font-weight:800;margin:0 0 12px;letter-spacing:-.3px">Ravio Blog — Hədiyyə ideyaları və fərdiləşdirmə</h1>
    <p style="font-size:15px;line-height:1.8;color:#555;max-width:850px;margin:0 0 10px">Ravio blogunda ad günü, sevgili, ailə üzvləri və dostlar üçün hədiyyə seçimi barədə praktik məsləhətlər tapa bilərsiniz. Yazılarda fərdi hədiyyə ideyaları, lazer yazısı üçün qısa mətn nümunələri və məhsul seçərkən diqqət edilməli məqamlar izah olunur.</p>
    <p style="font-size:15px;line-height:1.8;color:#555;max-width:850px;margin:0">Məqsədimiz hədiyyəni yalnız məhsul kimi deyil, alıcıya uyğun şəxsi seçim kimi düşünməyə kömək etməkdir. Konkret məhsulun materialı, variantları və fərdiləşdirmə imkanları üçün həmin məhsulun səhifəsinə keçin.</p>
    <nav aria-label="Blogdan alışa keçid" style="display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 0">
      <a href="${esc(pathFor('/mehsullar', lang))}" style="padding:9px 13px;border:1px solid #EDEBE7;border-radius:9px;color:#D66A24;font-size:14px;font-weight:700;text-decoration:none">${lang === 'en' ? 'All gifts' : 'Bütün hədiyyələr'}</a>
      <a href="${esc(pathFor('/catdirilma', lang))}" style="padding:9px 13px;border:1px solid #EDEBE7;border-radius:9px;color:#D66A24;font-size:14px;font-weight:700;text-decoration:none">${lang === 'en' ? 'Delivery' : 'Çatdırılma'}</a>
    </nav>
    <div style="padding-top:24px;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:24px">${cards}</div>
  </main>`;
}

function portableTextFlowHtml(blocks = []) {
  let html = '';
  let inList = false;
  const closeList = () => {
    if (inList) html += '</ul>';
    inList = false;
  };
  for (const block of blocks || []) {
    // Body HTML-i React PortableText-dəki şəkilləri yüklənənə qədər yerində saxlayır.
    // Əks halda statik qabıq qısa qalır və footer sonradan aşağı sürüşür (CLS).
    if (block?._type === 'image') {
      closeList();
      html += '<div aria-hidden="true" style="width:100%;aspect-ratio:3/2;margin:24px 0"></div>';
      continue;
    }
    if (block?._type !== 'block') continue;
    const text = (block.children || []).map((child) => child.text || '').join('');
    if (!text.trim()) continue;
    if (block.listItem) {
      if (!inList) {
        html += '<ul style="margin:0 0 18px;padding-left:22px;color:#333;font-size:16px;line-height:1.8">';
        inList = true;
      }
      html += `<li>${esc(text)}</li>`;
      continue;
    }
    closeList();
    if (block.style === 'h2') html += `<h2 style="font-size:22px;font-weight:800;margin:32px 0 12px">${esc(text)}</h2>`;
    else if (block.style === 'h3') html += `<h3 style="font-size:18px;font-weight:700;margin:26px 0 10px">${esc(text)}</h3>`;
    else html += `<p style="font-size:16px;line-height:1.8;color:#333;margin:0 0 18px">${esc(text)}</p>`;
  }
  closeList();
  return html;
}

const BLOG_RELATED_LINKS = {
  'ad-gunune-ne-hediyye-almaq-olar': [
    { href: '/mehsullar/saatlar', label: 'Saatlar' },
    { href: '/mehsullar/qolbaqlar', label: 'Qolbaqlar' },
    { href: '/mehsullar/dest-hediyyeler', label: 'Hədiyyə dəstləri' },
    { href: '/mehsullar', label: 'Bütün hədiyyələr' },
    { href: '/catdirilma', label: 'Çatdırılma' },
  ],
  'qolbaga-ne-yazdirmaq-olar': [
    { href: '/mehsullar/qolbaqlar', label: 'Qolbaqlar' },
    { href: '/mehsullar/boyunbagilar', label: 'Boyunbağılar' },
    { href: '/mehsullar/tesbehler', label: 'Təsbehlər' },
    { href: '/mehsullar', label: 'Bütün hədiyyələr' },
    { href: '/catdirilma', label: 'Çatdırılma' },
  ],
  'sevgiliye-ne-hediyye-almaq-olar': [
    { href: '/mehsullar/qolbaqlar', label: 'Cüt qolbaqlar' },
    { href: '/mehsullar/boyunbagilar', label: 'Boyunbağılar' },
    { href: '/mehsullar/dest-hediyyeler', label: 'Hədiyyə dəstləri' },
    { href: '/mehsullar', label: 'Bütün hədiyyələr' },
    { href: '/catdirilma', label: 'Çatdırılma' },
  ],
  'telebeler-ucun-hediyye-metro-catdirilma': [
    { href: '/mehsullar/breloklar', label: 'Breloklar' },
    { href: '/mehsullar/qolbaqlar', label: 'Qolbaqlar' },
    { href: '/mehsullar/diger-hediyyeler', label: 'Digər hədiyyələr' },
    { href: '/mehsullar', label: 'Bütün hədiyyələr' },
    { href: '/catdirilma', label: 'Çatdırılma' },
  ],
};

function blogPostFlowShellHtml(post) {
  const date = blogDateLabel(post.publishedAt, 'az');
  const relatedLinks = BLOG_RELATED_LINKS[post.slug] || [];
  const relatedHtml = relatedLinks.length
    ? `<nav aria-label="Əlaqəli hədiyyə kateqoriyaları" style="border-top:1px solid #EDEBE7;margin-top:36px;padding-top:24px">
        <h2 style="font-size:20px;font-weight:800;margin:0 0 14px">Uyğun hədiyyələrə baxın</h2>
        <ul style="display:flex;flex-wrap:wrap;gap:10px;list-style:none;margin:0;padding:0">
          ${relatedLinks.map((item) => `<li><a href="${esc(item.href)}" style="display:inline-block;padding:9px 13px;border:1px solid #EDEBE7;border-radius:9px;color:#D66A24;font-size:14px;font-weight:700;text-decoration:none">${esc(item.label)}</a></li>`).join('')}
        </ul>
      </nav>`
    : '';
  return `<main style="max-width:760px;margin:0 auto;padding:32px 24px 64px;font-family:Inter,Arial,sans-serif">
    <article>
      <a href="/blog" style="font-size:13px;font-weight:600;color:#777;text-decoration:none;display:inline-block;margin-bottom:20px">← Bloga qayıt</a>
      ${date ? `<span style="display:block;font-size:12px;font-weight:600;color:#888;letter-spacing:.5px;text-transform:uppercase;margin-bottom:10px">${esc(date)}</span>` : ''}
      <h1 style="font-size:clamp(24px,4vw,36px);font-weight:800;margin:0 0 24px;line-height:1.25">${esc(post.title)}</h1>
      ${post.coverImageUrl ? '<div aria-hidden="true" style="width:100%;aspect-ratio:3/2;background:#F5F2EC;border-radius:14px;margin-bottom:28px"></div>' : ''}
      <div>${portableTextFlowHtml(post.body)}</div>
      ${relatedHtml}
    </article>
  </main>`;
}

function reserveHiddenShellFlow(html) {
  const style = `<style>
    #root[data-seo-shell] > main {
      position:relative!important;width:auto!important;height:auto!important;margin:0 auto!important;
      overflow:visible!important;clip:auto!important;white-space:normal!important;border:0!important;
      visibility:hidden!important;
    }
  </style>`;
  return html.replace('</head>', `${style}\n</head>`);
}

// Inline JSON is escaped so Sanity text cannot close the script element.
function inlineWindowData(name, value) {
  const json = serializeJsonLd(value);
  return `<script type="application/json" id="${name}">${json}</script>`;
}

// ── Sanity client ─────────────────────────────────────────────
const client = createClient({
  projectId: 'w7scii42',
  dataset: 'production',
  // Build-time SEO must read the latest published CMS content, not a stale CDN cache.
  useCdn: false,
  apiVersion: '2026-02-09',
});

// ── Köməkçi funksiyalar ───────────────────────────────────────

/** HTML xüsusi simvollarını escape et */
function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Məhsul adının sonunda Ravio iki dəfə yazılmasın */
function cleanBrandSuffix(value) {
  return String(value || '')
    .replace(/\s*\|\s*Ravio\s*$/i, '')
    .trim();
}

/** Title üçün brend adı yalnız bir dəfə əlavə olunur */
function brandTitle(value) {
  return `${cleanBrandSuffix(value)} | Ravio`;
}

/** Description sözün ortasında kəsilməsin */
function shortDescription(value) {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= 155) return text;

  const cut = text.slice(0, 155);
  const lastSpace = cut.lastIndexOf(' ');
  const safeCut = lastSpace > 100 ? cut.slice(0, lastSpace) : cut;

  return `${safeCut}…`;
}

/**
 * Sanity-də "🔍 Qısa təsvir" (seoDescription) doldurulubsa və ən azı 20 simvoldursa onu qaytarır
 * (160 simvoldan uzundursa kəsir). lib/productMeta.ts → getProductMetaDescription ilə eyni qayda.
 */
function customMetaDescription(value) {
  const text = String(value || '').replace(/^Qiymət:\s*/i, '').trim();
  if (text.length < 20) return null;
  return clipMetaText(text, 160);
}

/** Sanity asset URL-inə ölçü parametrləri əlavə et */
function ogImage(url) {
  if (!url) return 'https://ravio.az/og-ravio.png';
  return `${url}?w=1200&h=630&fit=crop`;
}

/**
 * Sanity şəkil URL-ini WebP + ölçü ilə optimallaşdırır.
 * lib/image.ts-dəki toWebP funksiyasının Node.js versiyası.
 */
function sanityWebP(url, width, quality = 80) {
  if (!url) return '';
  try {
    const u = new URL(url);
    u.searchParams.set('w', String(width));
    u.searchParams.set('q', String(quality));
    u.searchParams.set('fit', 'max');
    u.searchParams.set('auto', 'format');
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * LCP şəklini preload et — brauzer preload scanner HTML-dən tapır,
 * JS-i gözləmədən şəkli dərhal yükləyir.
 * imagesrcset + imagesizes sayəsində brauzer ən uyğun ölçünü seçir.
 *
 * fetchPriority parametri: eyni səhifədə 2 preload olanda (hero + ilk grid kartı)
 * hər ikisinə "high" versək, brauzer bant genişliyini bölür və HEÇ BİRİ tez
 * bitmir. Ona görə yalnız real LCP namizədinə "high" veririk, digərinə "auto".
 */
function lcpPreloadTag(url, sizes, widths = [240, 480, 720], fetchPriority = 'high') {
  if (!url) return '';
  const srcset = widths.map((w) => `${sanityWebP(url, w)} ${w}w`).join(', ');
  // href yalnız imagesrcset-i dəstəkləməyən köhnə brauzerlər üçün ehtiyatdır.
  // DİQQƏT: default widths ProductPage.tsx-dəki əsl <img srcSet> ilə eynidir ([240, 480, 720]).
  const href = sanityWebP(url, widths[Math.min(1, widths.length - 1)]);
  return (
    `<link rel="preload" as="image" href="${esc(href)}" ` +
    `imagesrcset="${esc(srcset)}" imagesizes="${esc(sizes)}" fetchpriority="${esc(fetchPriority)}">`
  );
}

/**
 * Google üçün ilkin HTML məzmunu root-a əlavə edir.
 * React yükləndikdən sonra bu məzmun createRoot tərəfindən əvəz olunur.
 */
function injectStaticRoot(html, content) {
  return html.replace(
    '<div id="root"></div>',
    `<div id="root" data-seo-shell>${content}</div>`,
  );
}

/** Bot üçün ilkin HTML-də istifadə olunan sabit mətnlər (AZ + EN) */
const SHELL_TEXT = {
  az: {
    home: 'Ana səhifə',
    products: 'Məhsullar',
    viewAll: 'Bütün məhsullara bax',
    price: 'Qiymət',
    orderCta: 'Məhsula bax və sifariş et',
    madeToOrder: 'Ravio-da fərdi sifarişlə hazırlanır. Bütün Azərbaycana çatdırılma ödənişsizdir.',
    altSuffix: 'fərdi hədiyyə, Bakı',
  },
  en: {
    home: 'Home',
    products: 'Products',
    viewAll: 'View all products',
    price: 'Price',
    orderCta: 'View product and order',
    madeToOrder: 'Made to order at Ravio. Free delivery across Azerbaijan.',
    altSuffix: 'personalized gift, Baku',
  },
};

/** Ana səhifənin Google bot üçün ilkin məzmunu */
function homeSeoContent(lang = 'az', data = {}) {
  if (lang === 'en') {
    return `
    <main style="max-width:1280px;margin:0 auto;padding:32px 16px;font-family:Inter,Arial,sans-serif">
      <h1>Personalized Laser-Engraved Gifts in Baku — Ravio</h1>
      <p>
        At Ravio you can order laser-engraved bracelets, personalized prayer beads,
        dominoes and gift boxes. Personalization is available on selected models; check each product page for options.
        Free delivery across Azerbaijan. Preparation time is confirmed when ordering.
      </p>
      <nav aria-label="Product categories">
        <a href="/en/mehsullar">All products</a> ·
        <a href="/en/mehsullar/boyunbagilar">Laser-engraved necklaces</a> ·
        <a href="/en/mehsullar/qolbaqlar">Laser-engraved bracelets</a> ·
        <a href="/en/mehsullar/tesbehler">Personalized prayer beads</a>
      </nav>
    </main>
  `;
  }
  // AZ: zənginləşdirilmiş məzmun lib/shellContent.mjs-dədir (≥500 simvol, kateqoriyalar, sifariş qaydası, çatdırılma, məhsul siyahısı)
  return homeShellAz(data);
}

/** Məhsul səhifəsinin Google bot üçün ilkin məzmunu */
function productSeoContent({ name, h1 = name, desc, image, price, slug, category, categoryDescription, material, giftOccasion = [], audienceNames = [], variantDetails = [], lang = 'az' }) {
  const T = SHELL_TEXT[lang];
  const imageHtml = image
    ? `
      <img
        src="${esc(sanityWebP(image, 900))}"
        alt="${esc(name)} — ${T.altSuffix}"
        style="max-width:420px;width:100%;height:auto"
      />
    `
    : '';

  const priceHtml = price
    ? `<p><strong>${T.price}: ${esc(price)} AZN</strong></p>`
    : '';

  return `
    <main style="max-width:1280px;margin:0 auto;padding:32px 16px;font-family:Inter,Arial,sans-serif">
      <nav aria-label="Breadcrumb">
        <a href="${pathFor('/', lang)}">${T.home}</a> /
        <a href="${pathFor('/mehsullar', lang)}">${T.products}</a> /
        ${category ? `<a href="${pathFor(`/mehsullar/${toCategorySlug(category)}`, lang)}">${esc(category)}</a> /` : ''}
        <span>${esc(name)}</span>
      </nav>

      <article>
        <h1>${esc(h1)}</h1>
        ${imageHtml}
        <p>${esc(desc)}</p>
        ${categoryDescription ? `<p><strong>${esc(category || 'Kateqoriya')}:</strong> ${esc(categoryDescription)}</p>` : ''}
        ${material ? `<p><strong>Material:</strong> ${esc(material)}.</p>` : ''}
        ${giftOccasion.length ? `<p><strong>Uyğun hədiyyə günləri:</strong> ${giftOccasion.map(esc).join(', ')}.</p>` : ''}
        ${audienceNames.length ? `<p><strong>Uyğun seçim bölmələri:</strong> ${audienceNames.map(esc).join(', ')}.</p>` : ''}
        ${variantDetails.length ? `<p><strong>Məhsul variantları:</strong> ${variantDetails.map((v) => [v.modelName, v.colorName].filter(Boolean).map(esc).join(' — ')).filter(Boolean).join(', ')}.</p>` : ''}
        ${priceHtml}
        <p>${T.madeToOrder}</p>
        <a href="${pathFor(`/mehsullar/${slug}`, lang)}">${T.orderCta}</a>
      </article>
    </main>
  `;
}

/** Siyahı səhifələri üçün məhsul elementi: dilə uyğun ad, link və qiymət */
function toListItem(p, lang) {
  const name = lang === 'en' ? (p.nameEn && p.nameEn.trim()) || p.name : p.name;
  return {
    name,
    url: urlFor(`/mehsullar/${p.slug}`, lang),
    path: pathFor(`/mehsullar/${p.slug}`, lang),
    price: p.price,
  };
}

/** Məhsul siyahısı (robotlar üçün): hər məhsul ad + real link + qiymət */
function productListHtml(items, lang) {
  if (!items || !items.length) return '';
  const T = SHELL_TEXT[lang];
  const rows = items
    .map((it) => {
      const price = it.price ? ` — ${T.price}: ${esc(it.price)} AZN` : '';
      return `<li><a href="${it.path}">${esc(it.name)}</a>${price}</li>`;
    })
    .join('');
  return `<ul>${rows}</ul>`;
}

/** ItemList JSON-LD: siyahı səhifəsindəki məhsulların sıralı siyahısı */
function itemListSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: it.url,
      name: it.name,
    })),
  };
}

/** Kateqoriya və məhsullar səhifəsi üçün ilkin məzmun (items verilərsə məhsul siyahısı ilə) */
function simpleSeoContent({ h1, desc, lang = 'az', items = [], paragraphs = [], extraHtml = '' }) {
  // paragraphs verilibsə (redaktə olunan səhifə mətni) onlar göstərilir, yoxsa əvvəlki kimi tək desc abzası.
  const body = paragraphs.length
    ? paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n      ')
    : `<p>${esc(desc)}</p>`;
  return `
    <main style="max-width:1280px;margin:0 auto;padding:32px 16px;font-family:Inter,Arial,sans-serif">
      <h1>${esc(h1)}</h1>
      ${body}
      ${extraHtml}
      ${productListHtml(items, lang)}
      <a href="${pathFor('/mehsullar', lang)}">${SHELL_TEXT[lang].viewAll}</a>
    </main>
  `;
}

/** HTML template-dəki meta tagları məhsula uyğun dəyişdir */
function injectMeta(template, { title, desc, url, image, type = 'website' }) {
  let html = injectMetaPixelId(template);

  html = html.replace(/<title>[^<]*<\/title>/,
    `<title>${esc(title)}</title>`);

  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/,
    `$1${url}$2`);

  html = html.replace(/(<meta name="description" content=")[^"]*(")/,
    `$1${esc(desc)}$2`);

  html = html.replace(/(<meta property="og:title" content=")[^"]*(")/,
    `$1${esc(title)}$2`);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(")/,
    `$1${esc(desc)}$2`);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(")/,
    `$1${url}$2`);
  html = html.replace(/(<meta property="og:image" content=")[^"]*(")/,
    `$1${image}$2`);
  html = html.replace(/(<meta property="og:type" content=")[^"]*(")/, `$1${type}$2`);
  const imageExt = String(image || '').match(/\.([a-z0-9]+)(?:[?#]|$)/i)?.[1]?.toLowerCase();
  const imageMime = imageExt === 'jpg' || imageExt === 'jpeg' ? 'image/jpeg'
    : imageExt === 'png' ? 'image/png'
    : imageExt === 'webp' ? 'image/webp' : null;
  if (imageMime) {
    html = html.replace(/(<meta property="og:image:type" content=")[^"]*(")/, `$1${imageMime}$2`);
  } else {
    html = html.replace(/\s*<meta property="og:image:type" content="[^"]*"\s*\/?>/i, '');
  }
  html = html.replace(/<!-- INJECT_SEO:SKELETON_PRODUCT_SLOT -->/g, '');

  html = html.replace(/(<meta name="twitter:title" content=")[^"]*(")/,
    `$1${esc(title)}$2`);
  html = html.replace(/(<meta name="twitter:description" content=")[^"]*(")/,
    `$1${esc(desc)}$2`);
  html = html.replace(/(<meta name="twitter:image" content=")[^"]*(")/,
    `$1${image}$2`);

  return html;
}

/** Məhsul üçün Schema.org JSON-LD əlavə et */
function injectProductSchema(html, product) {
  const schema = buildProductSchema(product);
  return html.replace('</head>', `${jsonLdTag(schema)}\n</head>`);
}

/**
 * Kritik CSS-i inline edir — render-blocking <link rel="stylesheet"> sorğusunu
 * aradan qaldırır. Yalnız fayl KİÇİK olduqda (< 15 KB) mənalıdır: bir HTTP
 * gediş-gəlişinin (round-trip) dəyəri, faylı HTML-in içinə yazmaqdan böyükdür.
 * Bizim CSS ~2.7 KB-dır — inline etmək PageSpeed-in bildirdiyi
 * "Render-blocking requests" xəbərdarlığını (~490ms itki) aradan qaldırır.
 */
function inlineMainCss(html, distDir = 'dist') {
  const linkRe = /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/;
  const match = html.match(linkRe);
  if (!match) {
    console.warn('  ⚠️  Inline ediləcək CSS <link> tapılmadı — vite chunk adı dəyişibmi?');
    return html;
  }
  const cssPath = join(distDir, match[1]);
  let cssContent;
  try {
    cssContent = readFileSync(cssPath, 'utf-8');
  } catch (err) {
    console.warn(`  ⚠️  CSS faylı oxuna bilmədi (${cssPath}): ${err.message}`);
    return html;
  }
  if (cssContent.length > 15000) {
    console.warn(`  ⚠️  CSS faylı çox böyükdür (${cssContent.length} bayt) — inline edilmədi, limit aşıldı`);
    return html;
  }
  const inlineTag = `<style>${cssContent}</style>`;
  const result = html.replace(linkRe, inlineTag);
  console.log(`  ok CSS inline edildi (${(cssContent.length / 1024).toFixed(1)} KB) — render-blocking request aradan qalxdı\n`);
  return result;
}

// ── Çoxdilli (AZ/EN) köməkçilər ───────────────────────────────
const SITE = 'https://ravio.az';

const META_PIXEL_ID = String(process.env.META_PIXEL_ID || '').trim();

function injectMetaPixelId(html) {
  if (/^\d+$/.test(META_PIXEL_ID)) {
    return html.replace(/__META_PIXEL_ID__/g, META_PIXEL_ID);
  }
  return html
    .replace(/<meta name="ravio-meta-pixel-id"[^>]*>\s*/i, '')
    .replace(/<noscript>\s*<img[^>]*facebook\.com\/tr\?id=__META_PIXEL_ID__[^>]*>\s*<\/noscript>/i, '');
}
// İngilis versiya dayandırılıbsa (lib/features.mjs) yalnız AZ HTML-ləri yaradılır — dist/en/ yaranmır.
const LANGS = ENGLISH_ENABLED ? ['az', 'en'] : ['az'];
const LOCALES = {
  az: JSON.parse(readFileSync('i18n/locales/az.json', 'utf-8')),
  en: JSON.parse(readFileSync('i18n/locales/en.json', 'utf-8')),
};

/** i18n/locales/*.json-dan mətn oxuyur ("home.meta.title" kimi). Açar tapılmasa build DAYANIR. */
function tr(lang, path, vars = {}) {
  const val = path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), LOCALES[lang]);
  if (typeof val !== 'string') throw new Error(`i18n açarı tapılmadı: ${lang}:${path}`);
  return val.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => String(vars[k] ?? ''));
}

/** i18n/useLocalizedNav.ts-dəki withLangPrefix ilə EYNİ qayda: "/" → "/en", "/x" → "/en/x" */
function pathFor(pathAz, lang) {
  if (lang !== 'en') return pathAz;
  return pathAz === '/' ? '/en' : `/en${pathAz}`;
}
function urlFor(pathAz, lang) {
  return `${SITE}${pathFor(pathAz, lang)}`;
}

/** hreflang: hər dil səhifəsi digər dilin qarşılığına və x-default-a (AZ) işarə edir */
function hreflangTags(pathAz) {
  const az = urlFor(pathAz, 'az');
  return [
    `<link rel="alternate" hreflang="az" href="${az}" />`,
    // EN alternativi yalnız İngilis versiya açıq olanda (lib/features.mjs)
    ...(ENGLISH_ENABLED ? [`<link rel="alternate" hreflang="en" href="${urlFor(pathAz, 'en')}" />`] : []),
    `<link rel="alternate" hreflang="x-default" href="${az}" />`,
  ].join('\n  ');
}

/** İngilis səhifələrdə <html lang>, og:locale və WebSite inLanguage dəyişir */
function applyLang(html, lang) {
  if (lang !== 'en') return html;
  return html
    .replace('<html lang="az">', '<html lang="en">')
    .replace(/(<meta property="og:locale" content=")[^"]*(")/, '$1en_US$2')
    .replace('"inLanguage": "az"', '"inLanguage": "en"');
}

/** Bir səhifənin bütün dil-asılı meta-sını (title, description, canonical, og:*, hreflang) təyin edir */
function finalizePage(html, { lang, pathAz, title, desc, image, type = 'website' }) {
  let out = injectMeta(html, {
    title,
    desc,
    url: urlFor(pathAz, lang),
    image: image || `${SITE}/og-ravio.png`,
    type,
  });
  out = applyLang(out, lang);
  return out.replace('</head>', `  ${hreflangTags(pathAz)}\n</head>`);
}

function writePage(file, html) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, 'utf-8');
}

/** lang=az → dist/<parts>/index.html ; lang=en → dist/en/<parts>/index.html */
function distFile(lang, ...parts) {
  return join('dist', ...(lang === 'en' ? ['en'] : []), ...parts, 'index.html');
}

/** Ana səhifənin tam URL-i (AZ: https://ravio.az, EN: https://ravio.az/en) */
const homeUrl = (lang) => (lang === 'en' ? `${SITE}/en` : SITE);

/** CollectionPage + BreadcrumbList (kateqoriya və "Kimə alırsan?" səhifələri üçün ortaq) */
function collectionPageSchema({ name, description, url, crumbs }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })),
    },
  };
}

function productBreadcrumbSchema({ name, category, url, lang }) {
  const crumbs = [
    { name: SHELL_TEXT[lang].home, item: homeUrl(lang) },
    { name: SHELL_TEXT[lang].products, item: urlFor('/mehsullar', lang) },
    ...(category ? [{ name: category, item: urlFor(`/mehsullar/${toCategorySlug(category)}`, lang) }] : []),
    { name, item: url },
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })),
  };
}

// ── Əsas funksiya ─────────────────────────────────────────────
async function run() {
  console.log('\n🚀 inject-seo: başladı...\n');

  // 1. Sanity-dən məhsulları çək (AZ + EN sahələri)
  const products = await client.fetch(`
    *[_type == "product" && defined(slug.current)] | order(_createdAt desc) {
      name,
      nameEn,
      "slug": slug.current,
      description,
      descriptionEn,
      seoTitle,
      seoDescription,
      h1Override,
      material,
      giftOccasion,
      "firstImageUrl": variants[0].images[0].asset->url,
      "price": select(defined(variants[0].discountPrice) && variants[0].discountPrice > 0 && variants[0].discountPrice < variants[0].price => variants[0].discountPrice, variants[0].price),
      "variantPrices": variants[]{ price, discountPrice, inStock },
      "categoryName": category->name,
      "categoryDescription": category->description,
      "audienceNames": audienceCategories[]->name,
      "audienceSlugs": audienceCategories[]->slug.current,
      "variantDetails": variants[]{ modelName, colorName, inStock }
    }
  `);

  console.log(`📦 ${products.length} məhsul tapıldı\n`);
  const missingEn = products.filter((p) => !(p.nameEn && p.nameEn.trim()) || !(p.descriptionEn && p.descriptionEn.trim()));
  if (ENGLISH_ENABLED && missingEn.length) {
    console.warn(`⚠️  ${missingEn.length} məhsulun İngilis tərcüməsi (nameEn/descriptionEn) yoxdur — EN səhifədə Azərbaycanca mətn görünəcək:`);
    missingEn.slice(0, 15).forEach((p) => console.warn(`    - ${p.slug}`));
  }
  if (products.length === 0) {
    throw new Error('Sanity 0 məhsul qaytardı — boş saytın dərc olunmaması üçün build dayandırıldı');
  }

  // 1a. Kateqoriyalar: ad + İngilis adı + məhsul sayı. Məhsulu olmayan kateqoriya
  // nə prerender olunur, nə sitemap-ə düşür (boş/"thin" səhifə Google-a pis siqnaldır).
  const categoryDocs = await client.fetch(`
    *[_type == "category"]{
      name,
      nameEn,
      "count": count(*[_type == "product" && references(^._id)])
    }
  `);
  const activeCategories = categoryDocs
    .filter((c) => c?.name && c.count > 0)
    .map((c) => ({ slug: toCategorySlug(c.name), name: c.name, nameEn: c.nameEn || c.name }));
  const emptyCategories = categoryDocs.filter((c) => c?.name && !(c.count > 0)).map((c) => c.name);
  if (emptyCategories.length) {
    console.log(`ℹ️  Boş kateqoriyalar atlandı: ${emptyCategories.join(', ')}\n`);
  }

  // 1b. Ana səhifə LCP namizədləri: real PageSpeed testində (Moto G Power,
  // dar mobil viewport) LCP elementi HƏMIŞƏ hero yox, ProductGrid-in İLK kartının
  // şəkli olaraq ölçülür. Ona görə HƏR İKİSİNİ preload edirik.
  const heroSettings = await client.fetch(`
    *[_type == "siteSettings" && _id == "siteSettings"][0]{
      "heroImage": heroSlides[isActive != false][0].image.asset->url
    }
  `);

  // Ana səhifə grid-i məhsulları ad üzrə (name asc) sıralayır — lib/sanityProduct.ts →
  // PRODUCTS_QUERY ilə EYNİ qayda olmalıdır. Grid-in İLK kartı LCP namizədidir.
  // (Əvvəl burada sxemdən silinmiş bestSellerOrder sahəsi işlənirdi — preload səhv şəkilə düşürdü.)
  const firstGridProductRaw = await client.fetch(`
    *[_type == "product"] | order(name asc) [0]{
      "firstImageUrl": variants[0].images[0].asset->url,
      name,
      nameEn
    }
  `);

  const homeAudiences = await client.fetch(`
    *[_type == "audienceCategory" && isActive != false && defined(slug.current)
      && count(*[_type == "product" && references(^._id)]) > 0] | order(order asc, name asc) { name, "slug": slug.current }
  `);

  // 2. dist/index.html-i template kimi oxu
  let template = readFileSync('dist/index.html', 'utf-8');

  // Kritik CSS-i BÜTÜN prerender olunan səhifələr üçün İLK addım olaraq inline
  // edirik — beləliklə bütün səhifələr render-blocking CSS sorğusundan azad olur.
  template = inlineMainCss(template);

  // ── 3. Ana səhifə: AZ → dist/index.html, EN → dist/en/index.html ──────────
  // Widths/sizes UnifiedHeroCarousel.tsx və ProductGrid-dəki əsl <img> ilə EYNİ
  // olmalıdır, əks halda brauzer preload edilən şəkli yox, başqasını yükləyir.
  for (const homeLang of LANGS) {
    const firstGridProduct = firstGridProductRaw
      ? {
          ...firstGridProductRaw,
          name: homeLang === 'en'
            ? (firstGridProductRaw.nameEn || firstGridProductRaw.name)
            : firstGridProductRaw.name,
        }
      : null;

    const preloadTags = [];

    // Real PageSpeed ölçmələri (2026-07) göstərir ki, mobil LCP elementi
    // grid kartıdır, hero YOX — ona görə "high" prioritet BURAYA gedir,
    // hero isə "auto" alır.
    if (firstGridProduct?.firstImageUrl) {
      preloadTags.push(
        lcpPreloadTag(
          firstGridProduct.firstImageUrl,
          '(max-width: 400px) 45vw, (max-width: 900px) 45vw, (max-width: 1200px) 30vw, 25vw',
          [240, 480, 720],
          'high'
        )
      );
    }
    
    const homeItems = [...products]
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'az'))
      .slice(0, 12)
      .map((p) => toListItem(p, homeLang));
    let homeHtml = injectStaticRoot(template, homeSeoContent(homeLang, { categories: activeCategories, audiences: homeAudiences, items: homeItems }));

    if (preloadTags.length) {
      homeHtml = homeHtml.replace('</head>', `${preloadTags.join('\n')}\n</head>`);
    }

    // ── Statik LCP şəkli: React mount olmadan ƏVVƏL görünən əsl <img> ──────
    // Preload təkcə bayt yükləməsini sürətləndirir — brauzer şəkli hələ də
    // "render edə" bilmir, çünki DOM-da <img> elementi YOXDUR (React onu yalnız
    // JS icra olunub Sanity fetch bitdikdən sonra yaradır). Elə buna görə
    // "Element render delay" 2+ saniyə idi, halbuki "Resource load duration"
    // cəmi 20ms idi — şəkil artıq yüklənmişdi, sadəcə göstərilməmişdi.
    // Həll: #ravio-skeleton-un içinə əsl <img> əlavə edirik (React #root-u
    // dolduran kimi mövcud CSS qaydası bunu avtomatik gizlədir — JS lazım deyil,
    // useEffect/hydration mismatch riski yoxdur, çünki bu, #root-dan KƏNARdadır).
    if (firstGridProduct?.firstImageUrl) {
      const gridWidths = [240, 480, 720];
      const gridSizes  = '(max-width: 400px) 45vw, (max-width: 900px) 45vw, (max-width: 1200px) 30vw, 25vw';
      const gridSrcset = gridWidths.map(w => `${sanityWebP(firstGridProduct.firstImageUrl, w)} ${w}w`).join(', ');
      const gridSrc    = sanityWebP(firstGridProduct.firstImageUrl, 480);
      const altText    = esc(firstGridProduct.name || 'Ravio məhsulu');

      const skeletonProductBlock = `<div class="ravio-skel-product"><img src="${gridSrc}" srcset="${gridSrcset}" sizes="${gridSizes}" alt="${altText}" fetchpriority="high" style="width:100%;height:100%;object-fit:cover;display:block;" /></div>`;

      // index.html-dəki sabit marker-lərə görə insert edirik (string-in özünə
      // görə deyil) — beləliklə index.html-in başqa hissəsi dəyişsə belə bu
      // build addımı qırılmır.
      if (homeHtml.includes('<!-- INJECT_SEO:SKELETON_PRODUCT_SLOT -->')) {
        homeHtml = homeHtml.replace('<!-- INJECT_SEO:SKELETON_PRODUCT_SLOT -->', skeletonProductBlock);
      } else {
        console.warn('  ⚠️  SKELETON_PRODUCT_SLOT marker tapılmadı — index.html dəyişibmi?');
      }

      // Grid skeleton üçün CSS: hero-nun altında, ProductGrid-in həqiqi ilk
      // kartı ilə TƏXMİNƏN eyni mövqedə (max-width 1280px konteyner, 2/3/4 sütun).
      // Dəqiq piksel-piksel uyğunluq lazım deyil — məqsəd LCP şəklinin HTML
      // parse zamanı dərhal görünməsidir, real React kartı yükləndikdə
      // #root dolacaq və bu blok dərhal gizlənəcək.
      const skeletonCss = `.ravio-skel-product{max-width:1280px;margin:24px auto 0;padding:0 clamp(16px,3vw,32px);
        aspect-ratio:1/1;max-height:45vw;overflow:hidden;border-radius:12px;background:#F5F2EC}
      @media (min-width:640px){.ravio-skel-product{max-width:300px}}`;

      if (homeHtml.includes('/* INJECT_SEO:SKELETON_PRODUCT_CSS_SLOT */')) {
        homeHtml = homeHtml.replace('/* INJECT_SEO:SKELETON_PRODUCT_CSS_SLOT */', skeletonCss);
      } else {
        console.warn('  ⚠️  SKELETON_PRODUCT_CSS_SLOT marker tapılmadı — index.html dəyişibmi?');
      }

      console.log(`  ok Statik LCP <img> -> #ravio-skeleton (${firstGridProduct.name})\n`);
    }

    if (homeLang === 'en') {
      homeHtml = finalizePage(homeHtml, {
        lang: 'en',
        pathAz: '/',
        title: tr('en', 'home.meta.title'),
        desc: tr('en', 'home.meta.description'),
        image: `${SITE}/og-ravio.png`,
      });
    } else {
      // AZ ana səhifə: meta index.html template-indən gəlir, yalnız hreflang əlavə olunur
      homeHtml = injectMetaPixelId(homeHtml).replace('</head>', `  ${hreflangTags('/')}\n</head>`);
    }

    const homeFile = distFile(homeLang);
    writePage(homeFile, homeHtml);
    console.log(`  ok Ana səhifə -> ${homeFile} (${preloadTags.length} LCP preload tag)\n`);
  }

  let ok = 0;
  let fail = 0;

  // 4. Hər məhsul üçün ayrı HTML — AZ və EN
  for (const lang of LANGS) {
    for (const p of products) {
      try {
        const cleanName = cleanBrandSuffix(lang === 'en' ? (p.nameEn || p.name) : p.name);
        // Sanity-dəki "🔍 SEO" sahələri (AZ) — lib/productMeta.ts ilə EYNİ qayda. Əvvəl prerender
        // bunları nəzərə almırdı: Google/WhatsApp/Facebook ilkin HTML-də köhnə, avtomatik başlığı görürdü.
        const customTitle = lang === 'az' && p.seoTitle && p.seoTitle.trim() ? p.seoTitle.trim() : null;
        const title = customTitle ?? brandTitle(cleanName);
        const customH1 = lang === 'az' && p.h1Override && p.h1Override.trim() ? p.h1Override.trim() : null;
        const h1 = customH1 ?? cleanName;
        const customDesc = lang === 'az' ? customMetaDescription(p.seoDescription) : null;
        const rawSource = lang === 'en' ? p.descriptionEn : p.description;
        const rawDesc = customDesc
          ?? (rawSource
            ? shortDescription(rawSource)
            : lang === 'en'
              ? `${cleanName} — personalized gift from Ravio. Free delivery across Azerbaijan.`
              : `${cleanName} — Ravio-dan fərdi hədiyyə. Bütün Azərbaycana çatdırılma ödənişsizdir.`);
        const pathAz = `/mehsullar/${p.slug}`;
        const pageUrl = urlFor(pathAz, lang);
        const image = ogImage(p.firstImageUrl);

        let html = injectStaticRoot(
          template,
          productSeoContent({
            name: cleanName,
            h1,
            desc: (rawSource || '').trim() || rawDesc,
            category: p.categoryName,
            image: p.firstImageUrl,
            price: p.price,
            material: p.material,
            giftOccasion: p.giftOccasion || [],
            categoryDescription: p.categoryDescription,
            audienceNames: p.audienceNames || [],
            variantDetails: (p.variantDetails || []).filter((v) => v.inStock !== false),
            slug: p.slug,
            lang,
          }),
        );
        const metaDesc = lang === 'az' ? withPrice(rawDesc, p.variantPrices) : rawDesc;
        html = finalizePage(html, { lang, pathAz, title, desc: metaDesc, image, type: 'product' });

        // Məhsul səhifəsinin LCP şəkli — məhsulun öz şəklidir.
        // Sizes: mobil 90vw, tablet/desktop 50vw | max 640px (widths: [240, 480, 720])
        if (p.firstImageUrl) {
          const prodPreload = lcpPreloadTag(
            p.firstImageUrl,
            '(max-width: 640px) 90vw, (max-width: 1280px) 50vw, 640px'
          );
          html = html.replace('</head>', `${prodPreload}\n</head>`);
        }

        // Product schema.org JSON-LD — real qiymət aralığı və stok vəziyyəti ilə
        html = injectProductSchema(html, {
          name: cleanName,
          desc: rawDesc,
          image,
          url: pageUrl,
          price: p.price,
          variantPrices: p.variantPrices,
        });

        html = html.replace('</head>', `${jsonLdTag(productBreadcrumbSchema({ name: cleanName, category: p.categoryName, url: pageUrl, lang }))}\n</head>`);

        writePage(distFile(lang, 'mehsullar', p.slug), html);
        ok++;
        console.log(`  ✅ ${pathFor(pathAz, lang)}`);
      } catch (err) {
        fail++;
        console.error(`  ❌ [${lang}] /mehsullar/${p.slug} — ${err.message}`);
      }
    }
  }

  // 5. /mehsullar siyahı səhifəsi — AZ və EN
  for (const lang of LANGS) {
    try {
      const desc = tr(lang, 'productsPage.meta.description');
      const allItems = products.map((p) => toListItem(p, lang));
      let html = injectStaticRoot(
        template,
        simpleSeoContent({
          h1: lang === 'en'
            ? 'Personalized Gifts and Laser-Engraved Products'
            : 'Hədiyyəlik Məhsullar və Fərdi Seçimlər',
          desc,
          lang,
          items: allItems,
        }),
      );
      html = finalizePage(html, { lang, pathAz: '/mehsullar', title: tr(lang, 'productsPage.meta.title'), desc });
      html = html.replace('</head>', `${jsonLdTag(itemListSchema(allItems))}\n</head>`);
      writePage(distFile(lang, 'mehsullar'), html);
      console.log(`  ✅ ${pathFor('/mehsullar', lang)} (siyahı səhifəsi)`);
    } catch (err) {
      fail++;
      console.error(`  ❌ [${lang}] /mehsullar — ${err.message}`);
    }
  }

  // ── Kateqoriya səhifələrini prerender et (AZ + EN) ───────────────────────
  // AZ mətnləri seo-categories.mjs-dən (əl ilə yazılmış); orada olmayan yeni
  // kateqoriya üçün runtime ilə (SlugPage.tsx) eyni ümumi şablon işlənir.
  let catOk = 0;
  for (const lang of LANGS) {
    for (const cat of activeCategories) {
      try {
        const pathAz = `/mehsullar/${cat.slug}`;
        const catUrl = urlFor(pathAz, lang);
        const seo = CATEGORY_PAGES.find((c) => c.slug === cat.slug);
        const label = lang === 'en' ? cat.nameEn : cat.name;
        const title = lang === 'az' && seo ? seo.title : `${label} | Ravio`;
        const desc = lang === 'az' && seo ? seo.desc : `${label} — ${tr(lang, 'slugPage.categoryDescSuffix')}`;
        const h1 = lang === 'az' && seo ? seo.h1 : label;

        const catItems = products
          .filter((p) => p.categoryName && toCategorySlug(p.categoryName) === cat.slug)
          .map((p) => toListItem(p, lang));

        let html = injectStaticRoot(template, simpleSeoContent({ h1, desc, lang, items: catItems, paragraphs: lang === 'az' ? [seo?.intro, seo?.intro2, seo?.intro3].filter(Boolean) : [] }));
        html = finalizePage(html, { lang, pathAz, title, desc });
        if (catItems.length) html = html.replace('</head>', `${jsonLdTag(itemListSchema(catItems))}\n</head>`);

        // Kateqoriya üçün BreadcrumbList + CollectionPage schema
        html = html.replace('</head>', `${jsonLdTag(collectionPageSchema({
          name: h1,
          description: desc,
          url: catUrl,
          crumbs: [
            { name: 'Ravio', item: homeUrl(lang) },
            { name: SHELL_TEXT[lang].products, item: urlFor('/mehsullar', lang) },
            { name: h1, item: catUrl },
          ],
        }))}\n</head>`);

        writePage(distFile(lang, 'mehsullar', cat.slug), html);
        catOk++;
        console.log(`  ✅ ${pathFor(pathAz, lang)}`);
      } catch (err) {
        console.error(`  ❌ [${lang}] /mehsullar/${cat.slug} — ${err.message}`);
      }
    }
  }

  console.log(`\n🎉 Tamamlandı: ${ok}/${products.length * LANGS.length} məhsul + ${catOk}/${activeCategories.length * LANGS.length} kateqoriya HTML-i yaradıldı`);
  if (fail > 0) console.warn(`⚠️  ${fail} səhifə zamanı xəta baş verdi`);

  // ── "Kimə alırsan?" səhifələri (Sanity-dən dinamik, AZ + EN) ─────────────
  // Məhsul bağlanmamış bölmələr üçün statik səhifə YARADILMIR (boş səhifə = zəif siqnal;
  // sitemap ilə eyni qayda).
  const audienceCategories = await client.fetch(`
    *[_type == "audienceCategory" && isActive != false && defined(slug.current)
      && count(*[_type == "product" && references(^._id)]) > 0] | order(order asc, name asc) {
      name, nameEn, description, descriptionEn, seoTitle, seoDescription, "slug": slug.current
    }
  `);

  let audOk = 0;
  for (const lang of LANGS) {
    for (const ac of audienceCategories) {
      try {
        const pathAz = `/kime/${ac.slug}`;
        const acUrl = urlFor(pathAz, lang);
        const acName = lang === 'en' ? (ac.nameEn || ac.name) : ac.name;
        // Sanity-dəki Google başlığı/təsviri (yalnız AZ); boşdursa avtomatik şablon — AudiencePage.tsx ilə EYNİ qayda.
        const acTitle = (lang === 'az' && ac.seoTitle && ac.seoTitle.trim()) || tr(lang, 'audiencePage.metaTitleTemplate', { name: acName });
        const acDesc = (lang === 'az' && ac.seoDescription && ac.seoDescription.trim()) || tr(lang, 'audiencePage.metaDescriptionTemplate', { name: acName });
        const acIntro = ((lang === 'en' ? ac.descriptionEn : ac.description) || '').trim();
        const acParagraphs = acIntro ? acIntro.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean) : [];

        const audItems = products
          .filter((p) => Array.isArray(p.audienceSlugs) && p.audienceSlugs.includes(ac.slug))
          .map((p) => toListItem(p, lang));

        let html = injectStaticRoot(template, simpleSeoContent({ h1: acName, desc: acDesc, lang, items: audItems, paragraphs: acParagraphs }));
        html = finalizePage(html, { lang, pathAz, title: acTitle, desc: acDesc });
        if (audItems.length) html = html.replace('</head>', `${jsonLdTag(itemListSchema(audItems))}\n</head>`);
        html = html.replace('</head>', `${jsonLdTag(collectionPageSchema({
          name: acName,
          description: acDesc,
          url: acUrl,
          crumbs: [
            { name: 'Ravio', item: homeUrl(lang) },
            { name: acName, item: acUrl },
          ],
        }))}\n</head>`);

        writePage(distFile(lang, 'kime', ac.slug), html);
        audOk++;
        console.log(`  ✅ ${pathFor(pathAz, lang)}`);
      } catch (err) {
        console.error(`  ❌ [${lang}] /kime/${ac.slug} — ${err.message}`);
      }
    }
  }
  console.log(`🎯 ${audOk}/${audienceCategories.length * LANGS.length} "Kimə alırsan?" HTML-i yaradıldı\n`);

  // Blog yazıları: həm /blog siyahı səhifəsində (JS olmadan görünən siyahı), həm də yazı səhifələrində istifadə olunur
  const blogPosts = await client.fetch(`
    *[_type == "blogPost" && defined(slug.current)] | order(publishedAt desc) {
      _id, title, titleEn, "slug": slug.current, excerpt, excerptEn,
      "coverImageUrl": coverImage.asset->url, publishedAt,
      body, bodyEn, seoTitle, seoDescription
    }
  `);

  // ── Statik səhifələr (Haqqımızda, Çatdırılma, Blog siyahısı) — AZ + EN ──
  // Əvvəl bu səhifələrə girişdə "/" səhifəsinin canonical-ı gəlirdi (yanlış siqnal).
  const STATIC_PAGES = [
    { pathAz: '/haqqimizda', titleKey: 'about.seoTitle', descKey: 'about.seoDesc', h1: { az: 'Haqqımızda', en: 'About Us' },
      paragraphKeys: ['about.heroBody', ...['p1','p2','p3'].flatMap((p) => [`about.pillars.${p}.title`, `about.pillars.${p}.body`]), ...['s1','s2','s3','s4','s5'].flatMap((s) => [`about.steps.${s}.title`, `about.steps.${s}.desc`]), 'about.ctaBody'] },
    { pathAz: '/catdirilma', titleKey: 'delivery.seoTitle', descKey: 'delivery.seoDesc', h1: { az: 'Çatdırılma', en: 'Delivery' },
      faqKeys: ['f1','f2','f3','f4','f5','f6','f7'],
      paragraphKeys: ['delivery.intro', ...['courier','metro','regions'].flatMap((o) => [`delivery.options.${o}.title`, `delivery.options.${o}.desc`]),
        ...['f1','f2','f3','f4','f5'].flatMap((f) => [`delivery.faqs.${f}.q`, `delivery.faqs.${f}.a`])] },
    { pathAz: '/qaydalar', titleKey: 'terms.seoTitle', descKey: 'terms.seoDesc', h1: { az: 'Sifariş şərtləri və məxfilik', en: 'Order terms and privacy' },
      paragraphKeys: ['terms.intro', ...['s1','s2','s3','s4','s5','s6','s7'].flatMap((s) => [`terms.sections.${s}.title`, `terms.sections.${s}.body`])] },
    { pathAz: '/blog', titleKey: 'blogListPage.meta.title', descKey: 'blogListPage.meta.description', h1: { az: 'Blog', en: 'Blog' } },
  ];
  let staticOk = 0;
  for (const lang of LANGS) {
    for (const sp of STATIC_PAGES) {
      try {
        const title = tr(lang, sp.titleKey);
        const desc = tr(lang, sp.descKey);
        const staticContent = sp.pathAz === '/blog'
          ? blogListFlowShellHtml(blogPosts, lang)
          : simpleSeoContent({ h1: sp.h1[lang], desc, lang, paragraphs: (sp.paragraphKeys || []).map((k) => tr(lang, k)) });
        let html = injectStaticRoot(template, staticContent);
        if (sp.pathAz === '/blog') html = reserveHiddenShellFlow(html);
        html = finalizePage(html, { lang, pathAz: sp.pathAz, title, desc });
        if (sp.pathAz === '/blog') {
          const blogListSchema = {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: lang === 'en' ? 'Ravio Blog' : 'Ravio blog — hədiyyə ideyaları',
            itemListElement: blogPosts.map((post, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: `${SITE}${pathFor(`/blog/${post.slug}`, lang)}`,
              name: lang === 'en' && post.titleEn ? post.titleEn : post.title,
            })),
          };
          html = html.replace('</head>', `${jsonLdTag(blogListSchema)}\n</head>`);
          const initialBlogList = blogPosts.map(({ _id, title, titleEn, slug, excerpt, excerptEn, coverImageUrl, publishedAt }) => ({
            _id, title, titleEn, slug, excerpt, excerptEn, coverImageUrl, publishedAt,
          }));
          html = html.replace('</head>', `${inlineWindowData('ravio-blog-list-data', initialBlogList)}\n</head>`);
          const firstBlogImage = blogPosts.find((post) => post.coverImageUrl)?.coverImageUrl;
          if (firstBlogImage) {
            const preload = `<link rel="preload" as="image" href="${esc(sanityWebP(firstBlogImage, 560, 72))}" fetchpriority="high" />`;
            html = html.replace('</head>', `${preload}\n</head>`);
          }
        }
        // FAQPage sxemi: suallar səhifədə GÖRÜNƏN suallarla (DeliveryInfo.tsx) eynidir — Google yalnız görünən məzmunu qəbul edir
        if (sp.faqKeys) {
          const faq = faqPageSchema(sp.faqKeys.map((f) => ({ q: tr(lang, `delivery.faqs.${f}.q`), a: tr(lang, `delivery.faqs.${f}.a`) })));
          html = html.replace('</head>', `${jsonLdTag(faq)}\n</head>`);
        }
        writePage(distFile(lang, sp.pathAz.slice(1)), html);
        staticOk++;
        console.log(`  ✅ ${pathFor(sp.pathAz, lang)}`);
      } catch (err) {
        console.error(`  ❌ [${lang}] ${sp.pathAz} — ${err.message}`);
      }
    }
  }
  console.log(`📄 ${staticOk}/${STATIC_PAGES.length * LANGS.length} statik səhifə HTML-i yaradıldı\n`);

  // ── Blog yazılarını prerender et (Sanity-dən dinamik) ─────────────────────

  let blogOk = 0;
  for (const post of blogPosts) {
    try {
      const postUrl = `https://ravio.az/blog/${post.slug}`;
      const postTitle = post.seoTitle || `${post.title} | Ravio Blog`;
      const postDesc = post.seoDescription || post.excerpt || '';

      let html = injectMeta(template, {
        title: postTitle,
        desc: postDesc,
        url: postUrl,
        image: post.coverImageUrl || 'https://ravio.az/og-ravio.png',
      });
      html = injectStaticRoot(html, blogPostFlowShellHtml(post));
      html = reserveHiddenShellFlow(html);
      html = html.replace('</head>', `${inlineWindowData('ravio-blog-post-data', post)}\n</head>`);
      if (post.coverImageUrl) {
        const preload = `<link rel="preload" as="image" href="${esc(sanityWebP(post.coverImageUrl, 1000, 78))}" fetchpriority="high" />`;
        html = html.replace('</head>', `${preload}\n</head>`);
      }

      const schema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description: postDesc,
        image: post.coverImageUrl || 'https://ravio.az/og-ravio.png',
        datePublished: post.publishedAt,
        author: { '@type': 'Organization', name: 'Ravio' },
        publisher: { '@type': 'Organization', name: 'Ravio', logo: { '@type': 'ImageObject', url: 'https://ravio.az/og-ravio.png' } },
        mainEntityOfPage: postUrl,
      };
      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Ana səhifə', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
        ],
      };
      html = html.replace('</head>', `${jsonLdTag(schema)}\n${jsonLdTag(breadcrumbSchema)}\n</head>`);

      mkdirSync(`dist/blog/${post.slug}`, { recursive: true });
      writeFileSync(`dist/blog/${post.slug}/index.html`, html, 'utf-8');
      blogOk++;
      console.log(`  ✅ /blog/${post.slug}`);
    } catch (err) {
      console.error(`  ❌ /blog/${post.slug} — ${err.message}`);
    }
  }
  console.log(`📰 ${blogOk}/${blogPosts.length} blog yazısı HTML-i yaradıldı`);
  console.log('');

  // ── Markdown güzgüləri (AI agentlər üçün) ────────────────────────────────
  // Hər prerender olunmuş səhifənin robot məzmunu dist/_md/<yol>.md kimi yazılır. middleware.js,
  // `Accept: text/markdown` istəyən sorğuya bu faylı qaytarır (HTML isə əvvəlki kimi qalır).
  let mdOk = 0;
  const walk = (dir, rel = '') => {
    for (const name of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const relPath = rel ? `${rel}/${name.name}` : name.name;
      if (name.isDirectory()) {
        if (relPath === '_md' || relPath === 'assets' || relPath === 'fonts') continue;
        walk(dir, relPath);
      } else if (name.name === 'index.html') {
        const html = readFileSync(join(dir, relPath), 'utf-8');
        const md = pageHtmlToMarkdown(html);
        if (!md) continue;
        const out = join(dir, mdPathForDir(rel));
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, md, 'utf-8');
        mdOk++;
      }
    }
  };
  walk('dist');
  console.log(`📝 ${mdOk} Markdown güzgüsü yaradıldı (dist/_md)\n`);

  // ── Yekun yoxlama: səssiz uğursuzluğa YOL YOXDUR ──────────────────────────
  // (Əvvəl bu skript xəta verəndə "uğurlu" çıxırdı — nəticədə heç bir HTML
  // yaranmadan həftələrlə dərc olunurdu.)
  const problems = [];
  const mustContain = (file, needle) => {
    try {
      if (!readFileSync(file, 'utf-8').includes(needle)) problems.push(`${file}: "${needle}" tapılmadı`);
    } catch {
      problems.push(`${file}: fayl yaradılmayıb`);
    }
  };
  const mustNotContain = (file, needle) => {
    try {
      if (readFileSync(file, 'utf-8').includes(needle)) problems.push(`${file}: "${needle}" olmamalıdır`);
    } catch {
      problems.push(`${file}: fayl yaradılmayıb`);
    }
  };
  mustContain('dist/index.html', 'data-seo-shell');
  mustContain('dist/_md/index.md', '# ');
  mustContain('dist/_md/mehsullar.md', '# ');
  {
    // JS olmadan ana səhifədə ≥500 simvol mətn olmalıdır (agent hazırlığı yoxlaması)
    const homeLen = visibleTextLength((readFileSync('dist/index.html', 'utf-8').match(/<div id="root" data-seo-shell>([\s\S]*?)<\/main>/) || [])[1] || '');
    if (homeLen < 500) problems.push(`dist/index.html: JS olmadan mətn yalnız ${homeLen} simvoldur (≥500 olmalıdır)`);
  }
  mustContain('dist/index.html', 'hreflang="az"');
  mustNotContain('dist/index.html', '__META_PIXEL_ID__');
  if (ENGLISH_ENABLED) {
    mustContain('dist/index.html', 'hreflang="en"');
    mustContain('dist/en/index.html', '<html lang="en">');
    mustContain('dist/en/index.html', `<link rel="canonical" href="${SITE}/en"`);
  } else {
    // İngilis versiya dayandırılıb: nə /en HTML-i, nə də EN hreflang qalmamalıdır
    if (existsSync('dist/en')) problems.push('dist/en mövcuddur — İngilis versiya dayandırılıb, olmamalıdır');
    mustNotContain('dist/index.html', 'hreflang="en"');
  }
  // Siyahı səhifələrinin ilkin HTML-ində məhsul linkləri olmalıdır (robotlar üçün)
  mustContain('dist/mehsullar/index.html', `href="/mehsullar/${products[0].slug}"`);
  if (ENGLISH_ENABLED) {
    mustContain('dist/en/mehsullar/index.html', `href="/en/mehsullar/${products[0].slug}"`);
  }
  const expectedProducts = products.length * LANGS.length;
  if (ok / expectedProducts < 0.95) problems.push(`məhsul səhifələri: ${ok}/${expectedProducts}`);
  const expectedCats = activeCategories.length * LANGS.length;
  if (expectedCats > 0 && catOk / expectedCats < 0.95) problems.push(`kateqoriya səhifələri: ${catOk}/${expectedCats}`);
  if (problems.length) {
    throw new Error(`Yekun yoxlama uğursuz:\n   - ${problems.join('\n   - ')}`);
  }
  console.log('✅ SEO yekun yoxlama keçdi (' + (ENGLISH_ENABLED ? 'AZ+EN' : 'yalnız AZ') + ' ana səhifə, hreflang, məhsul və kateqoriya HTML-ləri)\n');
}

run().catch((err) => {
  console.error('\n❌ inject-seo UĞURSUZ OLDU:', err.message || err);
  if (process.env.SEO_SOFT_FAIL === '1') {
    console.error('⚠️  SEO_SOFT_FAIL=1 olduğu üçün build davam edir (YALNIZ təcili hal üçün; sonra düzəlt!).');
    process.exit(0);
  }
  process.exit(1);
});
