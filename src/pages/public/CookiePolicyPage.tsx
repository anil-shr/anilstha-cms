import React, { useEffect } from 'react';
import { updateSEO } from '../../lib/seo';
import { Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { Reveal } from '../../components/public/MotionPrimitives';
import { playClick } from '../../lib/soundEffects';
import { Sliders, ShieldCheck } from 'lucide-react';

export const CookiePolicyPage: React.FC<{ onOpenCookieSettings?: () => void }> = ({
  onOpenCookieSettings,
}) => {
  const { profile, cookieConsent } = useData();

  useEffect(() => {
    updateSEO({
      title: `Cookie Policy — ${profile.name || 'Anil Shrestha'}`,
      description: 'Explanation of essential storage and optional analytics consent.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/cookies' : '',
    });
  }, [profile]);

  return (
    <div className="min-h-screen py-12 md:py-20 text-zinc-900 dark:text-zinc-100 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10 text-left">
        <Reveal>
          <div className="pb-6 border-b border-zinc-200 dark:border-white/10 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
              Storage &amp; Consent
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Cookie Policy
            </h1>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Compliant with EU ePrivacy Directive &amp; Global Consent Standards
            </p>
          </div>
        </Reveal>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Current Status
            </span>
            <p className="text-sm font-bold text-zinc-950 dark:text-white">
              Analytics Tracking:{' '}
              <span
                className={
                  cookieConsent.analytics ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'
                }
              >
                {cookieConsent.analytics ? 'Enabled (Opted In)' : 'Disabled (Protected)'}
              </span>
            </p>
          </div>

          {onOpenCookieSettings && (
            <button
              type="button"
              onClick={() => {
                playClick();
                onOpenCookieSettings();
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Manage Cookie Settings</span>
            </button>
          )}
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              1. Cookies &amp; Local Browser Storage
            </h2>
            <p>
              Small local storage entries keep your theme choice, audio preferences, and consent settings consistent across visits without invasive tracking.
            </p>
          </section>

          <section className="space-y-4 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              2. Storage Categories
            </h2>
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200 dark:border-white/10 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>Strictly Necessary Storage</span>
                  </h3>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                    Required
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Stores your Light/Dark preference, audio toggle, and cookie consent status so the site behaves reliably.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200 dark:border-white/10 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                    <span>Analytics Storage (GA4)</span>
                  </h3>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-blue-100 dark:bg-sky-950/60 text-blue-800 dark:text-sky-300 font-semibold">
                    Optional Opt-In
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Evaluates aggregate traffic only after explicit consent is given.
                </p>
              </div>
            </div>
          </section>
        </div>

        <div className="pt-6 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span>
            © {new Date().getFullYear()} {profile.name || 'Anil Shrestha'}.
          </span>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:underline text-blue-600 dark:text-sky-400">
              Privacy
            </Link>
            <Link to="/terms" className="hover:underline text-blue-600 dark:text-sky-400">
              Terms
            </Link>
            <Link to="/contact" className="hover:underline text-blue-600 dark:text-sky-400">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
