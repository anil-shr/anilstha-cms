import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { useData } from '../../context/DataContext';
import { Link, useRouter } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { getSiteCopy } from '../../lib/siteDefaults';
import { playClick } from '../../lib/soundEffects';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import {
  MarkdownArticleRenderer,
  extractArticleHeadings,
} from '../../components/public/MarkdownArticleRenderer';
import { BlogPost } from '../../types/database';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  List,
  Share2,
  Tag,
  User,
} from 'lucide-react';

const formatFullDate = (post: BlogPost): string => {
  const raw = post.published_at || post.created_at;
  if (!raw) return 'Recently published';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Recently published';
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const BlogPostDetailPage: React.FC = () => {
  const { params } = useRouter();
  const { blogPosts, siteSettings, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);

  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const articleRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: articleRef,
    offset: ['start start', 'end end'],
  });
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const slug = (params.slug || '').trim().toLowerCase();

  const publishedPosts = useMemo(
    () => (blogPosts || []).filter((p) => p.published),
    [blogPosts]
  );

  const post = useMemo(
    () => publishedPosts.find((p) => p.slug.toLowerCase() === slug) || null,
    [publishedPosts, slug]
  );

  const headings = useMemo(
    () => (post ? extractArticleHeadings(post.content) : []),
    [post]
  );

  const relatedPosts = useMemo(() => {
    if (!post) return [];
    const others = publishedPosts.filter((p) => p.id !== post.id);
    const sameCategory = others.filter((p) => p.category === post.category);
    const remaining = others.filter((p) => p.category !== post.category);
    return [...sameCategory, ...remaining].slice(0, 3);
  }, [post, publishedPosts]);

  useEffect(() => {
    if (!post) return;
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://anilshrestha11.com.np';
    const canonicalUrl = `${origin}/blog/${post.slug}`;
    updateSEO({
      title: post.seo_title || `${post.title} — Anil Shrestha Blog`,
      description: post.seo_description || post.excerpt,
      canonicalUrl,
      ogType: 'article',
      ogImage: post.og_image_url || post.cover_image_url || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        image: post.cover_image_url || undefined,
        author: {
          '@type': 'Person',
          name: post.author_name || 'Anil Shrestha',
        },
        datePublished: post.published_at || post.created_at,
        dateModified: post.updated_at || post.published_at || post.created_at,
        mainEntityOfPage: canonicalUrl,
      },
    });
    trackEvent('page_view', { page_path: `/blog/${post.slug}` }, cookieConsent.analytics);
  }, [post, cookieConsent.analytics]);

  const handleCopyShare = async () => {
    playClick();
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.share && post) {
      try {
        await navigator.share({
          title: post.title,
          text: post.excerpt,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share
      }
    }
    if (url) {
      await navigator.clipboard?.writeText(url).catch(() => {});
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  if (isLoading && !post) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6 text-left">
        <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
          {siteCopy.empty_loading_text}
        </p>
        <div className="h-10 w-3/4 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
        <div className="aspect-[16/9] rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-[70vh] py-16 px-4 sm:px-6 lg:px-8 max-w-2xl mx-auto flex items-center justify-center text-center">
        <SpotlightCard className="p-8 sm:p-10 space-y-4 w-full">
          <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
            Article Not Found
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            This post may be an unpublished draft or its link changed.
          </p>
          <Link
            to="/blog"
            onClick={() => playClick()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Blog</span>
          </Link>
        </SpotlightCard>
      </div>
    );
  }

  return (
    <article
      ref={articleRef}
      className="min-h-screen py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto text-left text-zinc-950 dark:text-zinc-100"
    >
      {/* Top Reading Progress Indicator */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 origin-left z-50 pointer-events-none"
      />

      {/* Breadcrumb & Share Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
        <Link
          to="/blog"
          onClick={() => playClick()}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Articles</span>
        </Link>

        <button
          type="button"
          onClick={handleCopyShare}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Link Copied</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Share Article</span>
            </>
          )}
        </button>
      </div>

      {/* Article Header */}
      <header className="max-w-3xl space-y-4 mb-8 sm:mb-10">
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-zinc-500 dark:text-zinc-400">
          <span className="font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
            {post.category}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatFullDate(post)}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {post.reading_time || 3} min read
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5" />
            {post.author_name || 'Anil Shrestha'}
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-[1.15]">
          {post.title}
        </h1>

        <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
          {post.excerpt}
        </p>
      </header>

      {/* Cover Image */}
      {post.cover_image_url && (
        <div className="mb-8 sm:mb-12 rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 aspect-[16/9] max-h-[520px] w-full">
          <img
            src={post.cover_image_url}
            alt={post.alt_text || post.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Main Content + Table of Contents Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Mobile Collapsible TOC */}
        {headings.length > 1 && (
          <div className="lg:hidden rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                playClick();
                setMobileTocOpen((prev) => !prev);
              }}
              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 cursor-pointer"
              aria-expanded={mobileTocOpen}
            >
              <span className="inline-flex items-center gap-2">
                <List className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                In This Article ({headings.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileTocOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileTocOpen && (
              <nav className="px-4 pb-4 pt-1 border-t border-zinc-100 dark:border-white/10 space-y-1.5">
                {headings.map((h) => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    onClick={() => setMobileTocOpen(false)}
                    className={`block py-1.5 text-xs hover:text-blue-600 dark:hover:text-sky-400 transition-colors ${
                      h.level === 3
                        ? 'pl-4 text-zinc-500 dark:text-zinc-400'
                        : 'font-semibold text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            )}
          </div>
        )}

        {/* Article Prose */}
        <div
          className={
            headings.length > 1 ? 'lg:col-span-8 min-w-0' : 'lg:col-span-10 lg:col-start-2 min-w-0'
          }
        >
          <div className="bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 rounded-2xl p-5 sm:p-8 lg:p-10 shadow-xs">
            <MarkdownArticleRenderer content={post.content} />

            {/* Tags Footer */}
            {post.tags && post.tags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-1">
                  Tags:
                </span>
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/10"
                  >
                    <Tag className="w-3 h-3 text-blue-600 dark:text-sky-400" />
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Sticky TOC Sidebar */}
        {headings.length > 1 && (
          <aside className="hidden lg:block lg:col-span-4 sticky top-24">
            <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/10 pb-3">
                <List className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Table of Contents</span>
              </div>
              <nav className="space-y-1.5" aria-label="Article sections">
                {headings.map((h) => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    className={`block py-1 text-xs leading-snug hover:text-blue-600 dark:hover:text-sky-400 transition-colors ${
                      h.level === 3
                        ? 'pl-3.5 text-zinc-500 dark:text-zinc-400'
                        : 'font-semibold text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            </div>
          </aside>
        )}
      </div>

      {/* Related Articles */}
      {relatedPosts.length > 0 && (
        <section className="mt-14 sm:mt-16 pt-10 border-t border-zinc-200 dark:border-white/10 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
                Continue Reading
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white mt-1">
                More News, Tips &amp; Tricks
              </h2>
            </div>
            <Link
              to="/blog"
              onClick={() => playClick()}
              className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>All Posts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {relatedPosts.map((rel) => (
              <SpotlightCard key={rel.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase">
                      {rel.category}
                    </span>
                    <span>{rel.reading_time || 3} min</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white leading-snug">
                    <Link
                      to={`/blog/${rel.slug}`}
                      onClick={() => playClick()}
                      className="hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                    >
                      {rel.title}
                    </Link>
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {rel.excerpt}
                  </p>
                </div>
                <Link
                  to={`/blog/${rel.slug}`}
                  onClick={() => playClick()}
                  className="text-xs font-bold text-blue-600 dark:text-sky-400 inline-flex items-center gap-1 hover:underline"
                >
                  <span>Read Article</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </SpotlightCard>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
