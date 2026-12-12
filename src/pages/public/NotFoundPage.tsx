import React, { useEffect } from 'react';
import { updateSEO } from '../../lib/seo';
import { Link } from '../../lib/router';
import { playClick } from '../../lib/soundEffects';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  useEffect(() => {
    updateSEO({
      title: '404: Page Not Found — Anil Shrestha',
      description: 'The requested page could not be located.',
      noindex: true,
    });
  }, []);

  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center px-6 py-24 text-center space-y-6 text-zinc-950 dark:text-zinc-100 transition-colors">
      <div className="space-y-2">
        <span className="text-xs font-mono text-blue-600 dark:text-sky-400 tracking-widest uppercase block font-semibold">
          HTTP 404
        </span>
        <h1 className="text-6xl sm:text-8xl font-bold tracking-tighter text-zinc-950 dark:text-white">
          404
        </h1>
      </div>

      <div className="max-w-md space-y-2">
        <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          Page Not Located
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          The link you followed may be expired or the route may have moved.
        </p>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-xs sm:max-w-none">
        <Link
          to="/"
          onClick={() => playClick()}
          className="min-h-[46px] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>
        <Link
          to="/work"
          onClick={() => playClick()}
          className="min-h-[46px] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Browse Work</span>
        </Link>
      </div>
    </div>
  );
};
