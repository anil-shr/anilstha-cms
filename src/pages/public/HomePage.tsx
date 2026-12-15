import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { Project } from '../../types/database';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { SocialIcon } from '../../components/public/SocialIcon';
import { ProjectCardSkeleton } from '../../components/public/Skeletons';
import { TestimonialsSlider } from '../../components/public/TestimonialsSlider';
import { Reveal, EASE_EDITORIAL } from '../../components/public/MotionPrimitives';
import { HeroSplitShowcase } from '../../components/public/HeroSplitShowcase';
import { playClick, playModal } from '../../lib/soundEffects';
import { getHomeSections, getSiteCopy } from '../../lib/siteDefaults';
import {
  formatBlogPublishDateTime,
  isBlogPostPubliclyLive,
  resolveBlogDisplayOptions,
} from '../../lib/blogContent';
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  X,
  FileText,
  Download,
  BookOpen,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const {
    profile,
    projects,
    blogPosts,
    services,
    skills,
    socialLinks,
    siteSettings,
    cookieConsent,
    isLoading,
  } = useData();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeModalProject, setActiveModalProject] = useState<Project | null>(null);
  const siteCopy = getSiteCopy(siteSettings);
  const orderedSections = getHomeSections(siteSettings).filter((s) => s.visible);

  useEffect(() => {
    updateSEO({
      title: `${profile.name || 'Anil Shrestha'} — ${profile.profession || 'Graphic Designer & UI/UX Specialist'}`,
      description:
        profile.short_bio ||
        'Multidisciplinary graphic designer and UI/UX specialist based in Pokhara, Nepal.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/' : '',
      ogType: 'website',
      ogImage: profile.profile_image_url || undefined,
    });
    trackEvent('page_view', { page_path: '/' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const publishedProjects = useMemo(
    () => projects.filter((p) => p.published),
    [projects]
  );

  const publishedBlogPosts = useMemo(
    () =>
      (blogPosts || [])
        .filter((b) => isBlogPostPubliclyLive(b))
        .sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          const dateA = new Date(a.published_at || a.created_at || 0).getTime();
          const dateB = new Date(b.published_at || b.created_at || 0).getTime();
          return dateB - dateA;
        }),
    [blogPosts]
  );

  const activeServices = useMemo(
    () => services.filter((s) => s.active),
    [services]
  );

  const categories = useMemo(() => {
    const dynamic = Array.from(
      new Set(publishedProjects.map((p) => p.category).filter(Boolean))
    );
    return ['All', ...(dynamic.length > 0 ? dynamic : ['Branding', 'UI/UX Design', 'Graphic Design'])];
  }, [publishedProjects]);

  const filteredProjects =
    selectedCategory === 'All'
      ? publishedProjects
      : publishedProjects.filter((p) => p.category === selectedCategory);

  const activeSocials = socialLinks.filter((s) => s.active);
  const marqueeItems = siteCopy.marquee_items;

  const hasExternalPdfResume = Boolean(
    profile.resume_url && profile.resume_url.toLowerCase().endsWith('.pdf')
  );

  const handleScrollToShowcase = () => {
    const el = document.getElementById('showcase-marquee');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderHomeSection = (sectionId: string) => {
    switch (sectionId) {
      case 'hero':
        return (
          <HeroSplitShowcase
            key="hero"
            profile={profile}
            siteSettings={siteSettings}
            publishedCount={publishedProjects.length}
            servicesCount={activeServices.length}
            skillsCount={skills.length}
            isLoading={isLoading}
            onScrollDown={handleScrollToShowcase}
          />
        );

      case 'marquee':
        return (
          <div
            key="marquee"
            id="showcase-marquee"
            className="relative w-full bg-zinc-950 dark:bg-[#18181b] border-b border-zinc-200 dark:border-white/10 text-zinc-100 py-3 overflow-hidden select-none"
          >
            <div className="animate-marquee flex items-center gap-8 whitespace-nowrap text-[11px] font-mono uppercase tracking-widest text-zinc-300">
              {[...marqueeItems, ...marqueeItems, ...marqueeItems].map((item, idx) => (
                <span key={idx} className="flex items-center gap-8">
                  <span>{item}</span>
                  <span className="text-sky-400 text-xs">✦</span>
                </span>
              ))}
            </div>
          </div>
        );

      case 'socials':
        return (
          <section key="socials" className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
            <Reveal>
              <div className="space-y-2 text-left sm:text-center max-w-2xl sm:mx-auto mb-8">
                <p className="text-xs font-mono uppercase tracking-widest font-semibold text-blue-600 dark:text-sky-400">
                  {siteCopy.socials_eyebrow}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  {siteCopy.socials_heading}
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {siteCopy.socials_subtitle}
                </p>
              </div>

              {isLoading && activeSocials.length === 0 ? (
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 sm:text-center py-6">
                  {siteCopy.empty_loading_text}
                </p>
              ) : activeSocials.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  {siteCopy.empty_stay_tuned_socials}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {activeSocials.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playClick()}
                      className="min-h-[96px] p-4 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 hover:border-blue-500/40 dark:hover:border-sky-400/40 transition-colors flex flex-col items-center justify-center gap-2 group text-zinc-800 dark:text-zinc-200"
                    >
                      <div className="p-2 rounded-lg bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-300 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                        <SocialIcon
                          platform={link.platform}
                          customIconUrl={link.custom_icon_url}
                          className="w-5 h-5"
                        />
                      </div>
                      <span className="text-xs font-semibold tracking-tight">{link.platform}</span>
                      <span className="text-[11px] text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 flex items-center gap-0.5">
                        <span>{siteCopy.socials_visit_label}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </Reveal>
          </section>
        );

      case 'projects':
        return (
          <section
            key="projects"
            className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-zinc-200/80 dark:border-white/10"
          >
            <Reveal>
              <div className="space-y-4 mb-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-widest font-semibold text-blue-600 dark:text-sky-400">
                      {siteCopy.projects_eyebrow}
                    </p>
                    <h2 className="text-2xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight mt-1">
                      {siteCopy.projects_heading}
                    </h2>
                    <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1 max-w-xl">
                      {siteCopy.projects_subtitle}
                    </p>
                  </div>
                  <Link
                    to="/work"
                    onClick={() => playClick()}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 hover:underline self-start sm:self-auto"
                  >
                    <span>{siteCopy.projects_view_all_label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {publishedProjects.length > 0 && (
                  <div className="flex items-center gap-2 pt-2 overflow-x-auto pb-1 no-scrollbar min-w-0 max-w-full">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playClick();
                          setSelectedCategory(cat);
                        }}
                        className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                          selectedCategory === cat
                            ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                            : 'bg-white dark:bg-[#18181b] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-white/10'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {isLoading && publishedProjects.length === 0 ? (
                <div className="space-y-4">
                  <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    {siteCopy.empty_loading_text}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <ProjectCardSkeleton key={idx} />
                    ))}
                  </div>
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-10 text-center space-y-3">
                  <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                    {siteCopy.empty_stay_tuned_projects}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                    Selected design case studies and visual brand work will be showcased here soon.
                  </p>
                  {selectedCategory !== 'All' && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setSelectedCategory('All');
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Show All Categories
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProjects.map((project) => (
                    <SpotlightCard key={project.id} className="group flex flex-col justify-between">
                      <div>
                        {/* Unobstructed 4:3 Media Frame (No Overlays) */}
                        <Link
                          to={`/work/${project.slug}`}
                          onClick={() => playClick()}
                          className="block aspect-[4/3] overflow-hidden bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-white/10"
                        >
                          {project.cover_image_url ? (
                            <img
                              src={project.cover_image_url}
                              alt={project.alt_text || project.title}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-400">
                              Preview Unavailable
                            </div>
                          )}
                        </Link>

                        <div className="p-5 space-y-2.5 text-left">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                            <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase tracking-wider truncate">
                              {project.category}
                            </span>
                            <span className="tabular-nums shrink-0">{project.year}</span>
                          </div>

                          <h3 className="text-base font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                            <Link to={`/work/${project.slug}`} onClick={() => playClick()}>
                              {project.title}
                            </Link>
                          </h3>

                          <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                            {project.shortDescription || project.description}
                          </p>

                          {project.tags && project.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {project.tags.slice(0, 3).map((tag) => (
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

                      <div className="px-5 pb-4 pt-2 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            playModal();
                            setActiveModalProject(project);
                          }}
                          className="min-h-[40px] px-2 -ml-2 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                          <span>{siteCopy.projects_preview_label}</span>
                        </button>

                        <Link
                          to={`/work/${project.slug}`}
                          onClick={() => playClick()}
                          className="min-h-[40px] px-2 -mr-2 rounded-lg inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
                        >
                          <span>{siteCopy.projects_case_study_label}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              )}
            </Reveal>
          </section>
        );

      case 'blog':
        return (
          <section
            key="blog"
            className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-zinc-200/80 dark:border-white/10"
          >
            <Reveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
                <div>
                  <p className="text-xs font-mono uppercase tracking-widest font-semibold text-blue-600 dark:text-sky-400">
                    {siteCopy.home_blog_eyebrow}
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight mt-1">
                    {siteCopy.home_blog_heading}
                  </h2>
                  <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1 max-w-xl">
                    {siteCopy.home_blog_subtitle}
                  </p>
                </div>
                <Link
                  to="/blog"
                  onClick={() => playClick()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 hover:underline self-start sm:self-auto"
                >
                  <span>{siteCopy.home_blog_view_all_label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {isLoading && publishedBlogPosts.length === 0 ? (
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 py-6">
                  {siteCopy.empty_loading_text}
                </p>
              ) : publishedBlogPosts.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-8 text-center space-y-2">
                  <BookOpen className="w-6 h-6 text-blue-600 dark:text-sky-400 mx-auto" />
                  <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    {siteCopy.empty_stay_tuned_blog}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {publishedBlogPosts.slice(0, 3).map((post) => {
                    const opts = resolveBlogDisplayOptions(post);
                    return (
                      <SpotlightCard key={post.id} className="group flex flex-col justify-between">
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
                                  referrerPolicy="no-referrer"
                                  style={{ objectPosition: post.cover_focal_point || '50% 50%' }}
                                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-zinc-400 bg-gradient-to-br from-blue-600/10 to-transparent">
                                  <BookOpen className="w-6 h-6 text-blue-600 dark:text-sky-400" />
                                  <span className="text-[11px] font-mono uppercase">{post.category}</span>
                                </div>
                              )}
                            </Link>
                          )}
                          <div className="p-5 space-y-2 text-left">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                              <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase tracking-wider truncate">
                                {post.category}
                              </span>
                              {opts.show_read_time && (
                                <span className="shrink-0 tabular-nums">{post.reading_time || 3} min read</span>
                              )}
                            </div>
                            <h3 className="text-base font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                              <Link to={`/blog/${post.slug}`} onClick={() => playClick()}>
                                {post.title}
                              </Link>
                            </h3>
                            {opts.show_excerpt && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                                {post.subtitle || post.excerpt}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="px-5 pb-4 pt-2 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between text-xs">
                          <span className="text-zinc-500 dark:text-zinc-400 font-mono truncate">
                            {opts.show_published_date
                              ? formatBlogPublishDateTime(
                                  post.published_at || post.created_at,
                                  opts.show_publish_time
                                )
                              : opts.show_author
                              ? post.author_name || 'Anil Shrestha'
                              : ''}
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
                    );
                  })}
                </div>
              )}
            </Reveal>
          </section>
        );

      case 'testimonials':
        return (
          <TestimonialsSlider
            key="testimonials"
            eyebrow={siteCopy.testimonials_eyebrow}
            title={siteCopy.testimonials_heading}
            subtitle={siteCopy.testimonials_subtitle}
            emptyMessage={siteCopy.empty_stay_tuned_testimonials}
          />
        );

      case 'resume':
        return (
          <section
            key="resume"
            className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-zinc-200/80 dark:border-white/10"
          >
            <Reveal>
              <SpotlightCard className="p-8 sm:p-12 text-center">
                <div className="max-w-2xl mx-auto space-y-4">
                  <p className="text-xs font-mono font-semibold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                    {siteCopy.resume_cta_eyebrow}
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight text-balance">
                    {siteCopy.resume_cta_heading}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg mx-auto">
                    {siteCopy.resume_cta_subtitle}
                  </p>
                  <div className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-md sm:max-w-none mx-auto">
                    {hasExternalPdfResume ? (
                      <a
                        href={profile.resume_url}
                        download="Anil_Shrestha_Resume.pdf"
                        onClick={() => playClick()}
                        className="min-h-[46px] px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors inline-flex items-center justify-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download PDF Resume</span>
                      </a>
                    ) : (
                      <Link
                        to="/resume"
                        onClick={() => playClick()}
                        className="min-h-[46px] px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors inline-flex items-center justify-center gap-2"
                      >
                        <FileText className="w-4 h-4" />
                        <span>{siteCopy.resume_cta_primary_label}</span>
                      </Link>
                    )}

                    <Link
                      to={hasExternalPdfResume ? '/resume' : '/about'}
                      onClick={() => playClick()}
                      className="min-h-[46px] px-6 py-3 rounded-xl text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 hover:bg-zinc-200/80 dark:hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <span>
                        {hasExternalPdfResume
                          ? 'View Interactive Sheet'
                          : siteCopy.resume_cta_secondary_label}
                      </span>
                    </Link>
                  </div>
                </div>
              </SpotlightCard>
            </Reveal>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-screen text-zinc-950 dark:text-zinc-100 transition-colors">
      {orderedSections.map((section) => renderHomeSection(section.id))}

      {/* QUICK PREVIEW MODAL */}
      <AnimatePresence>
        {activeModalProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm"
            onClick={() => setActiveModalProject(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col text-left"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-white/10">
                <div className="min-w-0 pr-2">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                    {activeModalProject.title}
                  </h3>
                  <p className="text-xs font-mono text-blue-600 dark:text-sky-400">
                    {activeModalProject.category} • {activeModalProject.year}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveModalProject(null);
                  }}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
                  aria-label="Close preview modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto p-5 space-y-4">
                {activeModalProject.cover_image_url && (
                  <div className="aspect-[16/10] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                    <img
                      src={activeModalProject.cover_image_url}
                      alt={activeModalProject.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {activeModalProject.fullDescription || activeModalProject.description}
                </p>

                {activeModalProject.tools && activeModalProject.tools.length > 0 && (
                  <div>
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block mb-1.5">
                      Tools &amp; Software
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeModalProject.tools.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-zinc-200 dark:border-white/10 flex items-center justify-between gap-3 bg-zinc-50 dark:bg-white/[0.02]">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  Client: {activeModalProject.client || 'Studio Work'}
                </span>
                <Link
                  to={`/work/${activeModalProject.slug}`}
                  onClick={() => {
                    playClick();
                    setActiveModalProject(null);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <span>Full Case Study</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
