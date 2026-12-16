import React from 'react';
import { useData } from '../../context/DataContext';
import { SITE_DOMAIN } from '../../lib/seo';
import { isBlogPostPubliclyLive, slugifyBlogText } from '../../lib/blogContent';
import { getArcadeToolSlug, getArcadeTools } from '../../lib/siteDefaults';

export const SitemapPage: React.FC = () => {
  const { projects, blogPosts, siteSettings } = useData();
  const baseUrl = SITE_DOMAIN;
  const todayDate = new Date().toISOString().split('T')[0];

  const escapeXml = (str: string) =>
    String(str || '').replace(/[<>&'"]/g, (ch) =>
      ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === "'" ? '&apos;' : '&quot;'
    );

  const publishedProjects = projects.filter((p) => p.published && p.slug);
  const publishedBlogs = (blogPosts || []).filter((b) => isBlogPostPubliclyLive(b) && b.slug);

  const staticRoutes = [
    { url: `${baseUrl}/`, priority: '1.0', changefreq: 'weekly' },
    { url: `${baseUrl}/work`, priority: '0.9', changefreq: 'weekly' },
    { url: `${baseUrl}/blog`, priority: '0.9', changefreq: 'weekly' },
    { url: `${baseUrl}/blog/search`, priority: '0.5', changefreq: 'weekly' },
    { url: `${baseUrl}/about`, priority: '0.8', changefreq: 'monthly' },
    { url: `${baseUrl}/services`, priority: '0.8', changefreq: 'monthly' },
    { url: `${baseUrl}/skills`, priority: '0.8', changefreq: 'monthly' },
    { url: `${baseUrl}/resume`, priority: '0.8', changefreq: 'monthly' },
    { url: `${baseUrl}/arcade`, priority: '0.7', changefreq: 'weekly' },
    { url: `${baseUrl}/contact`, priority: '0.7', changefreq: 'monthly' },
    { url: `${baseUrl}/privacy`, priority: '0.3', changefreq: 'yearly' },
    { url: `${baseUrl}/terms`, priority: '0.3', changefreq: 'yearly' },
    { url: `${baseUrl}/cookies`, priority: '0.3', changefreq: 'yearly' },
  ];

  const projectRoutes = publishedProjects.map((p) => ({
    url: `${baseUrl}/work/${p.slug}`,
    priority: '0.8',
    changefreq: 'monthly',
    lastmod: p.updated_at ? p.updated_at.split('T')[0] : todayDate,
  }));

  const blogRoutes = publishedBlogs.map((b) => ({
    url: `${baseUrl}/blog/${b.slug}`,
    priority: '0.7',
    changefreq: 'weekly',
    lastmod: (b.updated_at || b.published_at || todayDate).split('T')[0],
  }));

  const categorySlugs = Array.from(
    new Set(publishedBlogs.map((b) => b.category_slug || slugifyBlogText(b.category, 'general')))
  );
  const tagSlugs = Array.from(
    new Set(publishedBlogs.flatMap((b) => (b.tags || []).map((t) => slugifyBlogText(t, 'tag'))))
  );
  const authorSlugs = Array.from(
    new Set(publishedBlogs.map((b) => slugifyBlogText(b.author_slug || b.author_name || 'anil-shrestha', 'author')))
  );

  const taxonomyRoutes = [
    ...categorySlugs.map((slug) => ({
      url: `${baseUrl}/blog/category/${slug}`,
      priority: '0.6',
      changefreq: 'weekly',
      lastmod: todayDate,
    })),
    ...tagSlugs.map((slug) => ({
      url: `${baseUrl}/blog/tag/${slug}`,
      priority: '0.5',
      changefreq: 'weekly',
      lastmod: todayDate,
    })),
    ...authorSlugs.map((slug) => ({
      url: `${baseUrl}/blog/author/${slug}`,
      priority: '0.6',
      changefreq: 'monthly',
      lastmod: todayDate,
    })),
  ];

  const enabledArcadeTools = getArcadeTools(siteSettings).filter((t) => t.enabled);
  const arcadeToolRoutes = enabledArcadeTools.map((tool) => ({
    url: `${baseUrl}/arcade/${getArcadeToolSlug(tool, enabledArcadeTools)}`,
    priority: '0.65',
    changefreq: 'weekly',
    lastmod: todayDate,
  }));

  const dynamicRoutes = [...projectRoutes, ...blogRoutes, ...taxonomyRoutes, ...arcadeToolRoutes];

  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.url)}</loc>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${dynamicRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.url)}</loc>
    <lastmod>${escapeXml(r.lastmod)}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return (
    <div className="min-h-screen p-6 sm:p-8 bg-[#fafafa] dark:bg-[#111113] text-zinc-900 dark:text-zinc-200 font-mono text-xs overflow-x-auto text-left">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="pb-4 border-b border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-zinc-500 dark:text-zinc-400">
          <span>Generated sitemap.xml — {SITE_DOMAIN}</span>
          <span className="tabular-nums">
            {staticRoutes.length + dynamicRoutes.length} live URLs
          </span>
        </div>
        <pre className="whitespace-pre leading-relaxed select-all bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-5 rounded-xl overflow-x-auto">
          {xmlContent}
        </pre>
      </div>
    </div>
  );
};
