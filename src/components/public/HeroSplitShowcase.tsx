import React, { useRef } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { Link, useRouter } from '../../lib/router';
import { useTheme } from '../../context/ThemeContext';
import { playClick } from '../../lib/soundEffects';
import { BrandMonogram } from './BrandMonogram';
import { EASE_EDITORIAL } from './MotionPrimitives';
import { Profile, SiteSettings } from '../../types/database';
import { getHeroTools, getSiteCopy } from '../../lib/siteDefaults';
import heroMountainRealImg from '../../assets/images/hero_machapuchare_real_1797618300952.jpg';

interface HeroSplitShowcaseProps {
  profile: Profile;
  siteSettings?: SiteSettings | null;
  publishedCount: number;
  servicesCount: number;
  skillsCount: number;
  isLoading: boolean;
  onScrollDown?: () => void;
}

interface FloatingTool {
  id: string;
  label: string;
  fullName: string;
  linkTo: string;
  positionClass: string;
  restRotate: number;
  depth: number;
  floatDuration: number;
  floatDelay: number;
  darkSurface: string;
  lightSurface: string;
}

const DEFAULT_SLOT_STYLES: Array<Omit<FloatingTool, 'label' | 'fullName' | 'linkTo'>> = [
  {
    id: 'ps',
    positionClass: 'top-[6%] left-[12%] sm:left-[16%]',
    restRotate: -10,
    depth: 26,
    floatDuration: 4.4,
    floatDelay: 0,
    darkSurface: 'bg-[#001e36]/95 border-[#31a8ff]/60 text-[#31a8ff] shadow-[0_14px_30px_rgba(0,120,255,0.24)]',
    lightSurface: 'bg-[#001e36] border-[#31a8ff]/70 text-[#31a8ff] shadow-[0_16px_30px_rgba(2,132,199,0.22)]',
  },
  {
    id: 'ai',
    positionClass: 'top-[9%] right-[7%] sm:right-[9%]',
    restRotate: 9,
    depth: 32,
    floatDuration: 4.9,
    floatDelay: 0.4,
    darkSurface: 'bg-[#330000]/95 border-[#ff9a00]/60 text-[#ff9a00] shadow-[0_14px_30px_rgba(255,154,0,0.22)]',
    lightSurface: 'bg-[#330000] border-[#ff9a00]/75 text-[#ff9a00] shadow-[0_16px_30px_rgba(234,88,12,0.22)]',
  },
  {
    id: 'id',
    positionClass: 'bottom-[20%] left-[4%] sm:left-[6%]',
    restRotate: -8,
    depth: 22,
    floatDuration: 4.7,
    floatDelay: 0.8,
    darkSurface: 'bg-[#49021f]/95 border-[#ff3366]/60 text-[#ff3366] shadow-[0_14px_30px_rgba(255,51,102,0.22)]',
    lightSurface: 'bg-[#49021f] border-[#ff3366]/75 text-[#ff3366] shadow-[0_16px_30px_rgba(225,29,72,0.22)]',
  },
  {
    id: 'ae',
    positionClass: 'bottom-[6%] right-[22%] sm:right-[26%]',
    restRotate: 7,
    depth: 28,
    floatDuration: 5.1,
    floatDelay: 0.2,
    darkSurface: 'bg-[#00005b]/95 border-[#9999ff]/60 text-[#9999ff] shadow-[0_14px_30px_rgba(153,153,255,0.22)]',
    lightSurface: 'bg-[#00005b] border-[#9999ff]/75 text-[#9999ff] shadow-[0_16px_30px_rgba(79,70,229,0.22)]',
  },
  {
    id: 'figma',
    positionClass: 'bottom-[22%] right-[5%] sm:right-[7%]',
    restRotate: -6,
    depth: 36,
    floatDuration: 4.2,
    floatDelay: 0.6,
    darkSurface: 'bg-[#18181c]/95 border-white/20 text-white shadow-[0_16px_34px_rgba(0,0,0,0.45)]',
    lightSurface: 'bg-white/95 border-zinc-200/90 text-zinc-900 shadow-[0_16px_34px_rgba(15,23,42,0.12)]',
  },
];

