import React, { useEffect } from 'react';
import { updateSEO } from '../../lib/seo';
import { Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { Reveal } from '../../components/public/MotionPrimitives';
import { Lock, FileText, CheckCircle2, Mail, Globe, MapPin } from 'lucide-react';

export const PrivacyPolicyPage: React.FC = () => {
  const { profile } = useData();

  useEffect(() => {
    updateSEO({
      title: `Privacy Policy — ${profile.name || 'Anil Shrestha'}`,
      description:
        'Privacy policy outlining data minimization, inquiry handling, analytics consent, and visitor rights.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/privacy' : '',
    });
  }, [profile]);

  return (
    <div className="min-h-screen py-12 md:py-20 text-zinc-900 dark:text-zinc-100 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10 text-left">
        <Reveal>
          <div className="pb-6 border-b border-zinc-200 dark:border-white/10 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
              Legal &amp; Privacy
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Privacy Policy
            </h1>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Compliant with Nepal Privacy Act (2075), GDPR &amp; CCPA
            </p>
          </div>
        </Reveal>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Data Controller</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-zinc-600 dark:text-zinc-300">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
              <span>
                <strong>Studio:</strong> {profile.name || 'Anil Shrestha'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-zinc-400 shrink-0" />
              <span>
                <strong>Location:</strong> {profile.location || 'Pokhara, Nepal'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className="truncate">
                <strong>Email:</strong> {profile.email || 'inquiry@anilshrestha11.com.np'}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>1. Data Minimization &amp; Information Collected</span>
            </h2>
            <p>
              We practice strict <strong>data minimization</strong>. General visitors do not need to register, and only information knowingly submitted via the contact form is stored:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-zinc-600 dark:text-zinc-400">
              <li>
                <strong>Contact Identity:</strong> Name and email address.
              </li>
              <li>
                <strong>Inquiry Content:</strong> Service interest, timeline selection, and message.
              </li>
              <li>
                <strong>Metadata:</strong> Submission timestamp used to sequence inquiries.
              </li>
            </ul>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Personal contact records are never sold or shared with third-party data brokers.</span>
            </p>
          </section>

          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              2. Lawful Use of Inquiries
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>Responding directly to freelance or employment inquiries.</li>
              <li>Preparing project proposals, timelines, and agreements.</li>
              <li>Maintaining administrative records of client correspondence.</li>
            </ul>
          </section>

          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              3. Analytics &amp; Cookie Consent
            </h2>
            <p>
              Optional Google Analytics 4 measurement runs only when explicit consent is granted via the Cookie Preferences banner.
            </p>
            <div>
              <Link to="/cookies" className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline">
                View Cookie Policy →
              </Link>
            </div>
          </section>

          <section className="space-y-3 p-6 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              4. Visitor Data Rights &amp; Erasure
            </h2>
            <p>
              You may request access, correction, or immediate deletion of submitted correspondence anytime by writing to{' '}
              <a
                href={`mailto:${profile.email || 'inquiry@anilshrestha11.com.np'}`}
                className="text-blue-600 dark:text-sky-400 underline"
              >
                {profile.email || 'inquiry@anilshrestha11.com.np'}
              </a>
              .
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span>
            © {new Date().getFullYear()} {profile.name || 'Anil Shrestha'}.
          </span>
          <div className="flex gap-4">
            <Link to="/terms" className="hover:underline text-blue-600 dark:text-sky-400">
              Terms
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
