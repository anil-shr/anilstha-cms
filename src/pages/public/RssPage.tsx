import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { SITE_DOMAIN } from '../../lib/seo';
import { isBlogPostPubliclyLive } from '../../lib/blogContent';
import { Check, Copy, Rss } from 'lucide-react';

export const RssPage: React.FC = () => {
  const { blogPosts } = useData();
  const [copied, setCopied] = useState(false);

  const escapeXml = (str: string) =>
    String(str || '').replace(/[<>&'"]/g, (ch) =>
      ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === "'" ? '&apos;' : '&quot;'
    );

  const liveBlogs = (blogPosts || [])
    .filter((b) => isBlogPostPubliclyLive(b) && b.slug)
    .sort((a, b) => {
      const da = new Date(a.published_at || a.created_at || 0).getTime();
      const db = new Date(b.published_at || b.created_at || 0).getTime();
      return db - da;
    })
    .slice(0, 50);

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Anil Shrestha — Design Journal, Tips &amp; Updates</title>
    <link>${SITE_DOMAIN}/blog</link>
    <description>Practical branding workflows, typography insights, print pre-press checklists, and creative updates by Anil Shrestha.</description>
    <language>en-us</language>
    <atom:link href="${SITE_DOMAIN}/rss.xml" rel="self" type="application/rss+xml" />
${liveBlogs
  .map(
    (b) => `    <item>
      <title>${escapeXml(b.title)}</title>
      <link>${SITE_DOMAIN}/blog/${escapeXml(b.slug)}</link>
      <guid isPermaLink="true">${SITE_DOMAIN}/blog/${escapeXml(b.slug)}</guid>
      <pubDate>${new Date(b.published_at || b.created_at || Date.now()).toUTCString()}</pubDate>
      <category>${escapeXml(b.category)}</category>
      <description>${escapeXml(b.excerpt || b.subtitle || b.title)}</description>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>`;

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(rssXml).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen p-6 sm:p-8 bg-[#fafafa] dark:bg-[#111113] text-zinc-900 dark:text-zinc-200 font-mono text-xs overflow-x-auto text-left">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="pb-4 border-b border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
            <Rss className="w-4 h-4 text-amber-500" />
            Generated RSS 2.0 Feed — {SITE_DOMAIN}/rss.xml ({liveBlogs.length} articles)
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied XML' : 'Copy RSS XML'}</span>
          </button>
        </div>
        <pre className="whitespace-pre leading-relaxed select-all bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-5 rounded-xl overflow-x-auto">
          {rssXml}
        </pre>
      </div>
    </div>
  );
};
