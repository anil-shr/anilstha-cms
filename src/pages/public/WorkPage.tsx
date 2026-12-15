import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { Project } from '../../types/database';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { ProjectGridSkeleton } from '../../components/public/Skeletons';
import { Reveal, EASE_EDITORIAL } from '../../components/public/MotionPrimitives';
import { playClick, playModal } from '../../lib/soundEffects';
import { getSiteCopy } from '../../lib/siteDefaults';
import { Search, ArrowRight, Eye, X, ExternalLink } from 'lucide-react';

export const WorkPage: React.FC = () => {
  const { profile, projects, siteSettings, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeModalProject, setActiveModalProject] = useState<Project | null>(null);

  useEffect(() => {
    updateSEO({
      title: `Selected Work — ${profile.name || 'Anil Shrestha'}`,
      description:
        'Explore brand identities, packaging systems, editorial print, and UI/UX design case studies.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/work' : '',
    });
    trackEvent('page_view', { page_path: '/work' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const publishedProjects = useMemo(() => projects.filter((p) => p.published), [projects]);

  const categories = useMemo(() => {
    const dynamic = Array.from(
      new Set(publishedProjects.map((p) => p.category).filter(Boolean))
    );
    return ['All', ...(dynamic.length > 0 ? dynamic : ['Branding', 'UI/UX Design', 'Graphic Design'])];
  }, [publishedProjects]);

  const filteredProjects = publishedProjects.filter((p) => {
    const matchesCat =
      selectedCategory === 'All' ||
      p.category === selectedCategory ||
      (p.tags && p.tags.includes(selectedCategory));

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      q === '' ||
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      (p.tags && p.tags.some((t) => t.toLowerCase().includes(q)));

    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-screen py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 text-left">
      <Reveal>
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {siteCopy.work_eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
            {siteCopy.work_heading}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {siteCopy.work_subtitle}
          </p>
        </div>
      </Reveal>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-white/10">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar min-w-0 max-w-full">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                playClick();
                setSelectedCategory(cat);
              }}
              className={`min-h-[42px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                selectedCategory === cat
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'bg-white dark:bg-[#18181b] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search projects or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-lg bg-white dark:bg-[#18181b] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setSearchQuery('');
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {isLoading && publishedProjects.length === 0 ? (
        <ProjectGridSkeleton count={6} />
      ) : publishedProjects.length === 0 ? (
        <SpotlightCard className="p-10 sm:p-12 text-center max-w-lg mx-auto space-y-2.5">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            {siteCopy.empty_stay_tuned_projects}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            New case studies and client design stories are currently being prepared. Check back soon or explore available services.
          </p>
        </SpotlightCard>
      ) : filteredProjects.length === 0 ? (
        <SpotlightCard className="p-10 text-center max-w-md mx-auto space-y-3">
          <p className="text-sm font-bold text-zinc-950 dark:text-white">No matching projects</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Try adjusting your search query or switching categories.
          </p>
          <button
            type="button"
            onClick={() => {
              playClick();
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 dark:bg-sky-400 text-white dark:text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </SpotlightCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <SpotlightCard key={project.id} className="group flex flex-col justify-between">
              <div>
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

                <div className="p-5 space-y-2.5">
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
                  <span>Overview</span>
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

      {/* Quick View Modal */}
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
                  <p className="text-xs text-blue-600 dark:text-sky-400 font-mono">
                    {activeModalProject.category} • {activeModalProject.year}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveModalProject(null);
                  }}
                  aria-label="Close modal"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto p-5 space-y-4">
                {activeModalProject.cover_image_url && (
                  <div className="aspect-video rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900">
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
                {activeModalProject.project_url ? (
                  <a
                    href={activeModalProject.project_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:underline"
                  >
                    <span>Live Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    Client: {activeModalProject.client || 'Studio Work'}
                  </span>
                )}
                <Link
                  to={`/work/${activeModalProject.slug}`}
                  onClick={() => {
                    playClick();
                    setActiveModalProject(null);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <span>Full Details</span>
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
