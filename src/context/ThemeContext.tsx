import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';

type Theme = 'dark' | 'light';

export type ThemeToggleOrigin =
  | React.MouseEvent<HTMLElement>
  | { x: number; y: number }
  | undefined;

interface ThemeContextType {
  theme: Theme;
  toggleTheme: (origin?: ThemeToggleOrigin) => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  toggleTheme: () => {},
  setTheme: () => {},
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

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('portfolio-theme') as Theme | null;
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'dark';
    }
    return 'dark';
  });

  const themeRef = useRef<Theme>(theme);
  themeRef.current = theme;

  useEffect(() => {
    applyThemeDom(theme);
  }, [theme]);

  const toggleTheme = useCallback((origin?: ThemeToggleOrigin) => {
    const current = themeRef.current;
    const nextTheme: Theme = current === 'dark' ? 'light' : 'dark';

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      setThemeState(nextTheme);
      return;
    }

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const { x, y } = resolveOriginCoordinates(origin);
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const startVT = (document as unknown as {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    }).startViewTransition;

    if (!prefersReducedMotion && typeof startVT === 'function') {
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
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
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

    // Fallback circular radial ripple overlay for browsers without View Transitions API
    if (!prefersReducedMotion && typeof document.body?.animate === 'function') {
      const wave = document.createElement('div');
      wave.setAttribute('aria-hidden', 'true');
      wave.style.position = 'fixed';
      wave.style.inset = '0';
      wave.style.zIndex = '9998';
      wave.style.pointerEvents = 'none';
      wave.style.background =
        nextTheme === 'dark' ? 'rgba(17, 17, 19, 0.28)' : 'rgba(250, 250, 250, 0.35)';
      document.body.appendChild(wave);
      const anim = wave.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.9 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 },
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => wave.remove();
    }

    themeRef.current = nextTheme;
    setThemeState(nextTheme);
    applyThemeDom(nextTheme);
  }, []);

  const setTheme = useCallback((t: Theme) => {
    themeRef.current = t;
    setThemeState(t);
    applyThemeDom(t);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
