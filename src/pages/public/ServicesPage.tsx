import React, { useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { ContentBlockSkeleton } from '../../components/public/Skeletons';
import { Reveal } from '../../components/public/MotionPrimitives';
import { playClick } from '../../lib/soundEffects';
import { getSiteCopy } from '../../lib/siteDefaults';
import { Palette, ArrowRight, CheckCircle2 } from 'lucide-react';

export const ServicesPage: React.FC = () => {
  const { profile, services, siteSettings, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);

  useEffect(() => {
    updateSEO({
      title: `Design Services — ${profile.name || 'Anil Shrestha'}`,
      description:
        'Brand identity systems, UI/UX design, packaging dielines, and print collateral services.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/services' : '',
    });
    trackEvent('page_view', { page_path: '/services' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const activeServices = services.filter((s) => s.active);

  return (
    <div className="min-h-screen py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 text-left">
      <Reveal>
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {siteCopy.services_eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
            {siteCopy.services_heading}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {siteCopy.services_subtitle}
          </p>
        </div>
      </Reveal>

      {isLoading && activeServices.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ContentBlockSkeleton />
          <ContentBlockSkeleton />
        </div>
      ) : activeServices.length === 0 ? (
        <SpotlightCard className="p-10 sm:p-12 text-center max-w-lg mx-auto space-y-3">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Stay tuned — service packages are being updated.
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            Have an immediate project in mind? Reach out directly to discuss scope and availability.
          </p>
          <Link
            to="/contact"
            onClick={() => playClick()}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Request Custom Quote</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </SpotlightCard>
      ) : (
        <Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeServices.map((srv) => (
              <SpotlightCard
                key={srv.id}
                className="p-6 sm:p-8 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-sky-950/40 border border-blue-200/70 dark:border-white/10 text-blue-600 dark:text-sky-400 flex items-center justify-center p-2 overflow-hidden">
                    {srv.custom_icon_url ? (
                      <img
                        src={srv.custom_icon_url}
                        alt={srv.title}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Palette className="w-6 h-6" />
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-zinc-950 dark:text-white tracking-tight">
                    {srv.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {srv.description}
                  </p>
                </div>

                {srv.deliverables && srv.deliverables.length > 0 && (
                  <div className="pt-4 border-t border-zinc-100 dark:border-white/10 space-y-2">
                    <span className="text-[11px] font-mono font-semibold text-zinc-500 uppercase tracking-wider block">
                      Deliverables
                    </span>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                      {srv.deliverables.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between">
                  <span className="text-xs text-zinc-500 font-mono">
                    {siteCopy.services_card_footer_label}
                  </span>
                  <Link
                    to="/contact"
                    onClick={() => playClick()}
                    className="min-h-[40px] px-2 -mr-2 rounded-lg inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
                  >
                    <span>{siteCopy.services_card_cta_label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </Reveal>
      )}
    </div>
  );
};
