import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import { playClick, playNav, playToggle } from '../../lib/soundEffects';
import { EASE_EDITORIAL } from './MotionPrimitives';
import {
  Search,
  ArrowRight,
  Sparkles,
  Gamepad2,
  FolderKanban,
  FileText,
  User,
  Layers,
  Wrench,
  Mail,
  Sun,
  Moon,
  X,
  Calendar,
  Zap,
  Grid,
  Trophy,
  Code,
  Palette,
  BookOpen,
  Swords,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { getArcadeToolSlug, getArcadeTools } from '../../lib/siteDefaults';
import { isBlogPostPubliclyLive } from '../../lib/blogContent';

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  category: 'Pages' | 'Projects' | 'Blog' | 'Tools' | 'Games';
  keywords?: string[];
  action?: () => void;
}

const mapArcadeIcon = (iconName?: string): React.ComponentType<{ className?: string }> => {
  switch ((iconName || '').toLowerCase()) {
    case 'palette':
      return Palette;
    case 'zap':
      return Zap;
    case 'grid':
      return Grid;
    case 'swords':
      return Swords;
    case 'code':
      return Code;
    case 'trophy':
      return Trophy;
    case 'gamepad':
      return Gamepad2;
    case 'calendar':
      return Calendar;
    case 'wrench':
      return Wrench;
    case 'globe':
      return Globe;
    case 'external':
      return ExternalLink;
    default:
      return Sparkles;
  }
};

