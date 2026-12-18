import type {
  SiteAnimationStyle,
  SiteSettings,
  ThemeToggleAnimationStyle,
  ThemeToggleButtonStyle,
} from '../types/database';

export const ANIMATION_STYLE_KEY = 'as_animation_style';
export const THEME_TOGGLE_ANIM_KEY = 'as_theme_toggle_animation';
export const THEME_TOGGLE_BTN_KEY = 'as_theme_toggle_button_style';
export const MOTION_CONFIG_EVENT = 'as-motion-config-changed';

export interface MotionSettings {
  animationStyle: SiteAnimationStyle;
  themeToggleAnimation: ThemeToggleAnimationStyle;
  themeToggleButtonStyle: ThemeToggleButtonStyle;
}

export const DEFAULT_MOTION_SETTINGS: MotionSettings = {
  animationStyle: 'editorial',
  themeToggleAnimation: 'circle-reveal',
  themeToggleButtonStyle: 'icon',
};

export const SITE_ANIMATION_OPTIONS: Array<{
  id: SiteAnimationStyle;
  label: string;
  description: string;
  durationLabel: string;
}> = [
  {
    id: 'editorial',
    label: 'Editorial Glide',
    description: 'Smooth refined deceleration with gentle vertical lift.',
    durationLabel: '0.45s',
  },
  {
    id: 'crisp',
    label: 'Crisp & Snappy',
    description: 'Fast, tight precision motion built for instant feel.',
    durationLabel: '0.24s',
  },
  {
    id: 'bouncy',
    label: 'Playful Spring',
    description: 'Lively spring settle with subtle energetic overshoot.',
    durationLabel: 'Spring',
  },
  {
    id: 'minimal',
    label: 'Soft Fade',
    description: 'Pure calm opacity dissolves with zero vertical movement.',
    durationLabel: '0.32s',
  },
  {
    id: 'none',
    label: 'Instant (Off)',
    description: 'No motion transitions for maximum speed & focus.',
    durationLabel: '0s',
  },
];

export const THEME_TOGGLE_ANIMATION_OPTIONS: Array<{
  id: ThemeToggleAnimationStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'circle-reveal',
    label: 'Radial Circle',
    description: 'Expands smoothly outward from the clicked toggle button.',
  },
  {
    id: 'crossfade',
    label: 'Silky Crossfade',
    description: 'Soft full-screen dissolve between light and dark palettes.',
  },
  {
    id: 'vertical-curtain',
    label: 'Curtain Wipe',
    description: 'Sweeps cleanly from top to bottom across the viewport.',
  },
  {
    id: 'diagonal-sweep',
    label: 'Diagonal Sweep',
    description: 'Wipes diagonally from the top corner with studio polish.',
  },
  {
    id: 'diamond',
    label: 'Diamond Iris',
    description: 'Geometric diamond reveal radiating from the button center.',
  },
  {
    id: 'instant',
    label: 'Instant Switch',
    description: 'Zero-delay immediate color flip without animation.',
  },
];

export const THEME_TOGGLE_BUTTON_OPTIONS: Array<{
  id: ThemeToggleButtonStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'icon',
    label: 'Compact Icon',
    description: 'Single crisp Sun / Moon button in the top bar.',
  },
  {
    id: 'label',
    label: 'Icon + Label',
    description: 'Button showing both icon and "Light" / "Dark" text.',
  },
  {
    id: 'segmented',
    label: 'Dual Switch',
    description: 'Two-option Sun | Moon toggle track with sliding indicator.',
  },
];

const VALID_ANIM_STYLES = new Set<SiteAnimationStyle>([
  'editorial',
  'crisp',
  'bouncy',
  'minimal',
  'none',
]);
const VALID_TOGGLE_ANIMS = new Set<ThemeToggleAnimationStyle>([
  'circle-reveal',
  'crossfade',
  'vertical-curtain',
  'diagonal-sweep',
  'diamond',
  'instant',
]);
const VALID_BTN_STYLES = new Set<ThemeToggleButtonStyle>(['icon', 'label', 'segmented']);

