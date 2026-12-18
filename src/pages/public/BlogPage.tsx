import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { Link, useRouter } from '../../lib/router';
import { SITE_DOMAIN, updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { getSiteCopy } from '../../lib/siteDefaults';
import { playClick } from '../../lib/soundEffects';
import {
  DEFAULT_BLOG_CATEGORIES,
  formatBlogPublishDateTime,
  isBlogPostPubliclyLive,
  resolveBlogDisplayOptions,
  slugifyBlogText,
} from '../../lib/blogContent';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { Reveal } from '../../components/public/MotionPrimitives';
import type { BlogPost } from '../../types/database';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Rss,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';

type SortOption = 'newest' | 'popular' | 'featured' | 'quickest' | 'oldest';

const POSTS_PER_PAGE = 9;

const formatPostDate = (post: BlogPost, includeTime = false): string => {
  const raw = post.published_at || post.created_at;
  return formatBlogPublishDateTime(raw, includeTime);
};

export const BlogPage: React.FC = () => {
  const { path, search, params, navigate } = useRouter();
  const {
    profile,
    blogPosts,
    blogCategories,
    blogTags,
    bookmarkedPostIds,
    toggleBlogBookmark,
    siteSettings,
    cookieConsent,
    isLoading,
  } = useData();
  const siteCopy = getSiteCopy(siteSettings);

  const searchParams = useMemo(() => new URLSearchParams(search || ''), [search]);
  const initialQ = searchParams.get('q') || '';
  const initialPage = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const categorySlugParam = params.categorySlug ? decodeURIComponent(params.categorySlug).toLowerCase() : '';
  const tagSlugParam = params.tagSlug ? decodeURIComponent(params.tagSlug).toLowerCase() : '';
  const authorSlugParam = params.authorSlug ? decodeURIComponent(params.authorSlug).toLowerCase() : '';
  const isSearchRoute = path === '/blog/search';

  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [savedOnly, setSavedOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [instantCategorySlug, setInstantCategorySlug] = useState(categorySlugParam);

  useEffect(() => {
    setInstantCategorySlug(categorySlugParam);
  }, [categorySlugParam]);

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
    setCurrentPage(Math.max(1, Number(searchParams.get('page') || 1) || 1));
  }, [searchParams, path]);

  const effectiveCategorySlug = instantCategorySlug;

  const handleSelectCategory = (slug: string) => {
    playClick();
    setInstantCategorySlug(slug);
    setCurrentPage(1);
    const targetPath = slug ? `/blog/category/${slug}` : '/blog';
    if (path !== targetPath) {
      navigate(targetPath);
    }
  };

  const livePosts = useMemo(
    () => (blogPosts || []).filter((post) => isBlogPostPubliclyLive(post)),
    [blogPosts]
  );

  const allCategories = useMemo(() => {
    const base = blogCategories.length > 0 ? blogCategories : DEFAULT_BLOG_CATEGORIES;
    const map = new Map<string, { name: string; slug: string; description?: string; count: number }>();
    for (const c of base) {
      map.set(c.slug, { name: c.name, slug: c.slug, description: c.description, count: 0 });
    }
    for (const post of livePosts) {
      const catSlug = post.category_slug || slugifyBlogText(post.category || 'general', 'general');
      const existing = map.get(catSlug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(catSlug, {
          name: post.category || 'General',
          slug: catSlug,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).filter((c) => c.count > 0 || c.slug === effectiveCategorySlug);
  }, [blogCategories, livePosts, effectiveCategorySlug]);

  const activeCategoryMeta = useMemo(
    () => allCategories.find((c) => c.slug.toLowerCase() === effectiveCategorySlug) || null,
    [allCategories, effectiveCategorySlug]
  );

  const allTagList = useMemo(() => {
    const counts = new Map<string, { name: string; slug: string; count: number }>();
    for (const t of blogTags) {
      counts.set(t.slug, { name: t.name, slug: t.slug, count: 0 });
    }
    for (const post of livePosts) {
      for (const tName of post.tags || []) {
        const tSlug = slugifyBlogText(tName, 'tag');
        const prev = counts.get(tSlug);
        if (prev) prev.count += 1;
        else counts.set(tSlug, { name: tName, slug: tSlug, count: 1 });
      }
    }
    return Array.from(counts.values())
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [blogTags, livePosts]);

  const activeTagMeta = useMemo(
    () =>
      allTagList.find((t) => t.slug.toLowerCase() === tagSlugParam) ||
      (tagSlugParam ? { name: tagSlugParam.replace(/-/g, ' '), slug: tagSlugParam, count: 0 } : null),
    [allTagList, tagSlugParam]
  );

  const activeAuthorInfo = useMemo(() => {
    if (!authorSlugParam) return null;
    const matched = livePosts.find(
      (p) => slugifyBlogText(p.author_slug || p.author_name || 'anil-shrestha', 'author') === authorSlugParam
    );
    return {
      name: matched?.author_name || profile.name || 'Anil Shrestha',
      slug: authorSlugParam,
      bio: matched?.author_bio || profile.short_bio || 'Multidisciplinary graphic designer and UI/UX specialist.',
      avatar: matched?.author_avatar_url || profile.profile_image_url || '',
    };
  }, [authorSlugParam, livePosts, profile]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = livePosts.filter((post) => {
      if (effectiveCategorySlug) {
        const postCatSlug = (post.category_slug || slugifyBlogText(post.category || '', 'general')).toLowerCase();
        if (postCatSlug !== effectiveCategorySlug) return false;
      }
      if (tagSlugParam) {
        const tagSlugs = (post.tags || []).map((t) => slugifyBlogText(t, 'tag').toLowerCase());
        if (!tagSlugs.includes(tagSlugParam)) return false;
      }
      if (authorSlugParam) {
        const postAuthorSlug = slugifyBlogText(post.author_slug || post.author_name || 'anil-shrestha', 'author').toLowerCase();
        if (postAuthorSlug !== authorSlugParam) return false;
      }
      if (savedOnly && !bookmarkedPostIds.includes(post.id)) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        (post.subtitle || '').toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        (post.author_name || '').toLowerCase().includes(q) ||
        (post.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        const va = a.views_count || 0;
        const vb = b.views_count || 0;
        if (va !== vb) return vb - va;
      } else if (sortBy === 'featured') {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
      } else if (sortBy === 'quickest') {
        if ((a.reading_time || 3) !== (b.reading_time || 3)) {
          return (a.reading_time || 3) - (b.reading_time || 3);
        }
      } else if (sortBy === 'oldest') {
        const da = new Date(a.published_at || a.created_at || 0).getTime();
        const db = new Date(b.published_at || b.created_at || 0).getTime();
        return da - db;
      }
      const dateA = new Date(a.published_at || a.created_at || 0).getTime();
      const dateB = new Date(b.published_at || b.created_at || 0).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    });
  }, [
    livePosts,
    effectiveCategorySlug,
    tagSlugParam,
    authorSlugParam,
    savedOnly,
    bookmarkedPostIds,
    searchQuery,
    sortBy,
  ]);

  const isMainUnfiltered =
    !effectiveCategorySlug &&
    !tagSlugParam &&
    !authorSlugParam &&
    !isSearchRoute &&
    !searchQuery.trim() &&
    !savedOnly &&
    sortBy === 'newest' &&
    currentPage === 1;

  const spotlightPost = useMemo(() => {
    if (!isMainUnfiltered) return null;
    return filteredPosts.find((p) => p.featured) || (filteredPosts.length > 0 ? filteredPosts[0] : null);
  }, [isMainUnfiltered, filteredPosts]);

  const popularPosts = useMemo(() => {
    if (!isMainUnfiltered || livePosts.length < 3) return [];
    return [...livePosts]
      .filter((p) => p.id !== spotlightPost?.id)
      .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
      .slice(0, 3);
  }, [isMainUnfiltered, livePosts, spotlightPost]);

  const gridSource = useMemo(() => {
    if (!spotlightPost) return filteredPosts;
    return filteredPosts.filter((p) => p.id !== spotlightPost.id);
  }, [filteredPosts, spotlightPost]);

  const totalPages = Math.max(1, Math.ceil(gridSource.length / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPosts = useMemo(() => {
    const start = (safePage - 1) * POSTS_PER_PAGE;
    return gridSource.slice(start, start + POSTS_PER_PAGE);
  }, [gridSource, safePage]);

  // Dynamic SEO per archive view
  useEffect(() => {
    let pageTitle = `${siteCopy.blog_heading || 'News, Tips & Creative Tricks'} — Anil Shrestha`;
    let pageDesc =
      siteCopy.blog_subtitle ||
      'Practical branding workflows, typography insights, print pre-press checklists, and studio updates by Anil Shrestha.';
    let canonical = `${SITE_DOMAIN}/blog`;

    if (categorySlugParam && activeCategoryMeta) {
      pageTitle = `${activeCategoryMeta.name} Articles — Anil Shrestha Blog`;
      pageDesc = activeCategoryMeta.description || `Browse all ${activeCategoryMeta.name} guides and articles.`;
      canonical = `${SITE_DOMAIN}/blog/category/${categorySlugParam}`;
    } else if (tagSlugParam && activeTagMeta) {
      pageTitle = `#${activeTagMeta.name} Articles — Anil Shrestha Blog`;
      pageDesc = `Articles tagged with #${activeTagMeta.name} by Anil Shrestha.`;
      canonical = `${SITE_DOMAIN}/blog/tag/${tagSlugParam}`;
    } else if (authorSlugParam && activeAuthorInfo) {
      pageTitle = `Articles by ${activeAuthorInfo.name} — Anil Shrestha Blog`;
      pageDesc = activeAuthorInfo.bio;
      canonical = `${SITE_DOMAIN}/blog/author/${authorSlugParam}`;
    } else if (isSearchRoute) {
      pageTitle = searchQuery
        ? `Search: "${searchQuery}" — Anil Shrestha Blog`
        : 'Search Design Articles — Anil Shrestha Blog';
      canonical = `${SITE_DOMAIN}/blog/search`;
    }

    updateSEO({
      title: pageTitle,
      description: pageDesc,
      canonicalUrl: canonical,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: pageTitle,
        description: pageDesc,
        url: canonical,
      },
    });
    trackEvent('page_view', { page_path: path }, cookieConsent.analytics);
  }, [
    path,
    siteCopy.blog_heading,
    siteCopy.blog_subtitle,
    categorySlugParam,
    activeCategoryMeta,
    tagSlugParam,
    activeTagMeta,
    authorSlugParam,
    activeAuthorInfo,
    isSearchRoute,
    searchQuery,
    cookieConsent.analytics,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    setCurrentPage(1);
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/blog/search?q=${encodeURIComponent(trimmed)}`);
    } else if (isSearchRoute) {
      navigate('/blog');
    }
  };

  return (
    <div className="min-h-screen py-10 sm:py-16 md:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 sm:space-y-11 text-zinc-950 dark:text-zinc-100 text-left">
      {/* Contextual Archive Breadcrumb & Header */}
      <Reveal>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            {(categorySlugParam || tagSlugParam || authorSlugParam || isSearchRoute) && (
              <Link
                to="/blog"
                onClick={() => playClick()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Articles</span>
              </Link>
            )}

            <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
              {categorySlugParam
                ? 'Category Archive'
                : tagSlugParam
                ? 'Topic Tag'
                : authorSlugParam
                ? 'Author Archive'
                : isSearchRoute
                ? 'Article Search'
                : siteCopy.blog_eyebrow}
            </p>

            {authorSlugParam && activeAuthorInfo ? (
              <div className="flex items-start gap-4 pt-1">
                {activeAuthorInfo.avatar ? (
                  <img
                    src={activeAuthorInfo.avatar}
                    alt={activeAuthorInfo.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border border-zinc-200 dark:border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-blue-600/10 text-blue-600 dark:text-sky-400 flex items-center justify-center font-bold text-lg shrink-0">
                    {activeAuthorInfo.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5">
                  <h1 className="font-serif text-3xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight">
                    {activeAuthorInfo.name}
                  </h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                    {activeAuthorInfo.bio}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <h1 className="font-serif text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight">
                  {categorySlugParam && activeCategoryMeta
                    ? activeCategoryMeta.name
                    : tagSlugParam && activeTagMeta
                    ? `#${activeTagMeta.name}`
                    : isSearchRoute
                    ? searchQuery
                      ? `Results for "${searchQuery}"`
                      : 'Search Articles'
                    : siteCopy.blog_heading}
                </h1>
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                  {categorySlugParam && activeCategoryMeta?.description
                    ? activeCategoryMeta.description
                    : tagSlugParam
                    ? `Curated guides, notes, and case breakdowns tagged with #${activeTagMeta?.name}.`
                    : siteCopy.blog_subtitle}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/rss.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <Rss className="w-3.5 h-3.5 text-amber-500" />
              <span>RSS Feed</span>
            </a>
          </div>
        </div>
      </Reveal>

      {/* Search, Sort & Filter Toolbar */}
      {livePosts.length > 0 && (
        <div className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search tips, design news, workflows, authors, or tags..."
                aria-label="Search blog posts"
                className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm bg-white dark:bg-[#18181b] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSearchQuery('');
                    setCurrentPage(1);
                    if (isSearchRoute) navigate('/blog');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {bookmarkedPostIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSavedOnly((v) => !v);
                    setCurrentPage(1);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    savedOnly
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-[#18181b] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Saved ({bookmarkedPostIds.length})</span>
                </button>
              )}

              <select
                id="blog-sort"
                aria-label="Sort articles"
                value={sortBy}
                onChange={(e) => {
                  playClick();
                  setSortBy(e.target.value as SortOption);
                  setCurrentPage(1);
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#18181b] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <option value="newest">Latest First</option>
                <option value="popular">Most Popular</option>
                <option value="featured">Featured First</option>
                <option value="quickest">Quick Reads</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </form>

          {/* Smooth Sliding-Pill Category Filter Bar (Instant Feedback) */}
          <div className="space-y-2.5">
            <div className="w-full overflow-x-auto no-scrollbar pb-1">
              <div
                role="tablist"
                aria-label="Filter articles by category"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-100/90 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/10 w-max min-w-full sm:min-w-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!effectiveCategorySlug}
                  onClick={() => handleSelectCategory('')}
                  className={`relative z-10 min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.97] ${
                    !effectiveCategorySlug
                      ? 'text-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {!effectiveCategorySlug && (
                    <motion.span
                      layoutId="blog-active-category-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-lg bg-zinc-950 dark:bg-white shadow-xs"
                    />
                  )}
                  <span>All</span>
                  <span className="text-[11px] opacity-70 tabular-nums">{livePosts.length}</span>
                </button>
                {allCategories.map((cat) => {
                  const isActive = effectiveCategorySlug === cat.slug.toLowerCase();
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectCategory(cat.slug)}
                      className={`relative z-10 min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.97] ${
                        isActive
                          ? 'text-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="blog-active-category-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-zinc-950 dark:bg-white shadow-xs"
                        />
                      )}
                      <span>{cat.name}</span>
                      <span className="text-[11px] opacity-70 tabular-nums">{cat.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instant Filtering Feedback Strip */}
            <AnimatePresence mode="wait">
              {(effectiveCategorySlug || tagSlugParam || searchQuery.trim() || savedOnly) && (
                <motion.div
                  key={`${effectiveCategorySlug}-${tagSlugParam}-${searchQuery.trim()}-${savedOnly}`}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400 px-1"
                >
                  <span className="tabular-nums">
                    Showing <strong className="text-zinc-950 dark:text-white">{filteredPosts.length}</strong>{' '}
                    {filteredPosts.length === 1 ? 'article' : 'articles'}
                    {effectiveCategorySlug && activeCategoryMeta ? ` in ${activeCategoryMeta.name}` : ''}
                    {tagSlugParam && activeTagMeta ? ` tagged #${activeTagMeta.name}` : ''}
                    {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                    {savedOnly ? ' from saved bookmarks' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setSearchQuery('');
                      setSavedOnly(false);
                      handleSelectCategory('');
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Interactive Popular Tags */}
          {allTagList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 mr-1">
                Topics:
              </span>
              {allTagList.slice(0, 10).map((t) => (
                <Link
                  key={t.slug}
                  to={`/blog/tag/${t.slug}`}
                  onClick={() => {
                    playClick();
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                    tagSlugParam === t.slug.toLowerCase()
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-[#18181b] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10 hover:border-blue-500/40'
                  }`}
                >
                  #{t.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading / Empty / Main Blog Body */}
      {isLoading && livePosts.length === 0 ? (
        <div className="space-y-4 py-8">
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{siteCopy.empty_loading_text}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-80 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : livePosts.length === 0 ? (
        <SpotlightCard className="p-10 sm:p-14 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 mx-auto flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
            {siteCopy.empty_stay_tuned_blog}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            New design notes, creative guides, and studio updates are on the way. Feel free to explore featured portfolio work in the meantime.
          </p>
        </SpotlightCard>
      ) : filteredPosts.length === 0 ? (
        <SpotlightCard className="p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">No matching articles found</h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Try clearing your search term or switching back to all articles.
          </p>
          <button
            type="button"
            onClick={() => {
              playClick();
              setSearchQuery('');
              setSavedOnly(false);
              setCurrentPage(1);
              navigate('/blog');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            View All Articles
          </button>
        </SpotlightCard>
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {/* Featured Article Showcase */}
          {spotlightPost && (() => {
            const spotOpts = resolveBlogDisplayOptions(spotlightPost);
            return (
              <Reveal>
                <SpotlightCard className="overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    {spotOpts.show_cover_image && (
                      <Link
                        to={`/blog/${spotlightPost.slug}`}
                        onClick={() => playClick()}
                        className="lg:col-span-6 block aspect-[16/10] lg:aspect-auto lg:min-h-[340px] bg-zinc-100 dark:bg-zinc-900 overflow-hidden"
                      >
                        {spotlightPost.cover_image_url ? (
                          <img
                            src={spotlightPost.cover_image_url}
                            alt={spotlightPost.alt_text || spotlightPost.title}
                            decoding="async"
                            referrerPolicy="no-referrer"
                            style={{ objectPosition: spotlightPost.cover_focal_point || '50% 50%' }}
                            className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center gap-2 text-zinc-400 bg-gradient-to-br from-blue-600/10 via-sky-500/5 to-transparent">
                            <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400" />
                            <span className="text-xs font-mono uppercase tracking-wider">{spotlightPost.category}</span>
                          </div>
                        )}
                      </Link>
                    )}

                    <div className={`${spotOpts.show_cover_image ? 'lg:col-span-6' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between gap-5`}>
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                          <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                            <Sparkles className="w-3.5 h-3.5" />
                            {spotlightPost.featured ? 'Featured Guide' : 'Latest Article'}
                          </span>
                          <span>·</span>
                          <Link
                            to={`/blog/category/${spotlightPost.category_slug || slugifyBlogText(spotlightPost.category)}`}
                            className="hover:text-zinc-950 dark:hover:text-white transition-colors"
                          >
                            {spotlightPost.category}
                          </Link>
                        </div>

                        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white tracking-tight leading-snug">
                          <Link
                            to={`/blog/${spotlightPost.slug}`}
                            onClick={() => playClick()}
                            className="hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                          >
                            {spotlightPost.title}
                          </Link>
                        </h2>

                        {spotOpts.show_excerpt && (
                          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                            {spotlightPost.subtitle || spotlightPost.excerpt}
                          </p>
                        )}

                        {spotOpts.show_tags && spotlightPost.tags && spotlightPost.tags.length > 0 && (
                          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                            {spotlightPost.tags.slice(0, 4).map((t, i) => (
                              <React.Fragment key={t}>
                                {i > 0 && ' · '}
                                <Link
                                  to={`/blog/tag/${slugifyBlogText(t, 'tag')}`}
                                  className="hover:text-blue-600 dark:hover:text-sky-400"
                                >
                                  #{t}
                                </Link>
                              </React.Fragment>
                            ))}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-100 dark:border-white/10">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                          {spotOpts.show_author && (
                            <Link
                              to={`/blog/author/${slugifyBlogText(spotlightPost.author_slug || spotlightPost.author_name || 'anil-shrestha', 'author')}`}
                              className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white"
                            >
                              <User className="w-3.5 h-3.5" />
                              {spotlightPost.author_name || 'Anil Shrestha'}
                            </Link>
                          )}
                          {spotOpts.show_author && (spotOpts.show_published_date || spotOpts.show_read_time) && (
                            <span>·</span>
                          )}
                          {spotOpts.show_published_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatPostDate(spotlightPost, spotOpts.show_publish_time)}
                            </span>
                          )}
                          {spotOpts.show_published_date && spotOpts.show_read_time && <span>·</span>}
                          {spotOpts.show_read_time && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {spotlightPost.reading_time || 3} min
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {spotOpts.show_bookmark && (
                            <button
                              type="button"
                              onClick={() => toggleBlogBookmark(spotlightPost.id)}
                              aria-label="Bookmark article"
                              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                                bookmarkedPostIds.includes(spotlightPost.id)
                                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500/40 text-blue-600 dark:text-sky-400'
                                  : 'border-zinc-200 dark:border-white/10 text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                              }`}
                            >
                              <Bookmark className="w-4 h-4" />
                            </button>
                          )}
                          <Link
                            to={`/blog/${spotlightPost.slug}`}
                            onClick={() => playClick()}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <span>Read Article</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </SpotlightCard>
              </Reveal>
            );
          })()}

          {/* Popular Articles Strip */}
          {popularPosts.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest font-bold text-zinc-500 dark:text-zinc-400">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>Popular Reading</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {popularPosts.map((pop, i) => {
                  const popOpts = resolveBlogDisplayOptions(pop);
                  return (
                    <Link
                      key={pop.id}
                      to={`/blog/${pop.slug}`}
                      onClick={() => playClick()}
                      className="p-4 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 hover:border-blue-500/40 transition-colors flex items-start gap-3 group"
                    >
                      <span className="font-mono text-xs font-bold text-zinc-400 pt-0.5 tabular-nums">
                        0{i + 1}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-sky-400">
                          {pop.category}
                          {popOpts.show_read_time ? ` · ${pop.reading_time || 3} min` : ''}
                        </p>
                        <h3 className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                          {pop.title}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Main Articles Grid */}
          {paginatedPosts.length > 0 && (
            <section className="space-y-6">
              {spotlightPost && (
                <div className="flex items-center justify-between border-b border-zinc-200 dark:border-white/10 pb-3">
                  <h2 className="text-sm font-mono uppercase tracking-widest font-bold text-zinc-500 dark:text-zinc-400">
                    Latest Articles
                  </h2>
                  <span className="text-xs font-mono text-zinc-400 tabular-nums">
                    Showing {paginatedPosts.length} of {gridSource.length}
                  </span>
                </div>
              )}

              <motion.div
                layout
                key={`${effectiveCategorySlug}-${tagSlugParam}-${sortBy}-${savedOnly}-${safePage}`}
                initial={{ opacity: 0.4, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {paginatedPosts.map((post, idx) => {
                  const isSaved = bookmarkedPostIds.includes(post.id);
                  const opts = resolveBlogDisplayOptions(post);
                  return (
                    <motion.div
                      layout
                      key={post.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.26, delay: Math.min(idx * 0.035, 0.2) }}
                    >
                    <SpotlightCard className="group flex flex-col justify-between h-full">
                      <div>
                        {opts.show_cover_image && (
                          <Link
                            to={`/blog/${post.slug}`}
                            onClick={() => playClick()}
                            className="block aspect-[16/10] overflow-hidden bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-white/10"
                          >
                            {post.cover_image_url ? (
                              <img
                                src={post.cover_image_url}
                                alt={post.alt_text || post.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                style={{ objectPosition: post.cover_focal_point || '50% 50%' }}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-zinc-400 bg-gradient-to-br from-blue-600/10 to-transparent">
                                <BookOpen className="w-6 h-6 text-blue-600 dark:text-sky-400" />
                                <span className="text-[11px] font-mono uppercase tracking-wider">{post.category}</span>
                              </div>
                            )}
                          </Link>
                        )}

                        <div className="p-5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                            <Link
                              to={`/blog/category/${post.category_slug || slugifyBlogText(post.category)}`}
                              className="text-blue-600 dark:text-sky-400 font-semibold uppercase tracking-wider truncate hover:underline"
                            >
                              {post.category}
                            </Link>
                            {opts.show_read_time && (
                              <span className="shrink-0 tabular-nums">{post.reading_time || 3} min read</span>
                            )}
                          </div>

                          <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                            <Link to={`/blog/${post.slug}`} onClick={() => playClick()}>
                              {post.title}
                            </Link>
                          </h3>

                          {opts.show_excerpt && (
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                              {post.subtitle || post.excerpt}
                            </p>
                          )}

                          {opts.show_tags && post.tags && post.tags.length > 0 && (
                            <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate pt-0.5">
                              {post.tags.slice(0, 3).map((tag, idx) => (
                                <React.Fragment key={tag}>
                                  {idx > 0 && ' · '}
                                  <Link
                                    to={`/blog/tag/${slugifyBlogText(tag, 'tag')}`}
                                    className="hover:text-blue-600 dark:hover:text-sky-400"
                                  >
                                    #{tag}
                                  </Link>
                                </React.Fragment>
                              ))}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-4 pt-3 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-500 dark:text-zinc-400 font-mono truncate">
                          {opts.show_published_date
                            ? formatPostDate(post, opts.show_publish_time)
                            : opts.show_author
                            ? post.author_name || 'Anil Shrestha'
                            : ''}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {opts.show_bookmark && (
                            <button
                              type="button"
                              onClick={() => toggleBlogBookmark(post.id)}
                              aria-label="Bookmark article"
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isSaved
                                  ? 'text-blue-600 dark:text-sky-400'
                                  : 'text-zinc-400 hover:text-zinc-800 dark:hover:text-white'
                              }`}
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <Link
                            to={`/blog/${post.slug}`}
                            onClick={() => playClick()}
                            className="min-h-[38px] px-2 -mr-2 rounded-lg inline-flex items-center gap-1 font-bold text-blue-600 dark:text-sky-400 hover:underline shrink-0"
                          >
                            <span>Read</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </SpotlightCard>
                    </motion.div>
                  );
                })}
              </motion.div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <nav
                  aria-label="Blog pagination"
                  className="pt-6 flex items-center justify-center gap-2 flex-wrap"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      playClick();
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#18181b] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalPages }).map((_, i) => {
                    const pageNum = i + 1;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => {
                          playClick();
                          setCurrentPage(pageNum);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`min-w-[40px] min-h-[40px] rounded-xl text-xs font-bold tabular-nums cursor-pointer border transition-colors ${
                          safePage === pageNum
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-[#18181b] border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      playClick();
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#18181b] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </nav>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
