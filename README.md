# Ravio.az

Lazer yazılı fərdi hədiyyələr mağazası — https://ravio.az

**Texnologiya:** React 19 + TypeScript + Vite (sayt) · Sanity (məhsullar/məzmun) · Vercel (yayım + `api/` funksiyaları)

## Əmrlər

| Əmr | Nə edir |
|---|---|
| `npm install` | Asılılıqları qurur |
| `npm run dev` | Saytı lokal açır (http://localhost:3000) |
| `npm run build` | Sitemap → Vite build → hər səhifə üçün hazır SEO HTML (Vercel bunu özü işlədir) |
| `npm run typecheck` | TypeScript xətalarını yoxlayır — **hər dəyişiklikdən sonra işlət** |
| `npm test` | 7 test dəsti: API, browser security/SEO, WhatsApp/GA4, AI feed, agent, SEO və qiymət/səbət regressiyası |
| `npm run studio` | Sanity Studio-nu lokal açır |
| `npm run studio:deploy` | Studio-nu (sxem dəyişiklikləri daxil) yayımlayır |

## Qovluqlar

```
App.tsx, index.tsx     Giriş nöqtəsi, marşrutlar (AZ və /en EYNİ siyahıdan qurulur)
components/            Səhifə və komponentlər (pages/, home/, catalog/)
lib/                   Qiymət, səbət, SEO, Sanity sorğuları, ortaq köməkçilər
constants/             contact.ts (WhatsApp nömrəsi), defaults.ts, seo.ts
i18n/                  az.json / en.json (açar sayı bərabər olmalıdır)
schemas/               Sanity sxemləri: product, category, siteSettings, audienceCategory, blogPost, order
api/                   Vercel serverless: şəkil yükləmə, Meta CAPI (Lead), beh təsdiqindən sonra Purchase izləmə endpoint-i
public/                Statik fayllar (sw.js, robots.txt, llms.txt, pricing.md, sitemap.xml ...)
generate-sitemap.mjs   Build addımı 1: sitemap.xml (Sanity-dən)
inject-seo.mjs         Build addımı 3: hər məhsul/kateqoriya üçün hazır SEO HTML
seo-categories.mjs     Kateqoriya SEO mətnlərinin TƏK mənbəyi
```

## Build necə işləyir

`scripts/check-english-toggle.mjs` (açar yoxlaması) → `generate-sitemap.mjs` → `vite build` → `inject-seo.mjs`.

Son addım Sanity-dən məlumatı oxuyub hər səhifənin başlıq / təsvir / JSON-LD məlumatını **hazır HTML-ə** yazır.
Google, WhatsApp və Facebook önizləmələri çox vaxt JavaScript işlətmir — yalnız bu ilkin HTML-i görürlər.
`inject-seo.mjs` uğursuz olarsa build dayanır və köhnə sayt canlı qalır. Yalnız təcili halda `SEO_SOFT_FAIL=1`
ilə build davam etdirilə bilər (sonra mütləq düzəlt).

## İngilis versiya (`/en`) — hazırda DAYANDIRILIB

Qərar (21 noyabr 2026): əvvəlcə Azərbaycan bazarına və Azərbaycanca məzmuna fokuslanırıq. İngilis versiya **silinməyib**, söndürülüb.

| Nə | Vəziyyət |
|---|---|
| `ravio.az/en` və `/en/...` | Azərbaycanca ekvivalentə daimi (308) yönləndirilir — `vercel.json` (ehtiyat: `components/EnglishPausedRedirect.tsx`) |
| `sitemap.xml`, hreflang | Yalnız Azərbaycan (`az` + `x-default`); `/en` HTML-ləri build-də yaradılmır |
| AZ/EN dil düyməsi | Gizlidir (Navbar) |
| İngilis kod və tərcümələr | Toxunulmayıb: `i18n/locales/en.json`, `/en` marşrutları, Sanity-dəki `nameEn` / `descriptionEn` və s. |

**Yenidən açmaq üçün (3 addım):**

1. `lib/features.mjs` → `ENGLISH_ENABLED = true`
2. `vercel.json` → `"redirects"` blokundakı iki `/en` yönləndirməsini silin
3. `public/llms.txt` → İngilis versiya sətrini qaytarın: `- [English version of the site](https://ravio.az/en)`

Bunlardan biri unudulsa `npm run build` (`scripts/check-english-toggle.mjs`) dayanır və nəyin çatışmadığını yazır.
Açdıqdan sonra Search Console-da sitemap-i yenidən göndərin.

## Vercel-də lazım olan gizli dəyişənlər (Settings → Environment Variables)

| Ad | Nə üçün |
|---|---|
| `IMGBB_API_KEY` | Müştərinin yüklədiyi şəkil (`api/upload-image.js`); Production açarıdır, Preview üçün ayrıca açar istifadə et |
| `META_PIXEL_ID` | Meta Pixel və server-side CAPI üçün Pixel ID (ictimai identifikator, secret deyil) |
| `META_CAPI_TOKEN` | Meta Conversions API (`api/capi.js`, `api/track-purchase.js`); Production-only, Preview-a Production tokenini köçürmə |
| `PURCHASE_WEBHOOK_SECRET` | *İstəyə bağlı.* `api/track-purchase.js` (real "Purchase") yalnız bu açarla (`x-ravio-secret` başlığı) açılır. **Boşdursa endpoint bağlıdır (503)** |
| `META_TEST_EVENT_CODE` | *İstəyə bağlı.* Yalnız test zamanı; bitəndə sil |

## Sifariş axını və reklam siqnalları

- Müştəri səbətdən WhatsApp-a sifariş mesajı göndərir. Çatdırılma və qaytarılma şərtlərinin qəbul edilməsi məcburidir; təsdiq vaxtı və siyasət versiyası WhatsApp mesajına əlavə olunur.
- WhatsApp düyməsinə basılanda "Purchase" yox, "Lead" göndərilir (GA4 generate_lead, Meta Pixel Lead, server-side /api/capi). Bu mərhələdə beh hələ ödənilmədiyi üçün satış kimi sayılmır.
- Real "Purchase" yalnız beh təsdiqləndikdən sonra server-to-server api/track-purchase.js vasitəsilə göndərilə bilər. Endpoint PURCHASE_WEBHOOK_SECRET tələb edir; açar quraşdırılmayıbsa 503 qaytarır. Beh təsdiq mexanizmi qurulmayana qədər Purchase endpoint-i bağlı qalır.
- **Sifarişlər Sanity-də saxlanmır.** api/order.js və Sanity sifariş qeydi istifadə edilmir. Sifarişin məbləği və razılıq məlumatı WhatsApp mesajında müştəri tərəfindən təsdiqlənir.
- Sanity production dataset-i ictimai oxuna bilir və yalnız ictimai məhsul/məzmun məlumatları saxlanmalıdır. Token, sifariş şəxsi məlumatı və digər məxfi məlumatları Sanity sənədlərinə yazma.
- **Xeyriyyə sayğacı və rəylər:** Studio → Sayt tənzimləmələri → *🐾 Xeyriyyə sayğacı*. Məhsul rəyləri yalnız real müştəri rəyləri olmalıdır.

## Dəyişiklik edəndə nələri yeniləmək lazımdır

- **Yeni kateqoriya (öz SEO mətni ilə):** `seo-categories.mjs` + Sanity-də kateqoriya.
- **Telefon / WhatsApp nömrəsi:** `constants/contact.ts` + `index.html` (OnlineStore) + `public/llms.txt` + `public/pricing.md` + `i18n/locales/*.json`.
- **Qiymət intervalları:** `public/pricing.md` hər build zamanı `generate-llms.mjs` vasitəsilə Sanity-dən yenilənir; Sanity dəyişikliklərinin avtomatik deploy-u üçün webhook lazımdır.
- **Sanity sxemi dəyişdi:** `npm run studio:deploy` (MCP və ya GitHub vasitəsilə yayılmır).
- **Sayt faylları dəyişdi (şəkil, ikon):** `public/sw.js`-də yalnız uyğun keş versiyasını artır (hazırda əsas keş `v13`, şəkil/Sanity keşləri `v11`).
- **`public/ga-init.js` və ya `public/meta-pixel.js` dəyişdi:** `index.html`-dəki versiya parametrini artır (GA `?v=3`, Meta Pixel `?v=2`; fbc-init.js xarici skriptdir). (köhnə brauzer keşini yarmaq üçün).
- **Yeni mətn əlavə etdin:** həm `az.json`, həm `en.json`-a EYNİ açarla yaz.

## Bilərəkdən belə saxlananlar (silməyin)

- `components/pages/HomePage.tsx` — hero banner müvəqqəti `/* */` ilə söndürülüb. `reelPosts`, `heroSlides` və
  `UnifiedHeroCarousel` import-u onu geri qaytarmaq üçündür. TypeScript "istifadə olunmur" desə də toxunma.
- `styled-components` — saytda işlənmir, amma **Sanity Studio-nun məcburi asılılığıdır**.
- WhatsApp sifariş mətni (`CartDrawer.tsx` → `buildMessage`) Azərbaycancadır — istehsalata gedir, müştəriyə yox.
- `schemas/slugify.js` və `lib/slug.mjs` ayrı funksiyalardır (boşluq/tire qaydası fərqlidir) — birləşdirmək mövcud URL-ləri dəyişdirər.