export function getMotionSettingsFromSite(siteSettings?: SiteSettings | null): MotionSettings {
  const ext = (siteSettings?.extended_settings || {}) as Record<string, unknown>;
  const rawAnim = ext.animation_style as SiteAnimationStyle | undefined;
  const rawToggleAnim = ext.theme_toggle_animation as ThemeToggleAnimationStyle | undefined;
  const rawBtnStyle = ext.theme_toggle_button_style as ThemeToggleButtonStyle | undefined;

  return {
    animationStyle: rawAnim && VALID_ANIM_STYLES.has(rawAnim) ? rawAnim : DEFAULT_MOTION_SETTINGS.animationStyle,
    themeToggleAnimation:
      rawToggleAnim && VALID_TOGGLE_ANIMS.has(rawToggleAnim)
        ? rawToggleAnim
        : DEFAULT_MOTION_SETTINGS.themeToggleAnimation,
    themeToggleButtonStyle:
      rawBtnStyle && VALID_BTN_STYLES.has(rawBtnStyle)
        ? rawBtnStyle
        : DEFAULT_MOTION_SETTINGS.themeToggleButtonStyle,
  };
}

export function readStoredMotionSettings(): MotionSettings {
  if (typeof window === 'undefined') return DEFAULT_MOTION_SETTINGS;
  try {
    const rawAnim = localStorage.getItem(ANIMATION_STYLE_KEY) as SiteAnimationStyle | null;
    const rawToggleAnim = localStorage.getItem(THEME_TOGGLE_ANIM_KEY) as ThemeToggleAnimationStyle | null;
    const rawBtnStyle = localStorage.getItem(THEME_TOGGLE_BTN_KEY) as ThemeToggleButtonStyle | null;
    return {
      animationStyle:
        rawAnim && VALID_ANIM_STYLES.has(rawAnim) ? rawAnim : DEFAULT_MOTION_SETTINGS.animationStyle,
      themeToggleAnimation:
        rawToggleAnim && VALID_TOGGLE_ANIMS.has(rawToggleAnim)
          ? rawToggleAnim
          : DEFAULT_MOTION_SETTINGS.themeToggleAnimation,
      themeToggleButtonStyle:
        rawBtnStyle && VALID_BTN_STYLES.has(rawBtnStyle)
          ? rawBtnStyle
          : DEFAULT_MOTION_SETTINGS.themeToggleButtonStyle,
    };
  } catch {
    return DEFAULT_MOTION_SETTINGS;
  }
}

export function persistMotionSettings(next: MotionSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ANIMATION_STYLE_KEY, next.animationStyle);
    localStorage.setItem(THEME_TOGGLE_ANIM_KEY, next.themeToggleAnimation);
    localStorage.setItem(THEME_TOGGLE_BTN_KEY, next.themeToggleButtonStyle);
    document.documentElement.setAttribute('data-motion', next.animationStyle);
    window.dispatchEvent(new CustomEvent(MOTION_CONFIG_EVENT, { detail: next }));
  } catch {
    // Ignore storage issues
  }
}

export function getMotionPreset(style: SiteAnimationStyle) {
  switch (style) {
    case 'crisp':
      return {
        duration: 0.24,
        pageDuration: 0.16,
        yOffset: 10,
        ease: [0.16, 1, 0.3, 1] as const,
        spring: { type: 'spring' as const, stiffness: 460, damping: 34, mass: 0.7 },
      };
    case 'bouncy':
      return {
        duration: 0.48,
        pageDuration: 0.26,
        yOffset: 18,
        ease: [0.34, 1.56, 0.64, 1] as const,
        spring: { type: 'spring' as const, stiffness: 320, damping: 20, mass: 0.8 },
      };
    case 'minimal':
      return {
        duration: 0.32,
        pageDuration: 0.18,
        yOffset: 0,
        ease: [0.22, 1, 0.36, 1] as const,
        spring: { type: 'spring' as const, stiffness: 300, damping: 32, mass: 0.9 },
      };
    case 'none':
      return {
        duration: 0,
        pageDuration: 0,
        yOffset: 0,
        ease: [0, 0, 1, 1] as const,
        spring: { duration: 0 },
      };
    case 'editorial':
    default:
      return {
        duration: 0.46,
        pageDuration: 0.22,
        yOffset: 14,
        ease: [0.22, 1, 0.36, 1] as const,
        spring: { type: 'spring' as const, stiffness: 360, damping: 30, mass: 0.85 },
      };
  }
}
