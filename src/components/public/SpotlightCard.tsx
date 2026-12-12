import React from 'react';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 text-zinc-950 dark:text-white transition-all duration-200 hover:border-blue-500/40 dark:hover:border-sky-400/35 hover:shadow-sm ${className}`}
      {...props}
    >
      <div className="relative z-10 h-full w-full flex flex-col">{children}</div>
    </div>
  );
};