const FigmaMark: React.FC = () => (
  <svg viewBox="0 0 38 57" className="w-5 h-7" aria-hidden="true">
    <path d="M19 28.5A9.5 9.5 0 1 1 28.5 19 9.5 9.5 0 0 1 19 28.5Z" fill="#1ABCFE" />
    <path d="M9.5 47.5A9.5 9.5 0 0 1 19 38v9.5a9.5 9.5 0 0 1-9.5 0Z" fill="#0ACF83" />
    <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19Z" fill="#FF7262" />
    <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5Z" fill="#F24E1E" />
    <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5Z" fill="#A259FF" />
  </svg>
);

const StylusPenGraphic: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <svg
    viewBox="0 0 140 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-16 h-16 sm:w-28 sm:h-28 lg:w-32 lg:h-32 drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="stylusBody" x1="22" y1="118" x2="118" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={isDark ? '#27272a' : '#18181b'} />
        <stop offset="45%" stopColor={isDark ? '#71717a' : '#52525b'} />
        <stop offset="65%" stopColor={isDark ? '#e4e4e7' : '#d4d4d8'} />
        <stop offset="100%" stopColor={isDark ? '#18181b' : '#27272a'} />
      </linearGradient>
      <linearGradient id="stylusTip" x1="16" y1="124" x2="36" y2="104" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e4e4e7" />
        <stop offset="100%" stopColor="#52525b" />
      </linearGradient>
    </defs>
    {/* Pen nib */}
    <path d="M16 124L25 103L37 115L16 124Z" fill="url(#stylusTip)" />
    <circle cx="16.5" cy="123.5" r="1.8" fill="#38bdf8" />
    {/* Metallic collar */}
    <path d="M25 103L30 98L42 110L37 115L25 103Z" fill="#a1a1aa" />
    {/* Main barrel */}
    <path
      d="M30 98L108 20C112 16 118 16 122 20C126 24 126 30 122 34L42 110L30 98Z"
      fill="url(#stylusBody)"
    />
    {/* Specular ridge */}
    <path d="M36 96L113 21" stroke="white" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
    {/* Side button accent */}
    <rect
      x="65"
      y="62"
      width="16"
      height="4"
      rx="2"
      transform="rotate(-45 65 62)"
      fill="#18181b"
      stroke="#94a3b8"
      strokeWidth="0.8"
    />
  </svg>
);

interface FloatingBadgeItemProps {
  tool: FloatingTool;
  isDark: boolean;
  smoothX: ReturnType<typeof useSpring>;
  smoothY: ReturnType<typeof useSpring>;
  shouldReduceMotion: boolean | null;
  onActivate: () => void;
}

