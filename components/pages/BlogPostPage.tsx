import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PortableText, PortableTextComponents } from '@portabletext/react';
import { C, F } from '../../tokens';
import { BlogPostDetail } from '../../types';
import { client } from '../../sanityclient';
import { BLOG_POST_QUERY, mapBlogDetail } from '../../lib/sanityBlog';
import { toWebP } from '../../lib/image';
import { getLangFromPath, withLangPrefix } from '../../i18n/useLocalizedNav';
import { SITE_URL, OG_IMAGE } from '../../constants/seo';

const relatedLinksBySlug: Record<string, { path: string; az: string; en: string }[]> = {
  'ad-gunune-ne-hediyye-almaq-olar': [
    { path: '/mehsullar/saatlar', az: 'Saatlar', en: 'Watches' },
    { path: '/mehsullar/qolbaqlar', az: 'Qolbaqlar', en: 'Bracelets' },
    { path: '/mehsullar/dest-hediyyeler', az: 'Hədiyyə dəstləri', en: 'Gift sets' },
  ],
  'qolbaga-ne-yazdirmaq-olar': [
    { path: '/mehsullar/qolbaqlar', az: 'Qolbaqlar', en: 'Bracelets' },
    { path: '/mehsullar/boyunbagilar', az: 'Boyunbağılar', en: 'Necklaces' },
    { path: '/mehsullar/tesbehler', az: 'Təsbehlər', en: 'Prayer beads' },
  ],
  'sevgiliye-ne-hediyye-almaq-olar': [
    { path: '/mehsullar/qolbaqlar', az: 'Cüt qolbaqlar', en: 'Couple bracelets' },
    { path: '/mehsullar/boyunbagilar', az: 'Boyunbağılar', en: 'Necklaces' },
    { path: '/mehsullar/dest-hediyyeler', az: 'Hədiyyə dəstləri', en: 'Gift sets' },
  ],
  'telebeler-ucun-hediyye-metro-catdirilma': [
    { path: '/mehsullar/breloklar', az: 'Breloklar', en: 'Keychains' },
    { path: '/mehsullar/qolbaqlar', az: 'Qolbaqlar', en: 'Bracelets' },
    { path: '/mehsullar/diger-hediyyeler', az: 'Digər hədiyyələr', en: 'Other gifts' },
  ],
};

const portableTextComponents: PortableTextComponents = {
  block: {
    h2: ({ children }) => (
      <h2 style={{ fontSize: 22, fontWeight: 800, color: C.black, fontFamily: F.sans, margin: '32px 0 12px' }}>{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 style={{ fontSize: 18, fontWeight: 700, color: C.black, fontFamily: F.sans, margin: '26px 0 10px' }}>{children}</h3>
    ),
    normal: ({ children }) => (
      <p style={{ fontSize: 16, lineHeight: 1.8, color: '#333333', fontFamily: F.sans, margin: '0 0 18px' }}>{children}</p>
    ),
    blockquote: ({ children }) => (
      <blockquote
        style={{
          borderLeft: `3px solid ${C.primary}`,
          margin: '20px 0',
          padding: '4px 0 4px 18px',
          fontSize: 16,
          fontStyle: 'italic',
          color: '#444444',
        }}
      >
        {children}
      </blockquote>
    ),
  },
  list: {
    bullet: ({ children }) => <ul style={{ margin: '0 0 18px', paddingLeft: 22, color: '#333333', fontSize: 16, lineHeight: 1.8 }}>{children}</ul>,
    number: ({ children }) => <ol style={{ margin: '0 0 18px', paddingLeft: 22, color: '#333333', fontSize: 16, lineHeight: 1.8 }}>{children}</ol>,
  },
  marks: {
    link: ({ children, value }) => (
      <a href={value?.href} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, textDecoration: 'underline' }}>
        {children}
      </a>
    ),
    strong: ({ children }) => <strong style={{ fontWeight: 700 }}>{children}</strong>,
  },
  types: {
    image: ({ value }) => {
      const url = value?.asset?.url;
      if (!url) return null;
      return (
        <img
          src={toWebP(url, 900, 78)}
          alt={value?.alt || ''}
          width={900}
          height={600}
          loading="lazy"
          decoding="async"
          style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', borderRadius: 12, margin: '24px 0', display: 'block' }}
        />
      );
    },
  },
};

