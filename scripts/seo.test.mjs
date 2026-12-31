// scripts/seo.test.mjs — SEO mərhələ 1: sxem zənginləşdirmə, FAQPage, Google Merchant feed. `npm test` işlədir.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqPageSchema } from '../lib/faqSchema.mjs';
import { buildMerchantFeed, RISKY_BRANDS } from '../lib/merchantFeed.mjs';
import { buildProductSchema } from '../lib/productSchema.mjs';
import { serializeJsonLd } from '../lib/jsonLd.mjs';

let pass = 0;
const ok = (name, cond, extra = '') => { if (!cond) { console.error(`FAIL  ${name}  ← ${extra}`); process.exitCode = 1; throw new Error(name); } pass++; console.log(`PASS  ${name}`); };
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf-8');

// JSON-LD script context must not accept an early closing script tag.
{
  const serialized = serializeJsonLd({ description: '</script><img src=x onerror=alert(1)> & \\u2028 \\u2029' });
  ok('JSON-LD: script-breaking and HTML-significant characters are escaped', !serialized.includes('<') && !serialized.includes('>') && !serialized.includes('&') && serialized.includes('\\u003c/script\\u003e'));
}

// ── FAQPage ───────────────────────────────────────────────────────
const faq = faqPageSchema([{ q: 'Çatdırılma ödənişsizdir?', a: 'Bəli.' }, { q: '', a: 'boş sual' }, null, { q: 'Sual', a: '  ' }]);
ok('FAQ: @type FAQPage, yalnız dolu suallar', faq['@type'] === 'FAQPage' && faq.mainEntity.length === 1 && faq.mainEntity[0].acceptedAnswer.text === 'Bəli.');
ok('FAQ: boş siyahı → boş mainEntity (çökmür)', faqPageSchema([]).mainEntity.length === 0 && faqPageSchema(undefined).mainEntity.length === 0);
const i18n = JSON.parse(read('i18n/locales/az.json'));
const inject = read('inject-seo.mjs');
const faqKeys = (inject.match(/faqKeys: \[([^\]]*)\]/) || [])[1].match(/f\d/g);
ok('FAQ: inject-seo sualları DeliveryInfo.tsx-dəki görünən suallarla eynidir', JSON.stringify(faqKeys) === JSON.stringify((read('components/DeliveryInfo.tsx').match(/const faqs = \[([^\]]*)\]/)[1].match(/f\d/g))), String(faqKeys));
ok('FAQ: bütün açarlar az.json-da mövcuddur', faqKeys.every((f) => typeof i18n.delivery.faqs[f]?.q === 'string' && typeof i18n.delivery.faqs[f]?.a === 'string'));
ok('FAQ: inject-seo /catdirilma-ya sxemi əlavə edir', inject.includes('faqPageSchema(') && inject.includes("from './lib/faqSchema.mjs'"));

// Product pages receive one Product + BreadcrumbList schema from prerendered HTML.
{
  const slugPage = read('components/pages/SlugPage.tsx');
  const injector = read('inject-seo.mjs');
  ok('Product JSON-LD: Helmet duplicate removed; static Product and BreadcrumbList remain', !slugPage.includes("'@type': 'Product'") && injector.includes('buildProductSchema') && injector.includes('productBreadcrumbSchema'));
  ok('Category CollectionPage JSON-LD remains intact', slugPage.includes("'@type': 'CollectionPage'"));
}