const FloatingBadgeItem: React.FC<FloatingBadgeItemProps> = ({
  tool,
  isDark,
  smoothX,
  smoothY,
  shouldReduceMotion,
  onActivate,
}) => {
  const x = useTransform(smoothX, [-0.5, 0.5], [-tool.depth, tool.depth]);
  const y = useTransform(smoothY, [-0.5, 0.5], [-tool.depth * 0.8, tool.depth * 0.8]);

  return (
    <motion.div
      style={shouldReduceMotion ? undefined : { x, y }}
      className={`absolute ${tool.positionClass} z-30`}
    >
      <motion.button
        type="button"
        onClick={onActivate}
        aria-label={`Explore ${tool.fullName} skills`}
        title={tool.fullName}
        initial={{ opacity: 0, scale: 0.82, rotate: tool.restRotate }}
        animate={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, rotate: tool.restRotate }
            : {
                opacity: 1,
                scale: 1,
                rotate: [tool.restRotate, tool.restRotate + 2.2, tool.restRotate],
                y: [0, -7, 0],
              }
        }
        transition={{
          opacity: { duration: 0.4, delay: tool.floatDelay * 0.25 },
          scale: { duration: 0.4, delay: tool.floatDelay * 0.25, ease: EASE_EDITORIAL },
          y: {
            duration: tool.floatDuration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: tool.floatDelay,
          },
          rotate: {
            duration: tool.floatDuration * 1.15,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: tool.floatDelay,
          },
        }}
        whileHover={{
          scale: 1.14,
          y: -8,
          rotate: 0,
          transition: { duration: 0.18, ease: EASE_EDITORIAL },
        }}
        whileTap={{ scale: 0.96 }}
        className={`group relative w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl border backdrop-blur-md flex items-center justify-center font-sans font-extrabold text-sm sm:text-xl tracking-tight cursor-pointer select-none transition-shadow ${
          isDark ? tool.darkSurface : tool.lightSurface
        }`}
      >
        {tool.id === 'figma' && tool.label.toLowerCase() === 'figma' ? (
          <FigmaMark />
        ) : (
          <span className="text-xs sm:text-base">{tool.label}</span>
        )}

        {/* Subtle tooltip on hover */}
        <span
          className={`pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-mono font-semibold shadow-sm ${
            isDark
              ? 'bg-zinc-900 text-zinc-100 border border-white/15'
              : 'bg-zinc-900 text-white'
          }`}
        >
          {tool.fullName}
        </span>
      </motion.button>
    </motion.div>
  );
};

