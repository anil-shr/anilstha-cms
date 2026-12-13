import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { Star, ChevronLeft, ChevronRight, ArrowRight, CheckCircle2 } from 'lucide-react';
import { playClick } from '../../lib/soundEffects';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { getSiteCopy } from '../../lib/siteDefaults';

const ClientAvatar: React.FC<{
  avatarUrl?: string | null;
  name: string;
}> = ({ avatarUrl, name }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const initials = (name || 'CL')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  if (avatarUrl && !imgFailed) {
    return (
      <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/15 shrink-0">
        <img
          src={avatarUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="w-12 h-12 rounded-full bg-zinc-900 dark:bg-zinc-800 text-white border border-zinc-200 dark:border-white/15 shrink-0 flex items-center justify-center font-semibold text-xs tracking-wider font-mono select-none">
      {initials}
    </div>
  );
};

export const TestimonialsSlider: React.FC<{
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  emptyMessage?: string;
  className?: string;
}> = ({ eyebrow, title, subtitle, emptyMessage, className = '' }) => {
  const { testimonials, siteSettings, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);
  const resolvedEyebrow = eyebrow || siteCopy.testimonials_eyebrow || 'Client Proof';
  const resolvedTitle = title || siteCopy.testimonials_heading || 'Client Feedback';
  const resolvedSubtitle =
    subtitle ||
    siteCopy.testimonials_subtitle ||
    'Perspectives from founders, product teams, and creative collaborators.';
  const resolvedEmptyMessage =
    emptyMessage ||
    siteCopy.empty_stay_tuned_testimonials ||
    'Stay tuned — client feedback will appear here soon.';

  const publishedItems = testimonials.filter((t) => t.published);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const total = publishedItems.length;

  useEffect(() => {
    if (currentIndex >= total && total > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, total]);

  const goToSlide = useCallback(
    (nextIdx: number) => {
      if (nextIdx === currentIndex || total <= 1) return;
      setCurrentIndex(nextIdx);
    },
    [currentIndex, total]
  );

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    playClick();
    goToSlide((currentIndex - 1 + total) % total);
  }, [currentIndex, total, goToSlide]);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    playClick();
    goToSlide((currentIndex + 1) % total);
  }, [currentIndex, total, goToSlide]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;

    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % total);
    }, 7000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [total, isPaused]);

  if (isLoading && total === 0) {
    return (
      <section className={`py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto ${className}`}>
        <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-8 sm:p-12 space-y-6 animate-pulse">
          <div className="h-4 w-32 bg-zinc-200 dark:bg-white/10 rounded" />
          <div className="space-y-2.5">
            <div className="h-6 w-full bg-zinc-200 dark:bg-white/10 rounded" />
            <div className="h-6 w-4/5 bg-zinc-200 dark:bg-white/10 rounded" />
          </div>
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            {siteCopy.empty_loading_text || 'Data is still loading...'}
          </p>
        </div>
      </section>
    );
  }

  if (total === 0) {
    return (
      <section className={`py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto ${className}`}>
        <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-8 sm:p-12 text-center space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {resolvedTitle}
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tracking-tight">
            {resolvedEmptyMessage}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
            Verified testimonials published from the CMS automatically sync here.
          </p>
        </div>
      </section>
    );
  }

  const current = publishedItems[currentIndex] || publishedItems[0];

  return (
    <section
      className={`relative py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="space-y-8 sm:space-y-10">
        {/* Clean Editorial Section Header (No Pills) */}
        <div className="space-y-2 text-left sm:text-center">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {resolvedEyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
            {resolvedTitle}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-xl sm:mx-auto leading-relaxed">
            {resolvedSubtitle}
          </p>
        </div>

        {/* Testimonial Card */}
        <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 p-6 sm:p-10 md:p-12 text-left transition-colors">
          {/* Top row: Rating Stars & Counter */}
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-zinc-100 dark:border-white/10">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5" aria-label={`Rated ${current.rating} out of 5`}>
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < current.rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-zinc-200 dark:text-zinc-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-mono font-medium text-zinc-600 dark:text-zinc-400 tabular-nums">
                {current.rating}.0 / 5.0
              </span>
            </div>

            <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              {String(currentIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </div>
          </div>

          {/* Animated Quote Area */}
          <div className="py-7 sm:py-9 min-h-[140px] flex items-center">
            <AnimatePresence mode="wait">
              <motion.blockquote
                key={current.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="text-lg sm:text-2xl md:text-[26px] font-serif italic font-normal text-zinc-900 dark:text-zinc-100 leading-relaxed tracking-tight"
              >
                &ldquo;{current.quote}&rdquo;
              </motion.blockquote>
            </AnimatePresence>
          </div>

          {/* Client Profile + Controls */}
          <div className="pt-6 border-t border-zinc-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={`meta-${current.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-3.5 min-w-0"
              >
                <ClientAvatar avatarUrl={current.avatar_url} name={current.client_name} />

                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
                      {current.client_name}
                    </h4>
                    <CheckCircle2
                      className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0"
                      aria-label="Verified Client"
                    />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                    {current.client_role} •{' '}
                    <span className="text-zinc-900 dark:text-zinc-200 font-semibold">
                      {current.company}
                    </span>
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              {current.project_url && (
                <Link
                  to={current.project_url}
                  onClick={() => playClick()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-blue-600 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/40 border border-zinc-200 dark:border-white/10 transition-colors"
                >
                  <span className="truncate max-w-[160px]">
                    {current.project_title || 'View Case Study'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              )}

              {total > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous Testimonial"
                    className="w-11 h-11 rounded-lg bg-zinc-100 hover:bg-blue-600 hover:text-white text-zinc-700 dark:bg-white/5 dark:hover:bg-sky-400 dark:hover:text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next Testimonial"
                    className="w-11 h-11 rounded-lg bg-zinc-100 hover:bg-blue-600 hover:text-white text-zinc-700 dark:bg-white/5 dark:hover:bg-sky-400 dark:hover:text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Minimal Bar Indicators */}
        {total > 1 && (
          <div className="flex items-center justify-center gap-2">
            {publishedItems.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playClick();
                  goToSlide(index);
                }}
                aria-label={`Go to testimonial ${index + 1}`}
                className="py-2 px-1 cursor-pointer group"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    currentIndex === index
                      ? 'w-7 bg-blue-600 dark:bg-sky-400'
                      : 'w-2 bg-zinc-300 dark:bg-white/20 group-hover:bg-zinc-400 dark:group-hover:bg-white/40'
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
