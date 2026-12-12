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
import { playClick, playModal } from '../../lib/soundEffects';
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Eye,
  X,
  FileText,
  Download,
  Briefcase,
  Layers,
  Wrench,
  Sparkles,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { profile, projects, services, skills, socialLinks, cookieConsent, isLoading } = useData();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeModalProject, setActiveModalProject] = useState<Project | null>(null);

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

  const marqueeItems = [
    'ART DIRECTION',
    'TYPOGRAPHY',
    'EDITORIAL DESIGN',
    'BRAND SYSTEMS',
    'PACKAGING DIELINES',
    'UI/UX PROTOTYPING',
    'DESIGN SYSTEMS',
    'PRINT PRODUCTION',
  ];

  const primaryLabel = profile.primary_cta_label || 'Explore Work';
  const primaryUrl = profile.primary_cta_url || '/work';
  const secondaryLabel = profile.secondary_cta_label || 'View Services';
  const secondaryUrl = profile.secondary_cta_url || '/services';
  const hasExternalPdfResume = Boolean(
    profile.resume_url && profile.resume_url.toLowerCase().endsWith('.pdf')
  );

  return (
    <div className="relative min-h-screen text-zinc-950 dark:text-zinc-100 transition-colors">
      {/* HERO SECTION (Clean editorial hierarchy, zero header pill, zero pastel blur blobs) */}
      <section className="pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
          className="max-w-4xl mx-auto space-y-6 sm:space-y-8"
        >
          {/* Plain Typographic Eyebrow (Zero Pill) */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
            <span className="font-semibold text-zinc-950 dark:text-white">
              {profile.name || 'Anil Shrestha'}
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
              /
            </span>
            <span>{profile.profession || 'Graphic Designer & UI/UX Specialist'}</span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700 hidden sm:inline">
              /
            </span>
            <span className="inline-flex items-center gap-1 text-blue-600 dark:text-sky-400 font-semibold">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{profile.location || 'Pokhara, Nepal'}</span>
            </span>
          </div>

          {/* Editorial Headline */}
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-[1.06] text-balance">
              {profile.hero_heading ? (
                profile.hero_heading
              ) : (
                <>
                  Creative designer turning ideas into{' '}
                  <span className="font-serif-italic font-normal text-blue-600 dark:text-sky-400 text-[1.08em]">
                    visual experiences.
                  </span>
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl mx-auto">
              {profile.hero_description
                ? profile.hero_description
                : isLoading
                ? 'Data is still loading...'
                : 'Crafting intentional brand identities, intuitive web & mobile interfaces, and precision print systems.'}
            </p>
          </div>

          {/* Primary & Secondary CTAs (44px+ Mobile Friendly) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1 max-w-md sm:max-w-none mx-auto">
            <Link
              to={primaryUrl}
              onClick={() => playClick()}
              className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2 group"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              to={secondaryUrl}
              onClick={() => playClick()}
              className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              <span>{secondaryLabel}</span>
            </Link>
          </div>

          {/* Live Portfolio Telemetry Strip (100% Real Data — Zero Fake Metrics) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-6 text-left">
            <SpotlightCard className="p-4 sm:p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-sky-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white tabular-nums block">
                  {isLoading && publishedProjects.length === 0 ? 'Loading...' : publishedProjects.length}
                </span>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Published Works
                </p>
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-4 sm:p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-sky-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white tabular-nums block">
                  {isLoading && activeServices.length === 0 ? 'Loading...' : activeServices.length}
                </span>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Core Services
                </p>
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-4 sm:p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-sky-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white tabular-nums block">
                  {isLoading && skills.length === 0 ? 'Loading...' : skills.length}
                </span>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Tools &amp; Disciplines
                </p>
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-4 sm:p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate block">
                  {profile.availability || 'Open for Work'}
                </span>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Studio Status
                </p>
              </div>
            </SpotlightCard>
          </div>
        </motion.div>
      </section>

      {/* MARQUEE STRIP */}
      <div className="relative w-full bg-zinc-950 dark:bg-[#18181b] border-y border-zinc-200 dark:border-white/10 text-zinc-100 py-3 overflow-hidden select-none">
        <div className="animate-marquee flex items-center gap-8 whitespace-nowrap text-[11px] font-mono uppercase tracking-widest text-zinc-300">
          {[...marqueeItems, ...marqueeItems, ...marqueeItems].map((item, idx) => (
            <span key={idx} className="flex items-center gap-8">
              <span>{item}</span>
              <span className="text-sky-400 text-xs">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* SOCIAL PLATFORMS GRID */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <Reveal>
          <div className="space-y-2 text-left sm:text-center max-w-2xl sm:mx-auto mb-8">
            <p className="text-xs font-mono uppercase tracking-widest font-semibold text-blue-600 dark:text-sky-400">
              Connect Online
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Portfolios &amp; Channels
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Explore live shots, case studies, and design work across creative platforms.
            </p>
          </div>

          {isLoading && activeSocials.length === 0 ? (
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 sm:text-center py-6">
              Data is still loading...
            </p>
          ) : activeSocials.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Stay tuned — social links will appear here soon.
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
                    <span>Visit</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                </a>
              ))}
            </div>
          )}
        </Reveal>
      </section>

      {/* FEATURED WORK & CASE STUDIES */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-zinc-200/80 dark:border-white/10">
        <Reveal>
          <div className="space-y-4 mb-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest font-semibold text-blue-600 dark:text-sky-400">
                  Selected Portfolio
                </p>
                <h2 className="text-2xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight mt-1">
                  Design Case Studies
                </h2>
                <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1 max-w-xl">
                  Visual brand identities, digital interfaces, packaging systems, and editorial print work.
                </p>
              </div>
              <Link
                to="/work"
                onClick={() => playClick()}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 hover:underline self-start sm:self-auto"
              >
                <span>View All Projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {publishedProjects.length > 0 && (
              <div className="flex items-center gap-2 pt-2 overflow-x-auto pb-1">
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
                Data is still loading...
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
                Stay tuned — portfolio pieces are coming soon.
              </h3>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                New design case studies published in the CMS will appear right here automatically.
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
                      <span>Preview</span>
                    </button>

                    <Link
                      to={`/work/${project.slug}`}
                      onClick={() => playClick()}
                      className="min-h-[40px] px-2 -mr-2 rounded-lg inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
                    >
                      <span>Case Study</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          )}
        </Reveal>
      </section>

      {/* CLIENT TESTIMONIALS */}
      <TestimonialsSlider />

      {/* RESUME / CV CALLOUT (Deduplicated Single Primary + Secondary CTA) */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-zinc-200/80 dark:border-white/10">
        <Reveal>
          <SpotlightCard className="p-8 sm:p-12 text-center">
            <div className="max-w-2xl mx-auto space-y-4">
              <p className="text-xs font-mono font-semibold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                Curriculum Vitae
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-zinc-950 dark:text-white tracking-tight text-balance">
                Looking for my full design background?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg mx-auto">
                Open the print-ready CV sheet outlining design disciplines, tools, career timeline, and studio credentials.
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
                    <span>View Interactive Resume</span>
                  </Link>
                )}

                <Link
                  to={hasExternalPdfResume ? '/resume' : '/about'}
                  onClick={() => playClick()}
                  className="min-h-[46px] px-6 py-3 rounded-xl text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 hover:bg-zinc-200/80 dark:hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <span>{hasExternalPdfResume ? 'View Interactive Sheet' : 'Read Biography'}</span>
                </Link>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </section>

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