export const CommandPalette: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { navigate } = useRouter();
  const { projects, blogPosts, siteSettings } = useData();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | 'Pages' | 'Projects' | 'Blog' | 'Tools' | 'Games'
  >('All');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedCategory('All');
      setSelectedIndex(0);
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const publishedProjects = (projects || []).filter((p) => p.published);
  const publishedBlogs = (blogPosts || []).filter((b) => isBlogPostPubliclyLive(b));
  const enabledArcadeTools = getArcadeTools(siteSettings).filter((t) => t.enabled);

  const navigationItems: PaletteItem[] = [
    {
      id: 'page-home',
      label: 'Home',
      subtitle: 'Overview, hero showcase & featured work',
      path: '/',
      icon: User,
      category: 'Pages',
      keywords: ['main', 'start', 'anil', 'landing', 'portfolio'],
    },
    {
      id: 'page-work',
      label: 'Selected Work',
      subtitle: 'Browse case studies, branding & UI/UX projects',
      path: '/work',
      icon: FolderKanban,
      category: 'Pages',
      keywords: ['projects', 'case studies', 'portfolio', 'branding', 'packaging'],
    },
    {
      id: 'page-services',
      label: 'Design Services',
      subtitle: 'Brand identity, UI/UX, packaging & editorial production',
      path: '/services',
      icon: Layers,
      category: 'Pages',
      keywords: ['offerings', 'pricing', 'brand', 'ui', 'ux', 'packaging'],
    },
    {
      id: 'page-skills',
      label: 'Skills & Tools',
      subtitle: 'Design tools & creative disciplines',
      path: '/skills',
      icon: Wrench,
      category: 'Pages',
      keywords: ['tools', 'software', 'skills', 'figma', 'illustrator', 'photoshop'],
    },
    {
      id: 'page-about',
      label: 'About Anil',
      subtitle: 'Biography, creative philosophy & work history',
      path: '/about',
      icon: User,
      category: 'Pages',
      keywords: ['bio', 'profile', 'story', 'experience', 'nepal', 'pokhara'],
    },
    {
      id: 'page-resume',
      label: 'Resume / CV',
      subtitle: 'Career milestones, credentials & printable CV',
      path: '/resume',
      icon: FileText,
      category: 'Pages',
      keywords: ['cv', 'resume', 'experience', 'career', 'education'],
    },
    {
      id: 'page-blog',
      label: 'Design Blog & Tips',
      subtitle: 'News, design tips, branding workflows & creative tricks',
      path: '/blog',
      icon: BookOpen,
      category: 'Pages',
      keywords: ['blog', 'articles', 'news', 'tips', 'tricks', 'journal'],
    },
    {
      id: 'page-contact',
      label: 'Contact Studio',
      subtitle: 'Start a project inquiry via form, email, or WhatsApp',
      path: '/contact',
      icon: Mail,
      category: 'Pages',
      keywords: ['hire', 'message', 'email', 'whatsapp', 'inquiry'],
    },
  ];

  const arcadePaletteItems: PaletteItem[] = enabledArcadeTools.map((tool) => ({
    id: `arcade-${tool.id}`,
    label: tool.label,
    subtitle: tool.subtitle || tool.description || `${tool.category || 'Tool'} on /arcade`,
    path: `/arcade/${getArcadeToolSlug(tool, enabledArcadeTools)}`,
    icon: mapArcadeIcon(tool.icon),
    category: tool.category === 'Game' ? 'Games' : 'Tools',
    keywords: [
      tool.label.toLowerCase(),
      (tool.shortLabel || '').toLowerCase(),
      (tool.builtinKey || '').toLowerCase(),
      'arcade',
      tool.category === 'Game' ? 'game' : 'tool',
    ],
  }));

  const blogItems: PaletteItem[] = publishedBlogs.map((b) => ({
    id: `blog-${b.id}`,
    label: b.title,
    subtitle: `${b.category} • ${b.reading_time || 3} min read`,
    path: `/blog/${b.slug}`,
    icon: BookOpen,
    category: 'Blog',
    keywords: [
      b.category.toLowerCase(),
      b.excerpt.toLowerCase(),
      ...(b.tags || []).map((t) => t.toLowerCase()),
    ],
  }));

  const projectItems: PaletteItem[] = publishedProjects.map((p) => ({
    id: `project-${p.id}`,
    label: p.title,
    subtitle: `${p.category} (${p.year}) — ${p.client || 'Case Study'}`,
    path: `/work/${p.slug}`,
    icon: Sparkles,
    category: 'Projects',
    keywords: [
      p.category.toLowerCase(),
      p.client?.toLowerCase() || '',
      ...(p.tags || []).map((t) => t.toLowerCase()),
      ...(p.services || []).map((s) => s.toLowerCase()),
      ...(p.tools || []).map((t) => t.toLowerCase()),
    ],
  }));

  const quickThemeItem: PaletteItem = {
    id: 'action-theme',
    label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
    subtitle: `Change appearance theme (currently ${theme})`,
    path: '#theme',
    icon: theme === 'dark' ? Sun : Moon,
    category: 'Pages',
    keywords: ['theme', 'dark', 'light', 'mode', 'toggle'],
    action: () => {
      toggleTheme();
      playToggle();
    },
  };

  const allItems = useMemo(() => {
    return [...navigationItems, ...arcadePaletteItems, quickThemeItem, ...projectItems, ...blogItems];
  }, [projectItems, blogItems, arcadePaletteItems, theme]);

  const filteredItems = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    const pool =
      selectedCategory === 'All'
        ? allItems
        : allItems.filter((item) => item.category === selectedCategory);

    if (!cleanQuery) return pool;

    return pool
      .map((item) => {
        const labelLower = item.label.toLowerCase();
        const subLower = item.subtitle.toLowerCase();
        const catLower = item.category.toLowerCase();
        const keywords = item.keywords || [];

        let score = 0;
        if (labelLower === cleanQuery) score += 100;
        else if (labelLower.startsWith(cleanQuery)) score += 60;
        else if (labelLower.includes(cleanQuery)) score += 40;

        if (keywords.some((k) => k === cleanQuery)) score += 50;
        else if (keywords.some((k) => k.startsWith(cleanQuery))) score += 30;
        else if (keywords.some((k) => k.includes(cleanQuery))) score += 20;

        if (subLower.includes(cleanQuery)) score += 15;
        if (catLower.includes(cleanQuery)) score += 10;

        return { item, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }, [allItems, query, selectedCategory]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, selectedCategory]);

  const handleSelect = (item: PaletteItem) => {
    if (item.action) {
      item.action();
    } else {
      playNav();
      navigate(item.path);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label="Search & Command Navigation"
          className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-zinc-950/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
            className="w-full max-w-xl bg-white dark:bg-[#18181b] rounded-2xl shadow-2xl border border-zinc-200 dark:border-white/10 overflow-hidden text-left flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
          >
            <div className="relative flex items-center px-4 py-3 border-b border-zinc-200 dark:border-white/10 shrink-0">
              <Search className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0 mr-3" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Search pages, projects, arcade games, tools..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none border-none shadow-none font-medium"
                autoComplete="off"
                spellCheck="false"
              />
              <div className="flex items-center gap-1.5 ml-2">
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setQuery('');
                    }}
                    className="px-2 py-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white rounded-md cursor-pointer text-xs font-medium"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-3.5 py-2 bg-zinc-50 dark:bg-white/[0.02] border-b border-zinc-200/80 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 text-xs">
              {(['All', 'Pages', 'Projects', 'Blog', 'Tools', 'Games'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedCategory(cat);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-blue-600 dark:bg-sky-400 text-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/5'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <span className="ml-auto text-[11px] text-zinc-400 font-mono hidden sm:inline tabular-nums">
                {filteredItems.length} result{filteredItems.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="overflow-y-auto p-2 space-y-1 flex-1">
              {filteredItems.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    No matching results found
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
                    Try searching for &ldquo;work&rdquo;, &ldquo;nepal&rdquo;, &ldquo;resume&rdquo;, or &ldquo;contact&rdquo;.
                  </p>
                </div>
              ) : (
                filteredItems.map((item, index) => {
                  const Icon = item.icon;
                  const isSelected = index === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`w-full min-h-[52px] flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 dark:bg-sky-400 text-white dark:text-zinc-950'
                          : 'hover:bg-zinc-100 dark:hover:bg-white/5 text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-white/20 dark:bg-zinc-950/15'
                              : 'bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold truncate">{item.label}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider ${
                                isSelected
                                  ? 'bg-white/20 dark:bg-zinc-950/15'
                                  : 'bg-zinc-200/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              {item.category}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] truncate mt-0.5 ${
                              isSelected
                                ? 'text-white/85 dark:text-zinc-900'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 ml-2 transition-transform ${
                          isSelected ? 'translate-x-0.5' : 'text-zinc-400'
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#111113] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Esc Close</span>
              </div>
              <span className="font-mono text-[10px] text-zinc-400 hidden sm:inline">
                anilshrestha11.com.np
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