// ── index.html sxemi ──────────────────────────────────────────────
{
  const html = read('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const org = blocks.find((b) => b['@type'] === 'OnlineStore');
  ok('Sxem: JSON-LD etibarlı JSON-dur və OnlineStore qalıb (LocalBusiness deyil)', !!org && !blocks.some((b) => b['@type'] === 'LocalBusiness'));
  ok('Sxem: knowsAbout və keywords əlavə olunub', Array.isArray(org.knowsAbout) && org.knowsAbout.length >= 5 && /lazer yazılı hədiyyə/.test(org.keywords));
  ok('Sxem: fiziki məkan xassələri yoxdur (geo, iş saatları, priceRange)', !('geo' in org) && !('openingHours' in org) && !('openingHoursSpecification' in org) && !('priceRange' in org));
  ok('Sxem: Review/AggregateRating YOXDUR (Google öz-rəy qaydası)', !/AggregateRating|"@type":\s*"Review"/.test(html));
  ok('Sxem: gümüş iddiası yoxdur', !/gümüş|silver|925/i.test(JSON.stringify(org)));
}

// ── Product JSON-LD ───────────────────────────────────────────────
{
  const single = buildProductSchema({
    name: 'Lazer yazılı qolbaq | Ravio', desc: 'Fərdi polad qolbaq', image: 'https://cdn.sanity.io/qolbaq.jpg',
    url: 'https://ravio.az/mehsullar/polad-qolbaq', variantPrices: [{ price: 24.9, discountPrice: 19.9, inStock: true }],
  });
  ok('Product schema: məhsul adı, şəkil, URL, brend və real endirimli Offer', single['@type'] === 'Product' && single.name === 'Lazer yazılı qolbaq' && single.image.endsWith('qolbaq.jpg') && single.offers.price === '19.9' && single.offers.priceCurrency === 'AZN');
  ok('Product schema: Offer-də stok, yeni məhsul, satıcı və pulsuz AZ çatdırılma var', single.offers.availability === 'https://schema.org/InStock' && single.offers.itemCondition === 'https://schema.org/NewCondition' && single.offers.seller.name === 'Ravio' && single.offers.shippingDetails.shippingRate.value === '0' && single.offers.shippingDetails.shippingDestination.addressCountry === 'AZ');
  const range = buildProductSchema({ name: 'Dəst', desc: 'Hədiyyə dəsti', url: 'https://ravio.az/mehsullar/dest', variantPrices: [{ price: 20, inStock: true }, { price: 35, inStock: false }] });
  ok('Product schema: fərqli variant qiymətləri AggregateOffer olur', range.offers['@type'] === 'AggregateOffer' && range.offers.lowPrice === '20' && range.offers.highPrice === '35' && range.offers.offerCount === 2);
  ok('Product schema: bütün variantlar bitibsə OutOfStock göstərilir', range.offers.availability === 'https://schema.org/InStock' && buildProductSchema({ name: 'Bitib', url: 'https://ravio.az/x', variantPrices: [{ price: 20, inStock: false }] }).offers.availability === 'https://schema.org/OutOfStock');
  const noPrice = buildProductSchema({ name: 'Qiymətsiz', url: 'https://ravio.az/x', variantPrices: [{ price: 0 }, {}] });
  ok('Product schema: qiymət yoxdursa saxta 0 AZN Offer yaradılmır', !('offers' in noPrice));
  ok('Product schema: ehtiyat qiymət yalnız müsbət və rəqəmdirsə işləyir', buildProductSchema({ name: 'Fallback', url: 'https://ravio.az/x', price: 12 }).offers.price === '12' && !('offers' in buildProductSchema({ name: 'No fallback', url: 'https://ravio.az/x', price: 0 })));
}

// ── OAI-SearchBot robots.txt ──────────────────────────────────────
{
  const robots = read('public/robots.txt');
  const oai = robots.replace(/\r\n/g, '\n').match(/User-agent: OAI-SearchBot\n([\s\S]*?)(?=\n\s*\n|$)/)?.[1] || '';
  ok('Robots: OAI-SearchBot ayrıca və açıq Allow: / qrupundadır', !!oai && /^Allow: \/$/m.test(oai));
  ok('Robots: OAI-SearchBot üçün daxili Studio/API yolları bağlı qalır', /Disallow: \/studio/.test(oai) && /Disallow: \/api\//.test(oai));
  ok('Robots: OAI-SearchBot GPTBot təlim qrupundan ayrıdır', !oai.includes('User-agent: GPTBot'));
  ok('Robots: sitemap ünvanı göstərilib', /Sitemap: https:\/\/ravio\.az\/sitemap\.xml/.test(robots));
}

// ── Merchant feed ─────────────────────────────────────────────────
const sample = [
  { name: 'Polad Qolbaq & "Lazer"', slug: 'polad-qolbaq', description: 'Lazer yazılı <polad> qolbaq.', category: 'Qolbaqlar', imageUrl: 'https://cdn.sanity.io/images/a.jpg', price: 24.9, discountPrice: 19.9, inStock: true },
  { name: 'Brelok', slug: 'brelok', imageUrl: 'https://cdn.sanity.io/images/b.jpg', price: 16.9, inStock: false },
  { name: 'Şəkilsiz', slug: 'sekilsiz', price: 10 },
  { name: 'Qiymətsiz', slug: 'qiymetsiz', imageUrl: 'https://cdn.sanity.io/images/c.jpg' },
  { name: 'Endirim böyükdür', slug: 'sehv-endirim', imageUrl: 'https://cdn.sanity.io/images/d.jpg', price: 10, discountPrice: 12 },
  null,
  { name: '', slug: 'adsiz' },
];
const { xml, included, skipped } = buildMerchantFeed(sample);
ok('Feed: yalnız qiyməti və şəkli olan məhsullar daxil olur', included === 3 && skipped.sort().join() === 'qiymetsiz,sekilsiz', `${included} ${skipped}`);
ok('Feed: etibarlı RSS + g: namespace', xml.startsWith('<?xml') && xml.includes('xmlns:g="http://base.google.com/ns/1.0"') && xml.includes('</rss>'));
ok('Feed: XML simvolları escape olunub', xml.includes('Polad Qolbaq &amp; &quot;Lazer&quot;') && xml.includes('&lt;polad&gt;') && !xml.includes('<polad>'));
ok('Feed: qiymət AZN formatında, endirim sale_price kimi', xml.includes('<g:price>24.90 AZN</g:price>') && xml.includes('<g:sale_price>19.90 AZN</g:sale_price>'));
ok('Feed: endirim qiymətdən böyükdürsə sale_price yazılmır', (xml.match(/<g:sale_price>/g) || []).length === 1);
ok('Feed: stok statusu (bitib → out_of_stock)', xml.includes('<g:availability>in_stock</g:availability>') && xml.includes('<g:availability>out_of_stock</g:availability>'));
ok('Feed: link real məhsul URL-idir, brend Ravio, condition new', xml.includes('<g:link>https://ravio.az/mehsullar/polad-qolbaq</g:link>') && xml.includes('<g:brand>Ravio</g:brand>') && xml.includes('<g:condition>new</g:condition>'));
ok('Feed: təsvir yoxdursa ehtiyat mətn (uydurma iddia yoxdur)', xml.includes('Brelok — Ravio-dan fərdi lazer yazılı hədiyyə.') && !/gümüş|925/i.test(xml));
ok('Feed: boş siyahı çökmür', buildMerchantFeed([]).included === 0 && buildMerchantFeed(undefined).included === 0);
ok('Feed: uzun təsvir 5000 simvola kəsilir', buildMerchantFeed([{ name: 'A', slug: 'a', imageUrl: 'https://x/y.jpg', price: 5, description: 'söz '.repeat(3000) }]).xml.match(/<g:description>([^<]*)</)[1].length <= 5000);

// ── Marka adları (Merchant Center saxta mal siyasəti) ──────────────
{
  const img = 'https://cdn.sanity.io/images/x.jpg';
  const r = buildMerchantFeed([
    { name: 'Casio Saat - Klassik', slug: 'casio', imageUrl: img, price: 38 },
    { name: 'Zippo Alışqan', slug: 'zippo', imageUrl: img, price: 25 },
    { name: 'Rolex Model Qolbaq', slug: 'rolex', imageUrl: img, price: 28 },
    { name: 'Qara cüzdan', slug: 'armani-desc', description: 'Armani Exchange loqolu cüzdan', imageUrl: img, price: 55 },
    { name: 'Kasio Saat', slug: 'kasio', imageUrl: img, price: 31 },
    { name: 'Roleks Modeli Qolbaq', slug: 'roleks', imageUrl: img, price: 27 },
    { name: 'Zipo Alışqan', slug: 'zipo', imageUrl: img, price: 17 },
  ]);
  ok('Marka: Casio/Zippo/Rolex/Armani məhsulları feed-ə düşmür', r.skippedBrand.sort().join() === 'armani-desc,casio,rolex,zippo', String(r.skippedBrand));
  ok('Marka: respelling edilmiş adlar (Kasio, Zipo, Roleks) feed-də qalır', r.included === 3 && r.xml.includes('<g:id>kasio</g:id>') && r.xml.includes('<g:id>zipo</g:id>') && r.xml.includes('<g:id>roleks</g:id>'));
  ok('Marka: adi sözlər pozulmur', !RISKY_BRANDS.test('Pulqabı və Qolbaq Dəsti') && !RISKY_BRANDS.test('Lazer yazılı polad qolbaq'));
}

// ── Konfiqurasiya ─────────────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json'));
  ok('package.json: build feed-i yaradır, vite build-dən ƏVVƏL', /generate-feed\.mjs && vite build/.test(pkg.scripts.build));
  ok('generate-feed.mjs: xəta olarsa build dayanmır (exit 0)', /process\.exit\(0\)/.test(read('generate-feed.mjs')));
  const vercel = JSON.parse(read('vercel.json'));
  ok('vercel.json: feed Content-Type application/xml', vercel.headers.some((h) => h.source === '/google-feed.xml' && h.headers.some((x) => x.key === 'Content-Type' && x.value.startsWith('application/xml'))));
  ok('Feed faylı .gitignore-dadır (build-də yaranır)', /public\/google-feed\.xml/.test(read('.gitignore')));
}
// Çatdırılma məlumatı bütün SEO səthlərində eyni, aktual qaydanı göstərməlidir.
{
  const sources = [read('index.html'), read('lib/shellContent.mjs'), read('inject-seo.mjs'), read('public/llms.txt'), read('public/pricing.md'), read('lib/llmsFull.mjs'), read('i18n/locales/az.json')].join('\n');
  ok('SEO delivery: köhnə 3 günlük iddia yoxdur, Azərpoçt və Expargo ilə izləmə kodu qeyd olunur', !/3 gün ərzində/.test(sources) && /Azərpoçt/.test(sources) && /Expargo/.test(sources) && /İzləmə kodu/.test(sources));
  ok('SEO delivery: təcili çatdırılma (48 saat, 9,90 ₼, rayonlara yox) göstərilir', /48 saat ərzində/.test(sources) && /9,90 ₼/.test(sources) && /Rayonlara təcili çatdırılma yoxdur/.test(sources));
  ok('SEO delivery: bütün Azərbaycan üzrə ödənişsiz çatdırılma qeyd olunur', /Bütün Azərbaycana ödənişsiz çatdırılma|Bütün Azərbaycana çatdırılma ödənişsizdir/.test(sources));
  ok('Blog prerender: kataloq və çatdırılma keçidləri əlavə olunub', /href: '\/mehsullar', label: 'Bütün hədiyyələr'/.test(read('inject-seo.mjs')) && /href: '\/catdirilma', label: 'Çatdırılma'/.test(read('inject-seo.mjs')));
}
console.log(`\n✅ seo.test.mjs: ${pass} yoxlama keçdi`);
