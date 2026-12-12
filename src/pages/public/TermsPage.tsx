import React, { useEffect } from 'react';
import { updateSEO } from '../../lib/seo';
import { Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { Reveal } from '../../components/public/MotionPrimitives';
import { FileCheck, ShieldAlert, Award, Globe } from 'lucide-react';

export const TermsPage: React.FC = () => {
  const { profile } = useData();

  useEffect(() => {
    updateSEO({
      title: `Terms & Conditions — ${profile.name || 'Anil Shrestha'}`,
      description: 'Standard terms of use and intellectual property terms.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/terms' : '',
    });
  }, [profile]);

  return (
    <div className="min-h-screen py-12 md:py-20 text-zinc-900 dark:text-zinc-100 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10 text-left">
        <Reveal>
          <div className="pb-6 border-b border-zinc-200 dark:border-white/10 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
              Legal Terms
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Terms &amp; Conditions
            </h1>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Governed by the Laws of Nepal &amp; International IP Conventions
            </p>
          </div>
        </Reveal>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 space-y-2 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
          <strong className="text-zinc-950 dark:text-white font-bold text-sm flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Scope of Terms</span>
          </strong>
          <p>
            These Terms govern browsing this portfolio, exploring interactive tools, and submitting inquiries. Client commissions are governed separately through signed project agreements.
          </p>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>1. Intellectual Property</span>
            </h2>
            <p>
              All displayed brand marks, case studies, packaging layouts, typography pairings, and UI visuals remain the intellectual property of{' '}
              <strong>{profile.name || 'Anil Shrestha'}</strong> and respective client partners under the Nepalese Copyright Act and Berne Convention.
            </p>
          </section>

          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>2. Transparent Representation</span>
            </h2>
            <p>
              Portfolio items represent authentic studio work and verified concepts. Final project timelines and deliverables are established per client contract.
            </p>
          </section>

          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>3. Availability &amp; External Links</span>
            </h2>
            <p>
              While we strive for continuous availability across portfolio pages and interactive tools, outbound links to external creative networks operate under their own respective privacy and service terms.
            </p>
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
            <Link to="/cookies" className="hover:underline text-blue-600 dark:text-sky-400">
              Cookies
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