export const HeroSplitShowcase: React.FC<HeroSplitShowcaseProps> = ({
  profile,
  siteSettings,
  publishedCount,
  servicesCount,
  skillsCount,
  isLoading,
  onScrollDown,
}) => {
  const siteCopy = getSiteCopy(siteSettings);
  const resolvedTools: FloatingTool[] = getHeroTools(siteSettings)
    .filter((t) => t.visible)
    .map((badge, index) => {
      const slot =
        DEFAULT_SLOT_STYLES.find((s) => s.id === badge.id) ||
        DEFAULT_SLOT_STYLES[index % DEFAULT_SLOT_STYLES.length];
      return {
        ...slot,
        id: badge.id,
        label: badge.label,
        fullName: badge.fullName,
        linkTo: badge.linkTo || '/skills',
      };
    });
  const { theme } = useTheme();
  const { navigate } = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const isDark = theme === 'dark';

  // Motion values for 60fps cursor tracking inside right interactive stage
  const rawMouseX = useMotionValue(0);
  const rawMouseY = useMotionValue(0);
  const smoothX = useSpring(rawMouseX, { stiffness: 140, damping: 20, mass: 0.6 });
  const smoothY = useSpring(rawMouseY, { stiffness: 140, damping: 20, mass: 0.6 });

  const cardRotateX = useTransform(smoothY, [-0.5, 0.5], [14, -14]);
  const cardRotateY = useTransform(smoothX, [-0.5, 0.5], [-16, 16]);
  const cardShiftX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const cardShiftY = useTransform(smoothY, [-0.5, 0.5], [-12, 12]);
  const mountainX = useTransform(smoothX, [-0.5, 0.5], [-12, 12]);
  const mountainY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);
  const orbitX = useTransform(smoothX, [-0.5, 0.5], [-18, 18]);
  const orbitY = useTransform(smoothY, [-0.5, 0.5], [-14, 14]);
  const stylusX = useTransform(smoothX, [-0.5, 0.5], [-34, 34]);
  const stylusY = useTransform(smoothY, [-0.5, 0.5], [-26, 26]);
  const sheenBg = useTransform(
    [smoothX, smoothY],
    ([lx, ly]: number[]) =>
      `radial-gradient(circle at ${50 + lx * 55}% ${50 + ly * 55}%, rgba(56, 189, 248, 0.22), transparent 62%)`
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || e.pointerType === 'touch') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawMouseX.set(Math.max(-0.5, Math.min(0.5, nx)));
    rawMouseY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handlePointerLeave = () => {
    rawMouseX.set(0);
    rawMouseY.set(0);
  };

  const primaryLabel = profile.primary_cta_label || 'Explore My Work';
  const primaryUrl = profile.primary_cta_url || '/work';
  const secondaryLabel = profile.secondary_cta_label || 'View Services';
  const secondaryUrl = profile.secondary_cta_url || '/services';

  const renderHeadline = () => {
    if (profile.hero_heading && profile.hero_heading.trim().length > 0) {
      const words = profile.hero_heading.trim().split(' ');
      if (words.length >= 2) {
        const targetWord = (siteCopy.hero_highlight_word || '').trim().toLowerCase();
        const foundIdx = targetWord
          ? words.findIndex((w) => w.replace(/[^a-z0-9]/gi, '').toLowerCase() === targetWord)
          : -1;
        const highlightIdx = foundIdx >= 0 ? foundIdx : Math.max(0, words.length - 2);
        return (
          <>
            {words.slice(0, highlightIdx).join(' ')}{' '}
            <span className="font-serif-italic font-normal text-blue-600 dark:text-sky-400">
              {words[highlightIdx]}
            </span>{' '}
            {words.slice(highlightIdx + 1).join(' ')}
          </>
        );
      }
      return profile.hero_heading;
    }

    return (
      <>
        Creative designer turning ideas into{' '}
        <span className="font-serif-italic font-normal text-blue-600 dark:text-sky-400">
          {siteCopy.hero_highlight_word || 'visual'}
        </span>{' '}
        experiences.
      </>
    );
  };

  return (
    <section
      aria-label="Hero Showcase"
      className={`relative w-full overflow-hidden border-b border-zinc-200/80 dark:border-white/10 transition-colors duration-300 ${
        isDark ? 'bg-[#07080b] text-white' : 'bg-[#fafafa] text-zinc-950'
      }`}
    >
      {/* Unified Ambient Studio Topographic Lines & Soft Diagonal Light Planes */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        <svg
          viewBox="0 0 1440 720"
          preserveAspectRatio="none"
          className={`w-full h-full opacity-[0.06] ${isDark ? 'text-white' : 'text-zinc-900'}`}
        >
          <path
            d="M-60,540 C160,440 310,640 600,490 C840,360 980,190 1480,120"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M-60,595 C190,495 340,685 630,535 C870,405 1010,235 1480,165"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M-60,650 C220,550 370,720 660,580 C900,450 1040,280 1480,210"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <line x1="0" y1="700" x2="980" y2="-40" stroke="currentColor" strokeWidth="1" opacity="0.35" />
        </svg>

        {/* Single Real Machapuchare Mountain Panorama — identical peak silhouette across Light & Dark mode */}
        <motion.div
          style={shouldReduceMotion ? undefined : { x: mountainX, y: mountainY }}
          className="absolute inset-0 -inset-x-6 -inset-y-4 pointer-events-none select-none overflow-hidden"
        >
          <img
            src={heroMountainRealImg}
            alt=""
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="sync"
            className={`w-full h-full object-cover object-[72%_32%] transition-[filter,opacity] duration-500 ${
              isDark
                ? 'opacity-55 brightness-90 contrast-105 saturate-[0.75]'
                : 'opacity-45 brightness-[1.16] contrast-[0.95] saturate-[0.6]'
            }`}
          />
          {/* Measured horizontal & vertical atmospheric washes keeping left typography sharp and peak real */}
          <div
            className={`absolute inset-0 transition-colors duration-500 ${
              isDark
                ? 'bg-gradient-to-r from-[#07080b] via-[#07080b]/78 to-[#07080b]/20'
                : 'bg-gradient-to-r from-[#fafafa] via-[#fafafa]/82 to-[#fafafa]/20'
            }`}
          />
          <div
            className={`absolute inset-0 transition-colors duration-500 ${
              isDark
                ? 'bg-gradient-to-t from-[#07080b] via-transparent to-[#07080b]/55'
                : 'bg-gradient-to-t from-[#fafafa] via-transparent to-[#fafafa]/45'
            }`}
          />
        </motion.div>
      </div>

      {/* Main Centered Two-Column Content */}
      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* LEFT COLUMN: Editorial Typographic Hierarchy & Live Stats */}
        <div className="lg:col-span-6 px-4 sm:px-6 lg:px-8 lg:pr-10 py-10 sm:py-16 lg:py-20 flex flex-col justify-between">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            className="space-y-5 sm:space-y-6 text-left"
          >
            {/* Unboxed Eyebrow with Architectural Hairline */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em]">
              <span className="font-semibold text-zinc-950 dark:text-white">
                {profile.name || 'Anil Shrestha'}
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                /
              </span>
              <span className="text-zinc-600 dark:text-zinc-400">
                {profile.profession || 'Graphic Designer & Freelancer'}
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:block h-[1px] flex-1 max-w-[64px] bg-zinc-300 dark:bg-zinc-800"
              />
            </div>

            {/* Oversized Balanced Headline */}
            <h1 className="text-[2.15rem] sm:text-5xl xl:text-[3.5rem] font-extrabold tracking-tight leading-[1.06] text-balance text-zinc-950 dark:text-white">
              {renderHeadline()}
            </h1>

            {/* Lead Subtitle */}
            <p className="text-sm sm:text-base leading-relaxed max-w-lg text-zinc-600 dark:text-zinc-400">
              {profile.hero_description
                ? profile.hero_description
                : isLoading
                ? siteCopy.empty_loading_text || 'Data is still loading...'
                : 'Crafting meaningful visual identities, intuitive web & mobile interfaces, impactful marketing designs, and precision print solutions for brands in Nepal and worldwide.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                to={primaryUrl}
                onClick={() => playClick()}
                className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 group bg-blue-600 hover:bg-blue-700 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-zinc-950 shadow-lg shadow-blue-600/20 dark:shadow-sky-500/20"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <Link
                to={secondaryUrl}
                onClick={() => playClick()}
                className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold border transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2 bg-white hover:bg-zinc-100 text-zinc-900 border-zinc-300/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] dark:text-zinc-100 dark:border-white/15"
              >
                <LayoutGrid className="w-4 h-4 opacity-75" />
                <span>{secondaryLabel}</span>
              </Link>
            </div>
          </motion.div>

          {/* Clean Hairline-Divided Live Telemetry Row (100% Real Data) */}
          {siteCopy.show_hero_stats !== false && (
            <div className="mt-8 sm:mt-10 pt-5 sm:pt-6 border-t border-zinc-200 dark:border-white/10 grid grid-cols-3 gap-2.5 sm:gap-4 text-left">
              <div className="pr-2 sm:pr-3 border-r border-zinc-200 dark:border-white/10">
                <span className="text-lg sm:text-2xl font-extrabold tabular-nums block text-zinc-950 dark:text-white">
                  {isLoading && publishedCount === 0 ? '...' : publishedCount}
                </span>
                <span className="text-[10px] sm:text-[11px] font-medium block mt-0.5 leading-tight text-zinc-600 dark:text-zinc-400">
                  {siteCopy.hero_stats_projects_label || 'Published Works'}
                </span>
              </div>

              <div className="pr-2 sm:pr-3 border-r border-zinc-200 dark:border-white/10">
                <span className="text-lg sm:text-2xl font-extrabold tabular-nums block text-zinc-950 dark:text-white">
                  {isLoading && servicesCount === 0 ? '...' : servicesCount}
                </span>
                <span className="text-[10px] sm:text-[11px] font-medium block mt-0.5 leading-tight text-zinc-600 dark:text-zinc-400">
                  {siteCopy.hero_stats_services_label || 'Core Services'}
                </span>
              </div>

              <div>
                <span className="text-lg sm:text-2xl font-extrabold tabular-nums block text-zinc-950 dark:text-white">
                  {isLoading && skillsCount === 0 ? '...' : skillsCount}
                </span>
                <span className="text-[10px] sm:text-[11px] font-medium block mt-0.5 leading-tight text-zinc-600 dark:text-zinc-400">
                  {siteCopy.hero_stats_skills_label || 'Design Tools'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Mouse-Reactive Hovering 3D Studio Stage (Unified with Theme) */}
        <div
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="lg:col-span-6 relative min-h-[340px] sm:min-h-[480px] lg:min-h-[560px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center overflow-hidden"
          style={{ perspective: 1100 }}
        >
          {/* Layer 1: Elliptical Orbit & Studio Drafting Registration Marks */}
          <motion.div
            style={shouldReduceMotion ? undefined : { x: orbitX, y: orbitY }}
            className="absolute inset-0 pointer-events-none flex items-center justify-center"
            aria-hidden="true"
          >
            <svg viewBox="0 0 500 400" className="w-[92%] max-w-[460px] h-auto overflow-visible">
              <ellipse
                cx="250"
                cy="205"
                rx="208"
                ry="88"
                transform="rotate(-14 250 205)"
                fill="none"
                stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)'}
                strokeWidth="1"
              />
              {/* Precision crosshairs */}
              <g stroke={isDark ? 'rgba(255,255,255,0.35)' : 'rgba(15,23,42,0.3)'} strokeWidth="1.2">
                <line x1="22" y1="210" x2="34" y2="210" />
                <line x1="28" y1="204" x2="28" y2="216" />
                <line x1="462" y1="190" x2="474" y2="190" />
                <line x1="468" y1="184" x2="468" y2="196" />
              </g>
              {/* Minimalist 4x3 dot matrix */}
              <g fill={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.16)'}>
                {[0, 1, 2, 3].map((col) =>
                  [0, 1, 2].map((row) => (
                    <circle key={`${col}-${row}`} cx={435 + col * 10} cy={44 + row * 10} r="1.4" />
                  ))
                )}
              </g>
            </svg>
          </motion.div>

          {/* Layer 2: Central 3D Tilting Frosted "AS" Studio Monolith Card */}
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : {
                    rotateX: cardRotateX,
                    rotateY: cardRotateY,
                    x: cardShiftX,
                    y: cardShiftY,
                    transformStyle: 'preserve-3d',
                  }
            }
            initial={{ opacity: 0, scale: 0.94, rotateZ: -6 }}
            animate={
              shouldReduceMotion
                ? { opacity: 1, scale: 1, rotateZ: -6 }
                : { opacity: 1, scale: 1, rotateZ: [-6, -4.5, -6] }
            }
            transition={{
              opacity: { duration: 0.45, ease: EASE_EDITORIAL },
              scale: { duration: 0.45, ease: EASE_EDITORIAL },
              rotateZ: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
            }}
            whileHover={{ scale: 1.03 }}
            className={`relative z-20 w-[200px] sm:w-[272px] aspect-square rounded-3xl border overflow-hidden flex flex-col items-center justify-end p-5 sm:p-7 select-none transition-colors duration-300 ${
              isDark
                ? 'bg-[#0c0e13]/90 border-white/15 text-white shadow-[0_30px_70px_rgba(0,0,0,0.75)] backdrop-blur-xl'
                : 'bg-white/94 border-zinc-200/90 text-zinc-950 shadow-[0_28px_65px_rgba(15,23,42,0.16)] backdrop-blur-xl'
            }`}
          >
            {/* Dynamic cursor specular glow */}
            {!shouldReduceMotion && (
              <motion.div
                style={{ background: sheenBg }}
                className="absolute inset-0 pointer-events-none z-10"
                aria-hidden="true"
              />
            )}

            {/* Inner top matching Machapuchare peak photo header inside card */}
            <div className="absolute inset-x-0 top-0 h-[58%] pointer-events-none overflow-hidden">
              <img
                src={heroMountainRealImg}
                alt=""
                referrerPolicy="no-referrer"
                decoding="async"
                className={`w-full h-full object-cover object-[70%_28%] transition-[filter,opacity] duration-500 ${
                  isDark ? 'opacity-75 brightness-95' : 'opacity-50 brightness-110 saturate-75'
                }`}
              />
              <div
                className={`absolute inset-0 ${
                  isDark
                    ? 'bg-gradient-to-b from-transparent via-[#0c0e13]/40 to-[#0c0e13]'
                    : 'bg-gradient-to-b from-transparent via-white/45 to-white'
                }`}
              />
            </div>

            {/* Crisp AS Monogram + Studio Name Lockup */}
            <div className="relative z-20 flex flex-col items-center text-center gap-2 sm:gap-2.5 pb-1">
              <BrandMonogram
                className={`w-20 h-14 sm:w-28 sm:h-[72px] ${
                  isDark ? 'text-white' : 'text-zinc-950'
                }`}
                label={profile.name || 'AS Monogram'}
              />
              <div className="space-y-0.5">
                <p
                  className={`text-xs sm:text-sm font-bold tracking-[0.22em] uppercase ${
                    isDark ? 'text-zinc-100' : 'text-zinc-900'
                  }`}
                >
                  {(profile.name || 'ANIL SHRESTHA').toUpperCase()}
                </p>
                <p
                  className={`text-[9px] sm:text-[10px] font-mono tracking-[0.26em] uppercase ${
                    isDark ? 'text-zinc-400' : 'text-zinc-500'
                  }`}
                >
                  {siteCopy.hero_card_subtitle || 'GRAPHIC DESIGNER'}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Layer 3A: Floating Mouse-Parallax Creative Software Tiles */}
          <div className="absolute inset-0 max-w-[520px] max-h-[480px] m-auto pointer-events-none">
            <div className="relative w-full h-full pointer-events-auto">
              {resolvedTools.map((tool) => (
                <FloatingBadgeItem
                  key={tool.id}
                  tool={tool}
                  isDark={isDark}
                  smoothX={smoothX}
                  smoothY={smoothY}
                  shouldReduceMotion={shouldReduceMotion}
                  onActivate={() => {
                    playClick();
                    navigate(tool.linkTo || '/skills');
                  }}
                />
              ))}

              {/* Layer 3B: Hovering Digital Stylus Pen */}
              <motion.div
                style={shouldReduceMotion ? undefined : { x: stylusX, y: stylusY }}
                className="absolute top-[34%] right-[12%] sm:right-[15%] z-30 pointer-events-none"
              >
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: [0, -9, 0], rotate: [0, 3, 0] }
                  }
                  transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <StylusPenGraphic isDark={isDark} />
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Center Mouse Scroll Indicator */}
      {onScrollDown && siteCopy.show_hero_scroll_cue !== false && (
        <button
          type="button"
          onClick={() => {
            playClick();
            onScrollDown();
          }}
          aria-label="Scroll to featured sections"
          className="hidden lg:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-1 cursor-pointer group"
        >
          <span className="w-5 h-8 rounded-full border-2 border-zinc-400/70 dark:border-zinc-500/70 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xs flex items-start justify-center p-1 transition-colors group-hover:border-blue-600 dark:group-hover:border-sky-400">
            <motion.span
              animate={shouldReduceMotion ? undefined : { y: [0, 7, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="w-1 h-1.5 rounded-full bg-zinc-700 dark:bg-zinc-200 group-hover:bg-blue-600 dark:group-hover:bg-sky-400"
            />
          </span>
        </button>
      )}
    </section>
  );
};
