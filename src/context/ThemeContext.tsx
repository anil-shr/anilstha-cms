import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { flushSync } from 'react-dom';
import type {
  SiteAnimationStyle,
  ThemeToggleAnimationStyle,
  ThemeToggleButtonStyle,
} from '../types/database';
import {
  MOTION_CONFIG_EVENT,
  readStoredMotionSettings,
  type MotionSettings,
} from '../lib/motionConfig';

type Theme = 'dark' | 'light';

export type ThemeToggleOrigin =
  | React.MouseEvent<HTMLElement>
  | { x: number; y: number }
  | undefined;

interface ThemeContextType {
  theme: Theme;
  toggleTheme: (origin?: ThemeToggleOrigin, overrideAnim?: ThemeToggleAnimationStyle) => void;
  setTheme: (t: Theme) => void;
  setThemeWithTransition: (
    t: Theme,
    origin?: ThemeToggleOrigin,
    overrideAnim?: ThemeToggleAnimationStyle
  ) => void;
  animationStyle: SiteAnimationStyle;
  toggleAnimationStyle: ThemeToggleAnimationStyle;
  toggleButtonStyle: ThemeToggleButtonStyle;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  toggleTheme: () => {},
  setTheme: () => {},
  setThemeWithTransition: () => {},
  animationStyle: 'editorial',
  toggleAnimationStyle: 'circle-reveal',
  toggleButtonStyle: 'icon',
});

function applyThemeDom(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const body = document.body;

  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    body.classList.add('dark');
    body.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    body.classList.remove('dark');
    body.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
  try {
    localStorage.setItem('portfolio-theme', theme);
  } catch {
    // Ignore storage quota issues
  }
}

function resolveOriginCoordinates(origin?: ThemeToggleOrigin): { x: number; y: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (!origin) {
    return { x: Math.max(0, vw - 48), y: 32 };
  }
  if ('x' in origin && 'y' in origin && !('currentTarget' in origin)) {
    return { x: origin.x, y: origin.y };
  }
  const ev = origin as React.MouseEvent<HTMLElement>;
  if (ev.currentTarget instanceof HTMLElement) {
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }
  if (typeof ev.clientX === 'number' && (ev.clientX > 0 || ev.clientY > 0)) {
    return { x: ev.clientX, y: ev.clientY };
  }
  return { x: Math.max(0, vw - 48), y: 32 };
}

