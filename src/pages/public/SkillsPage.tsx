import React, { useState, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { ContentBlockSkeleton } from '../../components/public/Skeletons';
import { Reveal } from '../../components/public/MotionPrimitives';
import { playClick } from '../../lib/soundEffects';
import { getSiteCopy } from '../../lib/siteDefaults';
import { Palette, Layout, Layers, Sparkles, Wrench, CheckCircle2 } from 'lucide-react';

export const SkillsPage: React.FC = () => {
  const { profile, skills, siteSettings, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  useEffect(() => {
    updateSEO({
      title: `Skills & Toolkit — ${profile.name || 'Anil Shrestha'}`,
      description:
        'Design disciplines, software tools, typography, packaging, and UI/UX capabilities.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/skills' : '',
    });
    trackEvent('page_view', { page_path: '/skills' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const rawCategories = Array.from(new Set(skills.map((s) => s.category).filter(Boolean)));
  const categories = ['All', ...rawCategories];

  const filteredSkills =
    activeCategory === 'All'
      ? skills
      : skills.filter((s) => s.category === activeCategory);

  const getFallbackIcon = (category: string, name: string) => {
    const norm = `${category} ${name}`.toLowerCase();
    if (norm.includes('ui') || norm.includes('ux') || norm.includes('web') || norm.includes('mobile')) {
      return Layout;
    }
    if (norm.includes('packag') || norm.includes('print') || norm.includes('dieline')) {
      return Layers;
    }
    if (norm.includes('vibe') || norm.includes('code') || norm.includes('frontend')) {
      return Sparkles;
    }
    if (norm.includes('tool') || norm.includes('software')) {
      return Wrench;
    }
    return Palette;
  };

  return (
    <div className="min-h-screen py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 text-left">
      <Reveal>
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {siteCopy.skills_eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
            {siteCopy.skills_heading}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {siteCopy.skills_subtitle}
          </p>

          {skills.length > 0 && (
            <div className="flex items-center gap-2 pt-4 overflow-x-auto pb-1 no-scrollbar min-w-0 max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveCategory(cat);
                  }}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    activeCategory === cat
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
      </Reveal>

      {isLoading && skills.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <ContentBlockSkeleton />
          <ContentBlockSkeleton />
          <ContentBlockSkeleton />
        </div>
      ) : skills.length === 0 ? (
        <SpotlightCard className="p-10 sm:p-12 text-center max-w-lg mx-auto space-y-2.5">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Stay tuned — skills &amp; toolkit entries are coming soon.
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            Tools and creative proficiencies published in the CMS will sync here automatically.
          </p>
        </SpotlightCard>
      ) : (
        <Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSkills.map((sk) => {
              const FallbackIcon = getFallbackIcon(sk.category, sk.name);
              return (
                <SpotlightCard
                  key={sk.id}
                  className="p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-sky-950/40 border border-blue-200/70 dark:border-white/10 text-blue-600 dark:text-sky-400 flex items-center justify-center p-2 overflow-hidden">
                        {sk.custom_icon_url ? (
                          <img
                            src={sk.custom_icon_url}
                            alt={sk.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <FallbackIcon className="w-5 h-5" />
                        )}
                      </div>
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-zinc-100 dark:bg-white/5 text-blue-600 dark:text-sky-400 border border-zinc-200/70 dark:border-white/10">
                        {sk.category}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                        {sk.name}
                      </h2>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                        Applied across {sk.category.toLowerCase()} workflows and delivery.
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 dark:border-white/10 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{siteCopy.skills_card_badge_label}</span>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </Reveal>
      )}
    </div>
  );
};
