import React, { useEffect, useState } from 'react';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { Reveal } from '../../components/public/MotionPrimitives';
import { playClick } from '../../lib/soundEffects';
import portraitImg from '../../assets/images/anil_portrait_1791182391937.jpg';
import {
  MapPin,
  Mail,
  FileText,
  Palette,
  Briefcase,
  Layers,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Award,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  const { profile, experience, cookieConsent, isLoading } = useData();
  const [showAllExperience, setShowAllExperience] = useState(false);

  useEffect(() => {
    updateSEO({
      title: `About ${profile.name || 'Anil Shrestha'} — ${profile.profession || 'Graphic Designer & Visual Creative'}`,
      description:
        profile.short_bio ||
        'Learn about Anil Shrestha, Graphic Designer and UI/UX Specialist based in Pokhara, Nepal.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/about' : '',
    });
    trackEvent('page_view', { page_path: '/about' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const sortedExperience = [...(experience || [])].sort(
    (a, b) => (a.sort_order || 0) - (b.sort_order || 0)
  );

  const visibleExperience = showAllExperience
    ? sortedExperience
    : sortedExperience.slice(0, 3);

  return (
    <div className="min-h-screen py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12 text-left">
      {/* Header (Zero Pill) */}
      <Reveal>
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            About {profile.name || 'Anil Shrestha'}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
            {profile.profession || 'Graphic Designer & Visual Creative.'}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {profile.headline
              ? profile.headline
              : isLoading
              ? 'Data is still loading...'
              : 'Turning complex brand narratives into coherent visual identities, digital interfaces, and tactile print systems.'}
          </p>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Portrait & Info Sidebar */}
        <div className="lg:col-span-5 space-y-6">
          <Reveal>
            <SpotlightCard className="p-2.5">
              <div className="aspect-[4/5] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10">
                <img
                  src={profile.profile_image_url || portraitImg}
                  alt={profile.name || 'Anil Shrestha'}
                  loading="lazy"
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal delay={0.05}>
            <SpotlightCard className="p-6 space-y-4">
              <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-950 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Studio Details</span>
              </h2>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/10 flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-sky-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 block">
                      Location
                    </span>
                    <span className="font-semibold text-zinc-950 dark:text-white text-xs truncate block">
                      {profile.location || 'Pokhara, Nepal'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/10 flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-sky-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 block">
                      Direct Email
                    </span>
                    <a
                      href={`mailto:${profile.email || 'inquiry@anilshrestha11.com.np'}`}
                      className="font-semibold text-blue-600 dark:text-sky-400 hover:underline text-xs truncate block"
                    >
                      {profile.email || 'inquiry@anilshrestha11.com.np'}
                    </a>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/10 flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 block">
                      Availability
                    </span>
                    <span className="font-semibold text-zinc-950 dark:text-white text-xs truncate block">
                      {profile.availability || 'Open for Select Projects'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/resume"
                  onClick={() => playClick()}
                  className="min-h-[46px] w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white font-semibold text-center text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Open Printable Resume (PDF)</span>
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>

        {/* Right Column: Live Biography, Focus Areas & Career Journey */}
        <div className="lg:col-span-7 space-y-6">
          <Reveal>
            <SpotlightCard className="p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white tracking-tight flex items-center gap-2">
                <Palette className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <span>Biography &amp; Design Philosophy</span>
              </h2>

              {profile.long_bio || profile.short_bio ? (
                <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {profile.short_bio && <p>{profile.short_bio}</p>}
                  {profile.long_bio && <p>{profile.long_bio}</p>}
                </div>
              ) : isLoading ? (
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  Data is still loading...
                </p>
              ) : (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Stay tuned — detailed studio biography is currently being updated.
                </p>
              )}
            </SpotlightCard>
          </Reveal>

          <Reveal delay={0.05}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SpotlightCard className="p-5 space-y-3">
                <div className="flex items-center gap-2 text-blue-600 dark:text-sky-400">
                  <Layers className="w-4 h-4" />
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Creative Focus</h3>
                </div>
                <ul className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 mt-0.5 shrink-0" />
                    <span>Brand Identity: Monograms, typography systems &amp; guidelines.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 mt-0.5 shrink-0" />
                    <span>Packaging &amp; Print: Label architecture, dielines &amp; pre-press.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 mt-0.5 shrink-0" />
                    <span>UI/UX Systems: Responsive product interfaces &amp; prototypes.</span>
                  </li>
                </ul>
              </SpotlightCard>

              <SpotlightCard className="p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <Award className="w-4 h-4" />
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Delivery Standards</h3>
                </div>
                <ul className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>Structured layout rhythm, clear hierarchy &amp; accessibility.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>Print-verified CMYK separation &amp; vector fidelity.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>Collaborative sprints for local and remote partners.</span>
                  </li>
                </ul>
              </SpotlightCard>
            </div>
          </Reveal>

          {/* Experience Timeline */}
          <Reveal delay={0.1}>
            <SpotlightCard className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/10">
                <div className="flex items-center gap-2.5 text-blue-600 dark:text-sky-400">
                  <Briefcase className="w-5 h-5" />
                  <div>
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                      Career Timeline
                    </h3>
                    <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
                      {isLoading && sortedExperience.length === 0
                        ? 'Data is still loading...'
                        : `${sortedExperience.length} experience record${sortedExperience.length === 1 ? '' : 's'}`}
                    </span>
                  </div>
                </div>

                {sortedExperience.length > 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setShowAllExperience((prev) => !prev);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>
                      {showAllExperience ? 'Collapse' : `Show All (${sortedExperience.length})`}
                    </span>
                    {showAllExperience ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              {isLoading && sortedExperience.length === 0 ? (
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 py-4">
                  Data is still loading...
                </p>
              ) : sortedExperience.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                  Stay tuned — career history entries are being updated.
                </p>
              ) : (
                <div className="space-y-3">
                  {visibleExperience.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10 space-y-1.5 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-zinc-950 dark:text-white text-sm">
                          {exp.position}
                        </h4>
                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-sky-950/60 text-blue-700 dark:text-sky-300 font-mono text-[11px] font-semibold tabular-nums">
                          {exp.start_date} – {exp.end_date || (exp.current ? 'Present' : '')}
                        </span>
                      </div>

                      <p className="text-zinc-600 dark:text-zinc-400 font-medium text-xs flex flex-wrap items-center gap-1.5">
                        <span>{exp.company}</span>
                        {exp.location && (
                          <>
                            <span className="text-zinc-300 dark:text-zinc-600">•</span>
                            <span className="text-zinc-500">{exp.location}</span>
                          </>
                        )}
                      </p>

                      {exp.description && (
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed pt-1">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                <span>Want to inspect real outcomes?</span>
                <Link
                  to="/work"
                  onClick={() => playClick()}
                  className="min-h-[38px] text-blue-600 dark:text-sky-400 font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <span>Browse Portfolio Works</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </div>
  );
};