function readInitialBlogPost(): any | null {
  const element = document.getElementById('ravio-blog-post-data');
  if (!element?.textContent) return null;
  try {
    return JSON.parse(element.textContent);
  } catch {
    return null;
  }
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { t } = useTranslation();
  const lang = getLangFromPath(location.pathname);
  const initialPostData = readInitialBlogPost();
  const initialPost = initialPostData?.slug === slug ? mapBlogDetail(initialPostData) : null;

  const [post, setPost] = useState<BlogPostDetail | null>(() => initialPost);
  const [loading, setLoading] = useState(() => !initialPost);

  useEffect(() => {
    if (!slug) return;
    if (initialPostData?.slug === slug) {
      setPost(mapBlogDetail(initialPostData));
      setLoading(false);
      return;
    }
    setLoading(true);
    setPost(null);
    let cancelled = false;
    client
      .fetch<any>(BLOG_POST_QUERY, { slug })
      .then((raw) => {
        if (!cancelled) setPost(raw ? mapBlogDetail(raw) : null);
      })
      .catch((err) => console.error('[Sanity] Blog yazısı yüklənmə xətası:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return <div style={{ padding: '64px 24px', textAlign: 'center' as const, color: C.textSec, minHeight: '100vh' }}>{t('blogListPage.loading')}</div>;
  }

  if (!post) {
    return (
      <div style={{ padding: '64px 24px', maxWidth: 640, margin: '0 auto', textAlign: 'center' as const }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px', fontFamily: F.sans, color: C.black }}>
          {t('blogPostPage.notFoundTitle')}
        </h1>
        <p style={{ color: C.textSec, margin: '0 0 20px', fontSize: 14 }}>{t('blogPostPage.notFoundText')}</p>
        <Link
          to={withLangPrefix('/blog', lang)}
          style={{
            display: 'inline-block', padding: '11px 22px', background: C.primary, color: C.white,
            borderRadius: 8, fontSize: 13, fontWeight: 700, fontFamily: F.sans, textDecoration: 'none',
          }}
        >
          {t('blogPostPage.notFoundCta')}
        </Link>
      </div>
    );
  }

  const title = lang === 'en' && post.titleEn ? post.titleEn : post.title;
  const excerpt = lang === 'en' && post.excerptEn ? post.excerptEn : post.excerpt;
  const body = lang === 'en' && post.bodyEn && post.bodyEn.length > 0 ? post.bodyEn : post.body;
  const metaTitle = post.seoTitle || `${title} | Ravio Blog`;
  const metaDescription = post.seoDescription || excerpt;
  const canonicalUrl = `${SITE_URL}/blog/${post.slug}`;
  const dateStr = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString(lang === 'en' ? 'en-GB' : 'az-AZ', { year: 'numeric', month: 'long', day: 'numeric' })
    : '';

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description: metaDescription,
    image: post.coverImageUrl || OG_IMAGE,
    datePublished: post.publishedAt,
    author: { '@type': 'Organization', name: 'Ravio' },
    publisher: { '@type': 'Organization', name: 'Ravio', logo: { '@type': 'ImageObject', url: OG_IMAGE } },
    mainEntityOfPage: canonicalUrl,
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: lang === 'en' ? 'Home' : 'Ana səhifə', item: `${SITE_URL}${withLangPrefix('/', lang)}` },
      { '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Blog' : 'Blog', item: `${SITE_URL}${withLangPrefix('/blog', lang)}` },
      { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl },
    ],
  };

  // EN nüsxə AZ yazının dublikatıdır (canonical AZ-ə baxır) — yalnız o indekslənmir.
  // AZ yazılar MÜTLƏQ indekslənməlidir (əvvəl noindex bütün yazılara şərtsiz qoyulmuşdu).
  const noindexThisCopy = lang === 'en';
  const relatedLinks = [
    ...(relatedLinksBySlug[post.slug] || []),
    { path: '/mehsullar', az: 'Bütün hədiyyələr', en: 'All gifts' },
    { path: '/catdirilma', az: 'Çatdırılma', en: 'Delivery' },
  ];

  return (
    <>
      <Helmet>
        <title>{metaTitle}</title>
        {noindexThisCopy && <meta name="robots" content="noindex, follow" />}
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        {post.coverImageUrl && <meta property="og:image" content={post.coverImageUrl} />}
        <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Helmet>

      <article style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px 64px' }}>
        <Link
          to={withLangPrefix('/blog', lang)}
          style={{ fontSize: 13, fontWeight: 600, color: C.textSec, textDecoration: 'none', display: 'inline-block', marginBottom: 20 }}
        >
          {t('blogPostPage.backToBlog')}
        </Link>

        {dateStr && (
          <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.textMuted, letterSpacing: 0.5, textTransform: 'uppercase' as const, marginBottom: 10 }}>
            {dateStr}
          </span>
        )}
        <h1 style={{ fontSize: 'clamp(24px,4vw,36px)', fontWeight: 800, color: C.black, fontFamily: F.sans, margin: '0 0 24px', lineHeight: 1.25 }}>
          {title}
        </h1>

        {post.coverImageUrl && (
          <img
            src={toWebP(post.coverImageUrl, 1000, 78)}
            alt={title}
            width={1000}
            height={667}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', borderRadius: 14, marginBottom: 28, display: 'block' }}
          />
        )}

        <div>
          <PortableText value={body} components={portableTextComponents} />
        </div>

        {relatedLinks.length > 0 && (
          <section
            aria-label={lang === 'en' ? 'Related gift categories' : 'Əlaqəli hədiyyə kateqoriyaları'}
            style={{ borderTop: '1px solid #EDEBE7', marginTop: 36, paddingTop: 24 }}
          >
            <h2 style={{ fontSize: 20, fontWeight: 800, color: C.black, fontFamily: F.sans, margin: '0 0 14px' }}>
              {lang === 'en' ? 'Explore related gift categories' : 'Uyğun hədiyyələrə baxın'}
            </h2>
            <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 10, listStyle: 'none', margin: 0, padding: 0 }}>
              {relatedLinks.map((item) => (
                <li key={item.path}>
                  <Link
                    to={withLangPrefix(item.path, lang)}
                    style={{
                      display: 'inline-block',
                      padding: '9px 13px',
                      border: '1px solid #EDEBE7',
                      borderRadius: 9,
                      color: C.primary,
                      fontSize: 14,
                      fontWeight: 700,
                      fontFamily: F.sans,
                      textDecoration: 'none',
                    }}
                  >
                    {lang === 'en' ? item.en : item.az}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </>
  );
}
