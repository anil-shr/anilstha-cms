import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter, Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import {
  isSoundEnabled,
  setSoundEnabled,
  playClick,
  playNav,
  playToggle,
  playModal,
} from '../../lib/soundEffects';
import {
  Menu,
  X,
  Sun,
  Moon,
  ArrowUpRight,
  Search,
  Home,
  User,
  Wrench,
  Layers,
  Briefcase,
  Gamepad2,
  Mail,
  FileText,
  Volume2,
  VolumeX,
  Sparkles,
  Globe,
  BookOpen,
  LucideIcon,
} from 'lucide-react';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { BrandMonogram } from './BrandMonogram';
import { getNavItems, getSiteCopy } from '../../lib/siteDefaults';

const NAV_ICON_MAP: Record<string, LucideIcon> = {
  home: Home,
  briefcase: Briefcase,
  layers: Layers,
  wrench: Wrench,
  user: User,
  book: BookOpen,
  gamepad: Gamepad2,
  file: FileText,
  mail: Mail,
  sparkles: Sparkles,
  globe: Globe,
};

export const Navbar: React.FC<{
  onOpenCommandPalette?: () => void;
}> = ({ onOpenCommandPalette }) => {
  const { path, navigate } = useRouter();
  const { profile, siteSettings } = useData();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clickCount, setClickCount] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<{ enabled: boolean }>;
      if (custom.detail) setSoundOn(custom.detail.enabled);
    };
    window.addEventListener('sound-toggle-changed', handleSync);
    return () => window.removeEventListener('sound-toggle-changed', handleSync);
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playToggle();
  };

  // Triple-click on monogram opens /admin securely
  const handleLogoClick = () => {
    playNav();
    navigate('/');
    setClickCount((prev) => {
      const next = prev + 1;
      if (next >= 3) {
        navigate('/admin');
        return 0;
      }
      return next;
    });
    setTimeout(() => setClickCount(0), 1500);
  };

  const siteCopy = getSiteCopy(siteSettings);
  const navLinks = getNavItems(siteSettings)
    .filter((item) => item.visible)
    .map((item) => ({
      ...item,
      iconComponent: NAV_ICON_MAP[item.icon || ''] || Sparkles,
    }));

  // Lock body scroll and close on Escape when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const brandTitle = siteSettings?.fav_name || profile?.name || 'Anil Shrestha';

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#fafafa]/90 dark:bg-[#111113]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/10 transition-colors">
        <nav
          aria-label="Primary Navigation"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
        >
          {/* Left: Clean Brand Monogram & Single-Line Wordmark */}
          <button
            type="button"
            onClick={handleLogoClick}
            className="group flex items-center gap-2 sm:gap-2.5 text-left focus-visible:outline-none select-none cursor-pointer min-h-[44px] min-w-0"
            title={`${brandTitle} Portfolio (Triple-click for CMS)`}
          >
            {siteSettings?.logo_url ? (
              <img
                src={siteSettings.logo_url}
                alt={brandTitle}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-zinc-200 dark:border-white/10 transition-transform group-hover:scale-105 shrink-0"
              />
            ) : siteSettings?.logo_text && siteSettings.logo_text !== 'AS' ? (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-bold text-xs tracking-tight transition-transform group-hover:scale-105 shrink-0">
                {siteSettings.logo_text}
              </div>
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center transition-transform group-hover:scale-105 shrink-0 border border-zinc-800 dark:border-zinc-200">
                <BrandMonogram className="w-6 h-4" label={brandTitle} />
              </div>
            )}
            <span className="text-sm font-bold text-zinc-950 dark:text-white tracking-tight truncate">
              {brandTitle}
            </span>
          </button>

          {/* Center: Clean Editorial Underline Navigation */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive =
                link.to === '/' ? path === '/' : path === link.to || path.startsWith(`${link.to}/`);
              return (
                <Link
                  key={link.id || link.to}
                  to={link.to}
                  onClick={() => playNav()}
                  className={`relative px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-blue-600 dark:text-sky-400'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                      className="absolute inset-x-3 -bottom-[1px] h-[2px] bg-blue-600 dark:bg-sky-400 rounded-full"
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Right: Utilities & Primary Action (All mobile controls >= 44px) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={() => {
                  playModal();
                  onOpenCommandPalette();
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[38px] sm:px-3 flex items-center justify-center gap-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-zinc-100/80 dark:bg-white/5 hover:bg-zinc-200/80 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors cursor-pointer text-xs font-medium"
                title="Search Portfolio & Tools"
                aria-label="Open search palette"
              >
                <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden md:inline text-xs">Search</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSound}
              className="hidden sm:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors border border-zinc-200/80 dark:border-white/10 cursor-pointer"
              title={soundOn ? 'Sound Effects On' : 'Sound Effects Muted'}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundOn ? (
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-zinc-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                toggleTheme();
                playToggle();
              }}
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors border border-zinc-200/80 dark:border-white/10 cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>

            <Link
              to={siteCopy.nav_cta_url || '/contact'}
              onClick={() => playClick()}
              className="hidden sm:inline-flex h-[38px] px-4 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors active:scale-[0.98] items-center gap-1.5"
            >
              <span>{siteCopy.nav_cta_label || "Let's Work"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => {
                playModal();
                setMobileMenuOpen((prev) => !prev);
              }}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 cursor-pointer transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Slide-in Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-zinc-950/60 backdrop-blur-xs"
              aria-hidden="true"
            />

            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation Drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
              className="absolute top-0 right-0 bottom-0 w-80 max-w-[86vw] bg-white dark:bg-[#18181b] border-l border-zinc-200 dark:border-white/10 shadow-2xl flex flex-col justify-between p-5 overflow-y-auto z-10"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-white/10">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {siteSettings?.logo_url ? (
                      <img
                        src={siteSettings.logo_url}
                        alt={brandTitle}
                        className="w-9 h-9 rounded-lg object-cover border border-zinc-200 dark:border-white/10 shrink-0"
                      />
                    ) : siteSettings?.logo_text && siteSettings.logo_text !== 'AS' ? (
                      <div className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-bold text-xs shrink-0">
                        {siteSettings.logo_text}
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0 border border-zinc-800 dark:border-zinc-200">
                        <BrandMonogram className="w-6 h-4" label={brandTitle} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {brandTitle}
                      </h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {profile.profession || 'Graphic Designer & UI/UX'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMobileMenuOpen(false);
                    }}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
                    aria-label="Close menu drawer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Quick Controls inside Drawer */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      playToggle();
                    }}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-4 h-4 text-amber-400" />
                        <span>Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4 text-zinc-700" />
                        <span>Dark</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    {soundOn ? (
                      <>
                        <Volume2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                        <span>SFX</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-4 h-4 text-zinc-400" />
                        <span>Muted</span>
                      </>
                    )}
                  </button>

                  {onOpenCommandPalette && (
                    <button
                      type="button"
                      onClick={() => {
                        playModal();
                        setMobileMenuOpen(false);
                        onOpenCommandPalette();
                      }}
                      className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200/80 dark:border-white/10 transition-colors cursor-pointer"
                      aria-label="Open search palette"
                    >
                      <Search className="w-4 h-4" />
                      <span>Find</span>
                    </button>
                  )}
                </div>

                {/* Nav Links List (44px+ hit targets) */}
                <nav className="py-1 space-y-1 text-sm font-semibold" aria-label="Mobile Navigation">
                  {navLinks.map((link) => {
                    const Icon = link.iconComponent;
                    const isActive =
                      link.to === '/'
                        ? path === '/'
                        : path === link.to || path.startsWith(`${link.to}/`);
                    return (
                      <Link
                        key={link.id || link.to}
                        to={link.to}
                        onClick={() => {
                          playNav();
                          setMobileMenuOpen(false);
                        }}
                        className={`min-h-[46px] flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-colors ${
                          isActive
                            ? 'bg-blue-600 dark:bg-sky-400 text-white dark:text-zinc-950 font-bold'
                            : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{link.label}</span>
                        </div>
                        <ArrowUpRight className="w-4 h-4 opacity-60" />
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {/* Thumb-zone Drawer Footer CTA */}
              <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-white/10 space-y-2.5">
                <Link
                  to={siteCopy.nav_cta_url || '/contact'}
                  onClick={() => {
                    playClick();
                    setMobileMenuOpen(false);
                  }}
                  className="min-h-[48px] w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-zinc-950 font-bold text-center text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{siteCopy.mobile_drawer_cta_label || 'Start a Project'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                  {profile.location || 'Pokhara, Nepal'} • Remote Worldwide
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
