import React from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { playToggle } from '../../lib/soundEffects';
import type { ThemeToggleButtonStyle } from '../../types/database';

interface ThemeToggleButtonProps {
  styleOverride?: ThemeToggleButtonStyle;
  compactMobile?: boolean;
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  styleOverride,
  compactMobile = false,
  className = '',
}) => {
  const { theme, toggleTheme, setThemeWithTransition, toggleButtonStyle } = useTheme();
  const mode = styleOverride || toggleButtonStyle;
  const isDark = theme === 'dark';

  if (mode === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Color theme switch"
        className={`relative inline-flex items-center p-1 rounded-lg bg-zinc-100/90 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/10 ${className}`}
      >
        <button
          type="button"
          onClick={(e) => {
            if (isDark) {
              setThemeWithTransition('light', e);
              playToggle();
            }
          }}
          aria-pressed={!isDark}
          aria-label="Light mode"
          className={`relative z-10 min-h-[30px] px-2.5 rounded-md inline-flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            !isDark
              ? 'text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {!isDark && (
            <motion.span
              layoutId="theme-segmented-active"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-md bg-white shadow-xs border border-zinc-200/70"
            />
          )}
          <Sun className="w-3.5 h-3.5 text-amber-500" />
          <span className={compactMobile ? 'hidden sm:inline' : 'inline'}>Light</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            if (!isDark) {
              setThemeWithTransition('dark', e);
              playToggle();
            }
          }}
          aria-pressed={isDark}
          aria-label="Dark mode"
          className={`relative z-10 min-h-[30px] px-2.5 rounded-md inline-flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            isDark
              ? 'text-white'
              : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          {isDark && (
            <motion.span
              layoutId="theme-segmented-active"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-md bg-zinc-800 shadow-xs border border-white/10"
            />
          )}
          <Moon className="w-3.5 h-3.5 text-sky-400" />
          <span className={compactMobile ? 'hidden sm:inline' : 'inline'}>Dark</span>
        </button>
      </div>
    );
  }

  if (mode === 'label') {
    return (
      <button
        type="button"
        onClick={(e) => {
          toggleTheme(e);
          playToggle();
        }}
        title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
        aria-label="Toggle color theme"
        className={`min-h-[40px] sm:min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100/80 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 ${className}`}
      >
        <motion.span
          key={theme}
          initial={{ rotate: -45, scale: 0.7, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="inline-flex"
        >
          {isDark ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-zinc-700" />
          )}
        </motion.span>
        <span>{isDark ? 'Light' : 'Dark'}</span>
      </button>
    );
  }

  // Default compact icon button
  return (
    <button
      type="button"
      onClick={(e) => {
        toggleTheme(e);
        playToggle();
      }}
      title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
      aria-label="Toggle color theme"
      className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] inline-flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors active:scale-[0.95] cursor-pointer shrink-0 ${className}`}
    >
      <motion.span
        key={theme}
        initial={{ rotate: -55, scale: 0.65, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.22 }}
        className="inline-flex"
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-700" />
        )}
      </motion.span>
    </button>
  );
};
