import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { C, F, R } from '../../tokens';
import { BlogPostSummary } from '../../types';
import { client } from '../../sanityclient';
import { BLOG_LIST_QUERY, mapBlogSummary } from '../../lib/sanityBlog';
import { toWebP } from '../../lib/image';
import { getLangFromPath, withLangPrefix } from '../../i18n/useLocalizedNav';
import { SITE_URL } from '../../constants/seo';

function readInitialBlogData(): any[] | null {
  const element = document.getElementById('ravio-blog-list-data');
  if (!element?.textContent) return null;
  try {
    const parsed = JSON.parse(element.textContent);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default function BlogListPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const lang = getLangFromPath(location.pathname);
  const initialBlogData = readInitialBlogData();
  const hasInitialPosts = Array.isArray(initialBlogData);
  const [posts, setPosts] = useState<BlogPostSummary[]>(() =>
    hasInitialPosts ? initialBlogData.map(mapBlogSummary) : [],
  );
  const [loading, setLoading] = useState(!hasInitialPosts);

  useEffect(() => {
    if (hasInitialPosts) return;
    let cancelled = false;
    client
      .fetch<any[]>(BLOG_LIST_QUERY)
      .then((raw) => {
        if (!cancelled) setPosts(raw.map(mapBlogSummary));
      })
      .catch((err) => console.error('[Sanity] Blog siyahısı yüklənmə xətası:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const blogListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: lang === 'en' ? 'Ravio Blog' : 'Ravio blog — hədiyyə ideyaları',
    itemListElement: posts.map((post, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${SITE_URL}${withLangPrefix(`/blog/${post.slug}`, lang)}`,
      name: lang === 'en' && post.titleEn ? post.titleEn : post.title,
    })),
  };

  return (
    <>
      <style>{`
        .ravio-blog-card {
          border: 1px solid ${C.border};
          border-radius: ${R.lg};
          overflow: hidden;
          background: ${C.white};
          transition: border-color .2s, box-shadow .2s, transform .2s;
          height: 100%;
          display: flex;
          flex-direction: column;
        }
        @media (hover: hover) and (pointer: fine) {
          .ravio-blog-card:hover {
            border-color: ${C.primary};
            box-shadow: 0 10px 30px rgba(0,0,0,.1);
            transform: translateY(-2px);
          }
        }
        .ravio-blog-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
          gap: 24px;
        }
      `}</style>
      <Helmet>
        <title>{t('blogListPage.meta.title')}</title>
        <meta name="description" content={t('blogListPage.meta.description')} />
        <link rel="canonical" href={`${SITE_URL}${withLangPrefix('/blog', lang)}`} />
        {posts.length > 0 && <script type="application/ld+json">{JSON.stringify(blogListSchema)}</script>}
      </Helmet>

      <div style={{ padding: '32px 24px 0', maxWidth: 1120, margin: '0 auto' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, margin: '0 0 12px', fontFamily: F.sans, color: C.black, letterSpacing: '-0.3px' }}>
          {t('blogListPage.title')}
        </h1>
        <p style={{ fontSize: 15, lineHeight: 1.8, color: '#555', maxWidth: 850, margin: '0 0 10px' }}>{t('blogListPage.intro1')}</p>
        <p style={{ fontSize: 15, lineHeight: 1.8, color: '#555', maxWidth: 850, margin: 0 }}>{t('blogListPage.intro2')}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
          <Link to={withLangPrefix('/mehsullar', lang)} style={{ padding: '9px 13px', border: `1px solid ${C.border}`, borderRadius: R.md, color: C.primary, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>{lang === 'en' ? 'All gifts' : 'Bütün hədiyyələr'}</Link>
          <Link to={withLangPrefix('/catdirilma', lang)} style={{ padding: '9px 13px', border: `1px solid ${C.border}`, borderRadius: R.md, color: C.primary, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>{lang === 'en' ? 'Delivery' : 'Çatdırılma'}</Link>
        </div>
      </div>

      <div style={{ padding: '24px 24px 56px', maxWidth: 1120, margin: '0 auto', minHeight: '100vh' }}>
        {loading ? (
          <p style={{ color: C.textSec, fontSize: 14 }}>{t('blogListPage.loading')}</p>
        ) : posts.length === 0 ? (
          <p style={{ color: C.textSec, fontSize: 14, padding: '32px 0' }}>{t('blogListPage.empty')}</p>
        ) : (
          <div className="ravio-blog-grid">
            {posts.map((post, index) => {
              const title = lang === 'en' && post.titleEn ? post.titleEn : post.title;
              const excerpt = lang === 'en' && post.excerptEn ? post.excerptEn : post.excerpt;
              const dateStr = post.publishedAt
                ? new Date(post.publishedAt).toLocaleDateString(lang === 'en' ? 'en-GB' : 'az-AZ', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : '';
              return (
                <Link
                  key={post.id}
                  to={withLangPrefix(`/blog/${post.slug}`, lang)}
                  style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
                >
                  <BlogCard imageUrl={post.coverImageUrl} title={title} excerpt={excerpt} date={dateStr} readMoreText={t('blogListPage.readMore')} priority={index === 0} />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function BlogCard({
  imageUrl,
  title,
  excerpt,
  date,
  readMoreText,
  priority,
}: {
  imageUrl: string;
  title: string;
  excerpt: string;
  date: string;
  readMoreText: string;
  priority: boolean;
}) {
  return (
    <div className="ravio-blog-card">
      <div style={{ aspectRatio: '16/10', background: C.bg, overflow: 'hidden' }}>
        {imageUrl && (
          <img
            src={toWebP(imageUrl, 560, 72)}
            alt={title}
            width={560}
            height={350}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        )}
      </div>
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', flex: 1 }}>
        {date && (
          <span style={{ fontSize: 11, fontWeight: 600, color: C.textSec, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 }}>
            {date}
          </span>
        )}
        <h2 style={{ fontSize: 16, fontWeight: 700, color: C.black, fontFamily: F.sans, margin: '0 0 8px', lineHeight: 1.35 }}>
          {title}
        </h2>
        <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.5, margin: '0 0 14px', flex: 1 }}>{excerpt}</p>
        <span style={{ fontSize: 13, fontWeight: 700, color: C.primary }}>{readMoreText}</span>
      </div>
    </div>
  );
}
