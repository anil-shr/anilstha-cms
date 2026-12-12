import React, { useEffect } from 'react';
import { useRouter, Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { ProjectDetailSkeleton } from '../../components/public/Skeletons';
import { Reveal } from '../../components/public/MotionPrimitives';
import { playClick } from '../../lib/soundEffects';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';

export const ProjectDetailPage: React.FC = () => {
  const { params } = useRouter();
  const { projects, profile, cookieConsent, isLoading } = useData();

  const slug = params.slug;
  const project = projects.find((p) => p.slug === slug);

  const publishedProjects = projects.filter((p) => p.published);
  const currentIndex = publishedProjects.findIndex((p) => p.slug === slug);
  const prevProject = currentIndex > 0 ? publishedProjects[currentIndex - 1] : null;
  const nextProject =
    currentIndex !== -1 && currentIndex < publishedProjects.length - 1
      ? publishedProjects[currentIndex + 1]
      : null;

  useEffect(() => {
    if (project) {
      updateSEO({
        title: project.seo_title || `${project.title} — ${profile.name || 'Anil Shrestha'}`,
        description: project.seo_description || project.description,
        canonicalUrl: typeof window !== 'undefined' ? window.location.href : '',
        ogType: 'article',
        ogImage: project.og_image_url || project.cover_image_url,
      });
      trackEvent(
        'project_view',
        { project_id: project.id, project_title: project.title },
        cookieConsent.analytics
      );
    }
  }, [project, profile, cookieConsent.analytics]);

  if (isLoading && !project) {
    return <ProjectDetailSkeleton />;
  }

  if (!project) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-24 text-center space-y-4">
        <span className="text-xs uppercase tracking-widest text-zinc-500 font-semibold font-mono">
          404 — Case Study Unavailable
        </span>
        <h1 className="text-3xl font-bold text-zinc-950 dark:text-white">Project Not Found</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md">
          The requested portfolio piece may have been moved, drafted, or archived.
        </p>
        <Link
          to="/work"
          onClick={() => playClick()}
          className="mt-2 min-h-[44px] px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Projects</span>
        </Link>
      </div>
    );
  }

  return (
    <article className="min-h-screen py-10 md:py-16 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 text-left">
      <div>
        <Link
          to="/work"
          onClick={() => playClick()}
          className="min-h-[44px] inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Selected Work</span>
        </Link>
      </div>

      <Reveal>
        <div className="space-y-3 pb-8 border-b border-zinc-200 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
            <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase tracking-wider">
              {project.category}
            </span>
            <span>•</span>
            <span className="tabular-nums">{project.year}</span>
            {project.client && (
              <>
                <span>•</span>
                <span className="text-zinc-700 dark:text-zinc-300">{project.client}</span>
              </>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight text-balance">
            {project.title}
          </h1>

          <p className="text-sm sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-3xl">
            {project.description}
          </p>
        </div>
      </Reveal>

      {/* Metadata Specification Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {project.role && (
          <SpotlightCard className="p-4 space-y-1">
            <span className="text-[11px] uppercase font-mono tracking-wider text-zinc-500 font-semibold block">
              Role
            </span>
            <p className="text-xs font-semibold text-zinc-950 dark:text-white">{project.role}</p>
          </SpotlightCard>
        )}

        {project.services && project.services.length > 0 && (
          <SpotlightCard className="p-4 space-y-1">
            <span className="text-[11px] uppercase font-mono tracking-wider text-zinc-500 font-semibold block">
              Scope
            </span>
            <div className="text-xs text-zinc-700 dark:text-zinc-300 space-y-0.5">
              {project.services.map((s) => (
                <p key={s}>{s}</p>
              ))}
            </div>
          </SpotlightCard>
        )}

        {project.tools && project.tools.length > 0 && (
          <SpotlightCard className="p-4 space-y-1">
            <span className="text-[11px] uppercase font-mono tracking-wider text-zinc-500 font-semibold block">
              Tools
            </span>
            <div className="flex flex-wrap gap-1 pt-1">
              {project.tools.map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-300 border border-zinc-200/70 dark:border-white/10"
                >
                  {t}
                </span>
              ))}
            </div>
          </SpotlightCard>
        )}

        {project.project_url && (
          <SpotlightCard className="p-4 space-y-1 flex flex-col justify-between">
            <span className="text-[11px] uppercase font-mono tracking-wider text-zinc-500 font-semibold block">
              Live Presentation
            </span>
            <a
              href={project.project_url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-sky-400 hover:underline font-semibold"
            >
              <span>View Project</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </SpotlightCard>
        )}
      </div>

      {/* Main Cover Visual */}
      {project.cover_image_url && (
        <Reveal>
          <SpotlightCard className="p-2 overflow-hidden">
            <div className="rounded-xl overflow-hidden aspect-video bg-zinc-100 dark:bg-zinc-900">
              <img
                src={project.cover_image_url}
                alt={project.alt_text || project.title}
                className="w-full h-full object-cover"
              />
            </div>
          </SpotlightCard>
        </Reveal>
      )}

      {/* Case Study Content */}
      <Reveal>
        <div className="space-y-6">
          <SpotlightCard className="p-6 sm:p-8 space-y-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
              Project Overview &amp; Concept
            </h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
              {project.fullDescription || project.description}
            </p>
          </SpotlightCard>

          {project.challenge && (
            <SpotlightCard className="p-6 sm:p-8 space-y-3">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                Brief &amp; Challenge
              </h2>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                {project.challenge}
              </p>
            </SpotlightCard>
          )}

          {project.solution && (
            <SpotlightCard className="p-6 sm:p-8 space-y-3">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                Solution &amp; Execution
              </h2>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                {project.solution}
              </p>
            </SpotlightCard>
          )}
        </div>
      </Reveal>

      {/* Gallery Grid if present */}
      {Array.isArray(project.gallery_urls) && project.gallery_urls.length > 0 && (
        <Reveal>
          <div className="space-y-4">
            <h2 className="text-sm font-mono uppercase tracking-widest text-zinc-500 font-semibold">
              Visual Gallery
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {project.gallery_urls.map((imgUrl, idx) => (
                <SpotlightCard key={idx} className="p-2 overflow-hidden">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                    <img
                      src={imgUrl}
                      alt={`${project.title} gallery ${idx + 1}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </SpotlightCard>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      {/* Pagination */}
      <div className="pt-8 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
        {prevProject ? (
          <Link
            to={`/work/${prevProject.slug}`}
            onClick={() => playClick()}
            className="min-h-[44px] flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Previous: {prevProject.title}</span>
          </Link>
        ) : (
          <div />
        )}

        {nextProject && (
          <Link
            to={`/work/${nextProject.slug}`}
            onClick={() => playClick()}
            className="min-h-[44px] flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors ml-auto"
          >
            <span>Next: {nextProject.title}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        )}
      </div>
    </article>
  );
};
