import React, { useEffect, useMemo, useState } from 'react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { getSiteCopy } from '../../lib/siteDefaults';
import { playClick } from '../../lib/soundEffects';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { Reveal } from '../../components/public/MotionPrimitives';
import { BlogPost } from '../../types/database';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';

type SortOption = 'newest' | 'featured' | 'quickest';

const formatPostDate = (post: BlogPost): string => {
  const raw = post.published_at || post.created_at;
  if (!raw) return 'Recently';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const BlogPage: React.FC = () => {
  const { blogPosts, siteSettings, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  useEffect(() => {
    updateSEO({
      title: `${siteCopy.blog_heading || 'News, Tips & Creative Tricks'} — Anil Shrestha`,
      description:
        siteCopy.blog_subtitle ||
        'Practical branding workflows, typography insights, print pre-press checklists, and studio updates by Anil Shrestha.',
      canonicalUrl:
        typeof window !== 'undefined'
          ? `${window.location.origin}/blog`
          : 'https://anilshrestha11.com.np/blog',
    });
    trackEvent('page_view', { page_path: '/blog' }, cookieConsent.analytics);
  }, [siteCopy.blog_heading, siteCopy.blog_subtitle, cookieConsent.analytics]);

  const publishedPosts = useMemo(
    () => (blogPosts || []).filter((post) => post.published),
    [blogPosts]
  );

  const categories = useMemo(() => {
    const distinct = Array.from(
      new Set(publishedPosts.map((p) => p.category).filter(Boolean))
    );
    return ['All', ...distinct];
  }, [publishedPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = publishedPosts.filter((post) => {
      const catMatch =
        selectedCategory === 'All' || post.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        (post.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'featured') {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
      } else if (sortBy === 'quickest') {
        if ((a.reading_time || 3) !== (b.reading_time || 3)) {
          return (a.reading_time || 3) - (b.reading_time || 3);
        }
      }
      const dateA = new Date(a.published_at || a.created_at || 0).getTime();
      const dateB = new Date(b.published_at || b.created_at || 0).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    });
  }, [publishedPosts, searchQuery, selectedCategory, sortBy]);

  const spotlightPost = useMemo(() => {
    if (searchQuery.trim() || selectedCategory !== 'All' || sortBy !== 'newest') {
      return null;
    }
    return (
      filteredPosts.find((p) => p.featured) ||
      (filteredPosts.length > 0 ? filteredPosts[0] : null)
    );
  }, [filteredPosts, searchQuery, selectedCategory, sortBy]);

  const gridPosts = useMemo(() => {
    if (!spotlightPost) return filteredPosts;
    return filteredPosts.filter((p) => p.id !== spotlightPost.id);
  }, [filteredPosts, spotlightPost]);

  return (
    <div className="min-h-screen py-10 sm:py-16 md:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 sm:space-y-12 text-zinc-950 dark:text-zinc-100 text-left">
      {/* Header */}
      <Reveal>
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {siteCopy.blog_eyebrow}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight">
            {siteCopy.blog_heading}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
            {siteCopy.blog_subtitle}
          </p>
        </div>
      </Reveal>

      {/* Filter, Search & Sort Controls */}
      {publishedPosts.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tips, design news, workflows, or tags..."
                aria-label="Search blog posts"
                className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm bg-white dark:bg-[#18181b] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSearchQuery('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="blog-sort" className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Sort:
              </label>
              <select
                id="blog-sort"
                value={sortBy}
                onChange={(e) => {
                  playClick();
                  setSortBy(e.target.value as SortOption);
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#18181b] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="featured">Featured First</option>
                <option value="quickest">Quick Reads First</option>
              </select>
            </div>
          </div>

          <div className="w-full overflow-x-auto no-scrollbar pb-1">
            <div className="flex items-center gap-2 w-max min-w-full sm:min-w-0">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedCategory(cat);
                  }}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                      : 'bg-white dark:bg-[#18181b] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-white/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Loading / Empty / Articles Content */}
      {isLoading && publishedPosts.length === 0 ? (
        <div className="space-y-4 py-8">
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            {siteCopy.empty_loading_text}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-80 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : publishedPosts.length === 0 ? (
        <SpotlightCard className="p-10 sm:p-14 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 mx-auto flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
            {siteCopy.empty_stay_tuned_blog}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Design notes, tips, tricks, and studio announcements published from the CMS will appear here right away.
          </p>
        </SpotlightCard>
      ) : filteredPosts.length === 0 ? (
        <SpotlightCard className="p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            No matching articles found
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Try clearing your search term or switching back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              playClick();
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            Reset Filters
          </button>
        </SpotlightCard>
      ) : (
        <div className="space-y-8 sm:space-y-10">
          {/* Spotlight Article */}
          {spotlightPost && (
            <Reveal>
              <SpotlightCard className="overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <Link
                    to={`/blog/${spotlightPost.slug}`}
                    onClick={() => playClick()}
                    className="lg:col-span-6 block aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-zinc-100 dark:bg-zinc-900 overflow-hidden"
                  >
                    {spotlightPost.cover_image_url ? (
                      <img
                        src={spotlightPost.cover_image_url}
                        alt={spotlightPost.alt_text || spotlightPost.title}
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center gap-2 text-zinc-400 bg-gradient-to-br from-blue-600/10 via-sky-500/5 to-transparent">
                        <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400" />
                        <span className="text-xs font-mono uppercase tracking-wider">
                          {spotlightPost.category}
                        </span>
                      </div>
                    )}
                  </Link>

                  <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                          <Sparkles className="w-3.5 h-3.5" />
                          {spotlightPost.featured ? 'Featured Guide' : 'Latest Article'}
                        </span>
                        <span>•</span>
                        <span>{spotlightPost.category}</span>
                      </div>

                      <h2 className="text-xl sm:text-3xl font-bold text-zinc-950 dark:text-white tracking-tight leading-snug">
                        <Link
                          to={`/blog/${spotlightPost.slug}`}
                          onClick={() => playClick()}
                          className="hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                        >
                          {spotlightPost.title}
                        </Link>
                      </h2>

                      <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                        {spotlightPost.excerpt}
                      </p>

                      {spotlightPost.tags && spotlightPost.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {spotlightPost.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400 border border-zinc-200/70 dark:border-white/10"
                            >
                              <Tag className="w-2.5 h-2.5" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-100 dark:border-white/10">
                      <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatPostDate(spotlightPost)}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {spotlightPost.reading_time || 3} min read
                        </span>
                      </div>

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
              </SpotlightCard>
            </Reveal>
          )}

          {/* Grid of Articles */}
          {gridPosts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridPosts.map((post) => (
                <SpotlightCard key={post.id} className="group flex flex-col justify-between">
                  <div>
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
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-zinc-400 bg-gradient-to-br from-blue-600/10 to-transparent">
                          <BookOpen className="w-6 h-6 text-blue-600 dark:text-sky-400" />
                          <span className="text-[11px] font-mono uppercase tracking-wider">
                            {post.category}
                          </span>
                        </div>
                      )}
                    </Link>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase tracking-wider truncate">
                          {post.category}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {post.reading_time || 3} min read
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                        <Link to={`/blog/${post.slug}`} onClick={() => playClick()}>
                          {post.title}
                        </Link>
                      </h3>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>

                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400 border border-zinc-200/70 dark:border-white/10"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-4 pt-3 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400 font-mono truncate">
                      {formatPostDate(post)}
                    </span>
                    <Link
                      to={`/blog/${post.slug}`}
                      onClick={() => playClick()}
                      className="min-h-[38px] px-2 -mr-2 rounded-lg inline-flex items-center gap-1 font-bold text-blue-600 dark:text-sky-400 hover:underline shrink-0"
                    >
                      <span>Read More</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