function buildKeyframesForStyle(
  style: ThemeToggleAnimationStyle,
  x: number,
  y: number,
  vw: number,
  vh: number
): { keyframes: Keyframe[]; duration: number; easing: string } {
  const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
  const px = (x / Math.max(1, vw)) * 100;
  const py = (y / Math.max(1, vh)) * 100;

  switch (style) {
    case 'crossfade':
      return {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        duration: 400,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'vertical-curtain':
      return {
        keyframes: [
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)' },
        ],
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'diagonal-sweep':
      return {
        keyframes: [
          { clipPath: 'polygon(0 0, 0 0, 0 0)' },
          { clipPath: 'polygon(0 0, 220% 0, 0 220%)' },
        ],
        duration: 540,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'diamond': {
      const span = Math.max(endRadius / Math.max(1, vw), endRadius / Math.max(1, vh)) * 145;
      return {
        keyframes: [
          { clipPath: `polygon(${px}% ${py}%, ${px}% ${py}%, ${px}% ${py}%, ${px}% ${py}%)` },
          {
            clipPath: `polygon(${px}% ${py - span}%, ${px + span}% ${py}%, ${px}% ${py + span}%, ${px - span}% ${py}%)`,
          },
        ],
        duration: 520,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      };
    }
    case 'circle-reveal':
    default:
      return {
        keyframes: [
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` },
        ],
        duration: 500,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      };
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('portfolio-theme') as Theme | null;
      if (saved === 'dark' || saved === 'light') return saved;
      return 'dark';
    }
    return 'dark';
  });

  const [motionConfig, setMotionConfig] = useState<MotionSettings>(() => readStoredMotionSettings());

  const themeRef = useRef<Theme>(theme);
  themeRef.current = theme;
  const motionRef = useRef<MotionSettings>(motionConfig);
  motionRef.current = motionConfig;

  useEffect(() => {
    applyThemeDom(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', motionConfig.animationStyle);
  }, [motionConfig.animationStyle]);

  useEffect(() => {
    const handleConfigChange = (e: Event) => {
      const custom = e as CustomEvent<MotionSettings>;
      if (custom.detail) {
        setMotionConfig(custom.detail);
      } else {
        setMotionConfig(readStoredMotionSettings());
      }
    };
    window.addEventListener(MOTION_CONFIG_EVENT, handleConfigChange);
    return () => window.removeEventListener(MOTION_CONFIG_EVENT, handleConfigChange);
  }, []);

  const runThemeTransition = useCallback(
    (
      nextTheme: Theme,
      origin?: ThemeToggleOrigin,
      overrideAnim?: ThemeToggleAnimationStyle
    ) => {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        setThemeState(nextTheme);
        return;
      }

      const prefersReducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const animStyle = overrideAnim || motionRef.current.themeToggleAnimation;

      if (prefersReducedMotion || animStyle === 'instant') {
        themeRef.current = nextTheme;
        setThemeState(nextTheme);
        applyThemeDom(nextTheme);
        return;
      }

      const { x, y } = resolveOriginCoordinates(origin);
      const { keyframes, duration, easing } = buildKeyframesForStyle(
        animStyle,
        x,
        y,
        window.innerWidth,
        window.innerHeight
      );

      const startVT = (document as unknown as {
        startViewTransition?: (cb: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      }).startViewTransition;

      if (typeof startVT === 'function') {
        document.documentElement.classList.add('theme-transitioning');
        try {
          const transition = startVT.call(document, () => {
            flushSync(() => {
              themeRef.current = nextTheme;
              setThemeState(nextTheme);
            });
            applyThemeDom(nextTheme);
          });

          transition.ready
            .then(() => {
              document.documentElement.animate(keyframes, {
                duration,
                easing,
                pseudoElement: '::view-transition-new(root)',
              });
            })
            .catch(() => {});

          transition.finished
            .catch(() => {})
            .finally(() => {
              document.documentElement.classList.remove('theme-transitioning');
            });
          return;
        } catch {
          document.documentElement.classList.remove('theme-transitioning');
        }
      }

      // Fallback overlay wave for browsers without View Transitions API
      if (typeof document.body?.animate === 'function') {
        const wave = document.createElement('div');
        wave.setAttribute('aria-hidden', 'true');
        wave.style.position = 'fixed';
        wave.style.inset = '0';
        wave.style.zIndex = '9998';
        wave.style.pointerEvents = 'none';
        wave.style.background =
          nextTheme === 'dark' ? 'rgba(17, 17, 19, 0.3)' : 'rgba(250, 250, 250, 0.36)';
        document.body.appendChild(wave);
        const fallbackFrames: Keyframe[] = keyframes.map((kf, idx) => ({
          ...kf,
          opacity: idx === 0 ? 0.92 : 0,
        }));
        const anim = wave.animate(fallbackFrames, {
          duration: Math.max(300, duration - 60),
          easing,
          fill: 'forwards',
        });
        anim.onfinish = () => wave.remove();
      }

      themeRef.current = nextTheme;
      setThemeState(nextTheme);
      applyThemeDom(nextTheme);
    },
    []
  );

  const toggleTheme = useCallback(
    (origin?: ThemeToggleOrigin, overrideAnim?: ThemeToggleAnimationStyle) => {
      const nextTheme: Theme = themeRef.current === 'dark' ? 'light' : 'dark';
      runThemeTransition(nextTheme, origin, overrideAnim);
    },
    [runThemeTransition]
  );

  const setThemeWithTransition = useCallback(
    (t: Theme, origin?: ThemeToggleOrigin, overrideAnim?: ThemeToggleAnimationStyle) => {
      if (t === themeRef.current) return;
      runThemeTransition(t, origin, overrideAnim);
    },
    [runThemeTransition]
  );

  const setTheme = useCallback((t: Theme) => {
    themeRef.current = t;
    setThemeState(t);
    applyThemeDom(t);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        setThemeWithTransition,
        animationStyle: motionConfig.animationStyle,
        toggleAnimationStyle: motionConfig.themeToggleAnimation,
        toggleButtonStyle: motionConfig.themeToggleButtonStyle,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
