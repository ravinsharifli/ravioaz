// lib/shellContent.mjs — prerender olunan səhifələrin "robot məzmununu" (JS olmadan görünən HTML) üçün SAF qurucular.
// Niyə ayrı fayl: inject-seo.mjs Sanity tələb edir, bunlar isə şəbəkəsiz test olunur (scripts/agent.test.mjs).
// Bu HTML React yüklənəndə əvəz olunur və vizual olaraq gizlidir (index.html-dəki #root[data-seo-shell] qaydası) → dizayn dəyişmir.

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const MAIN_STYLE = 'max-width:1280px;margin:0 auto;padding:32px 16px;font-family:Inter,Arial,sans-serif';

/**
 * Ana səhifə (AZ). categories: [{slug, name}], items: [{name, path, price}]
 * Mətnlər public/llms.txt və saytdakı real mətnlərlə uyğundur (uydurma məlumat yoxdur).
 */
export function homeShellAz({ categories = [], audiences = [], items = [] } = {}) {
  const audList = audiences
    .filter((a) => a && a.slug && a.name)
    .map((a) => `<li><a href="/kime/${esc(a.slug)}">${esc(a.name)}</a></li>`)
    .join('');
  const catList = categories
    .filter((c) => c && c.slug && c.name)
    .map((c) => `<li><a href="/mehsullar/${esc(c.slug)}">${esc(c.name)}</a></li>`)
    .join('');
  const productList = items
    .filter((it) => it && it.path && it.name)
    .map((it) => `<li><a href="${esc(it.path)}">${esc(it.name)}</a>${it.price ? ` — Qiymət: ${esc(it.price)} AZN` : ''}</li>`)
    .join('');
  return `
    <main style="${MAIN_STYLE}">
      <h1>Hədiyyə Mağazası Ravio — Hər Zövqə Uyğun Hədiyyələr</h1>
      <p>
        Ravio-da qolbaq, boyunbağı, saat, təsbeh, foto çərçivə, hədiyyə dəstləri və
        digər hədiyyəlik məhsullar tapa bilərsiniz. Seçilmiş məhsullarda fərdi lazer yazısı mümkündür.
        Bütün Azərbaycana çatdırılma ödənişsizdir. Bakı və ətraf ərazilərə kuryer və metro ilə, rayonlara isə Azərpoçt və ya Expargo kargo ilə göndəriş edilir. Bakı üzrə təcili kuryer və metro çatdırılması da var: əlavə 9,90 ₼ ödənişlə sifariş 48 saat ərzində hazırlanıb çatdırılır. Rayonlara təcili çatdırılma yoxdur. Hazırlıq müddəti məhsula görə dəyişir və sifariş zamanı dəqiqləşdirilir.
      </p>
      <p>
        Ravio Bakıda fəaliyyət göstərən onlayn hədiyyə mağazasıdır (fiziki mağaza yoxdur).
        Müştəri məhsul çeşidindən zövqünə və hədiyyə alacağı şəxsə uyğun seçim edir. Fərdiləşdirmə mümkün olan məhsullarda ad, tarix, mesaj və ya şəkil əlavə etmək olar.
      </p>
      <nav aria-label="Məhsul kateqoriyaları">
        <a href="/mehsullar">Bütün məhsullar</a> ·
        <a href="/mehsullar/boyunbagilar">Lazer yazılı boyunbağılar</a> ·
        <a href="/mehsullar/qolbaqlar">Lazer yazılı qolbaqlar</a> ·
        <a href="/mehsullar/tesbehler">Fərdi təsbehlər</a>
      </nav>
      ${catList ? `<h2>Kateqoriyalar</h2><ul>${catList}</ul>` : ''}
      ${audList ? `<h2>Kimə alırsan?</h2><ul>${audList}</ul>` : ''}
      <h2>Necə sifariş verilir</h2>
      <ul>
        <li>Məhsul səhifəsində fərdiləşdirmə seçimi varsa, istədiyiniz yazını və mövcud şrifti qeyd edin.</li>
        <li>Məhsulu səbətə əlavə edin — sifariş WhatsApp-a göndərilir.</li>
        <li>Ravio sifarişi təsdiqləyir və hazırlıq müddətini bildirir. İlkin beh məbləği sifariş təsdiqi zamanı dəqiqləşdirilir; qalan məbləğ məhsul təhvil verilərkən razılaşdırılmış qaydada ödənilir.</li>
      </ul>
      <h2>Çatdırılma</h2>
      <p>
        Bakı, ətraf qəsəbələr, Masazır, Xırdalan və Sumqayıta gündüz marşrutu üzrə kuryer; Bakı metrosunda əvvəlcədən razılaşdırılmış görüş. Bütün rayonlara Azərpoçt və ya Expargo kargo ilə ödənişsiz çatdırılma edilir və izləmə kodu təqdim olunur. Bakı üzrə təcili kuryer və metro çatdırılması da var: əlavə 9,90 ₼ ödənişlə sifariş 48 saat ərzində hazırlanıb çatdırılır. Rayonlara təcili çatdırılma yoxdur.
      </p>
      ${productList ? `<h2>Məhsullar</h2><ul>${productList}</ul><a href="/mehsullar">Bütün məhsullara bax</a>` : ''}
    </main>
  `;
}

/**
 * Blog siyahı səhifəsinin giriş mətni (AZ). Yazı sayı az olanda belə səhifədə JS olmadan ≥500 simvol mətn olsun deyə.
 * Mətnlər saytdakı real məlumatlardır (public/llms.txt, Haqqımızda, Çatdırılma).
 */
export function blogIntroAz() {
  return `<p>Ravio blogunda hədiyyə seçimi, fərdi lazer yazısı ilə hədiyyə hazırlamaq və yeni məhsullar haqqında yazılar dərc olunur. Aşağıda bütün yazıların siyahısı var.</p>
      <p>Ravio Bakıda fəaliyyət göstərən onlayn hədiyyə mağazasıdır. Seçilmiş modellərdə ad, tarix, mesaj və ya şəkil ilə fərdiləşdirmə mümkündür. Yazı üsulu və seçimlər məhsul səhifəsində göstərilir. Bütün Azərbaycana çatdırılma ödənişsizdir. Bakı və ətraf ərazilərə kuryer və metro ilə, rayonlara Azərpoçt və ya Expargo kargo ilə göndəriş edilir; hazırlıq müddəti məhsula görə dəyişir və sifariş zamanı bildirilir.</p>
      <p>Hədiyyə ideyaları üçün kateqoriyalara baxın: <a href="/mehsullar/qolbaqlar">lazer yazılı qolbaqlar</a>, <a href="/mehsullar/boyunbagilar">lazer yazılı boyunbağılar</a>, <a href="/mehsullar/tesbehler">fərdi təsbehlər</a> və ya <a href="/mehsullar">bütün məhsullar</a>.</p>`;
}

/** Blog siyahısı: hər yazı üçün başlıq (link) + qısa təsvir. posts: [{title, slug, excerpt}] */
export function blogListHtml(posts = [], pathFor = (p) => p) {
  const rows = (posts || [])
    .filter((p) => p && p.slug && p.title)
    .map((p) => `<li><a href="${esc(pathFor(`/blog/${p.slug}`))}">${esc(p.title)}</a>${p.excerpt ? ` — ${esc(p.excerpt)}` : ''}</li>`)
    .join('');
  return rows ? `<ul>${rows}</ul>` : '';
}

/** Mətn simvol sayı (HTML teqləri çıxılmaqla) — "JS olmadan ≥500 simvol" qaydasını yoxlamaq üçün */
export function visibleTextLength(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
}
