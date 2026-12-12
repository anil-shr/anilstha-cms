import React from 'react';

export const ProjectCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white dark:bg-[#18181b] rounded-2xl border border-zinc-200 dark:border-white/10 overflow-hidden animate-pulse text-left">
      <div className="aspect-[4/3] bg-zinc-200 dark:bg-white/5 w-full" />
      <div className="p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="h-3.5 bg-zinc-200 dark:bg-white/10 rounded w-24" />
          <div className="h-3.5 bg-zinc-200 dark:bg-white/10 rounded w-12" />
        </div>
        <div className="space-y-2">
          <div className="h-5 bg-zinc-200 dark:bg-white/10 rounded w-3/4" />
          <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-full" />
          <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-2/3" />
        </div>
      </div>
    </div>
  );
};

export const ProjectGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <div className="space-y-4">
      <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
        Data is still loading...
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {Array.from({ length: count }).map((_, idx) => (
          <ProjectCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
};

export const ProjectDetailSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10 animate-pulse text-left">
      <div className="flex items-center justify-between">
        <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-32" />
        <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-20" />
      </div>

      <div className="aspect-[16/9] bg-zinc-200 dark:bg-white/10 rounded-2xl w-full" />

      <div className="space-y-4">
        <div className="h-8 bg-zinc-200 dark:bg-white/10 rounded w-2/3" />
        <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-full max-w-2xl" />
        <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-4/5 max-w-xl" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-6 bg-zinc-100 dark:bg-white/5 rounded-2xl">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="h-3 bg-zinc-200 dark:bg-white/10 rounded w-16" />
            <div className="h-5 bg-zinc-200 dark:bg-white/10 rounded w-24" />
          </div>
        ))}
      </div>

      <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
        Data is still loading...
      </p>
    </div>
  );
};

export const ContentBlockSkeleton: React.FC = () => {
  return (
    <div className="space-y-4 animate-pulse text-left p-6 bg-white dark:bg-[#18181b] rounded-2xl border border-zinc-200 dark:border-white/10">
      <div className="h-5 bg-zinc-200 dark:bg-white/10 rounded w-1/3" />
      <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-full" />
      <div className="h-4 bg-zinc-200 dark:bg-white/10 rounded w-5/6" />
      <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 pt-1">
        Data is still loading...
      </p>
    </div>
  );
};
