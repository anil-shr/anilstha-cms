import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import { updateSEO } from '../../lib/seo';
import {
  LayoutDashboard,
  User,
  Briefcase,
  Layers,
  Wrench,
  History,
  Share2,
  Image as ImageIcon,
  Settings,
  BarChart3,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Cloud,
  HardDrive,
  MessageSquare,
  Quote,
  Sun,
  Moon,
  LayoutList,
  RefreshCw,
  BookOpen,
  Gamepad2,
  AlertTriangle,
  Search,
  ChevronRight,
} from 'lucide-react';

export const AdminLayout: React.FC<{
  title: string;
  actionButton?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, actionButton, children }) => {
  const { path, navigate } = useRouter();
  const {
    user,
    isAdmin,
    isAuthChecking,
    logout,
    isCloudConnected,
    contactMessages,
    siteSettings,
    lastSyncError,
    clearSyncError,
  } = useData();
  const { theme, toggleTheme } = useTheme();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  // Strictly enforce noindex for all admin pages
  useEffect(() => {
    updateSEO({
      title: `${title} — CMS | ${siteSettings?.fav_name || 'Anil Shrestha'}`,
      description: 'Admin Content Management System',
      noindex: true,
    });
  }, [title, siteSettings?.fav_name]);

  // Verified Supabase session guard
  useEffect(() => {
    if (!isAuthChecking && !isAdmin) {
      navigate('/admin/login');
    }
  }, [isAuthChecking, isAdmin, navigate]);

  // Lock body scroll on mobile drawer open
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileDrawerOpen]);

  const unreadMessagesCount = (contactMessages || []).filter((m) => m.status === 'unread').length;

  const navGroups = useMemo(
    () => [
      {
        group: 'Overview',
        items: [
          { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
          { label: 'Inquiries', to: '/admin/inquiries', icon: MessageSquare, badge: unreadMessagesCount },
          { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
        ],
      },
      {
        group: 'Site & Experience',
        items: [
          { label: 'Site Content & Order', to: '/admin/content', icon: LayoutList },
          { label: 'Arcade & Tools', to: '/admin/arcade', icon: Gamepad2 },
          { label: 'Profile & Bio', to: '/admin/profile', icon: User },
          { label: 'Social Links', to: '/admin/social-links', icon: Share2 },
        ],
      },
      {
        group: 'Collections',
        items: [
          { label: 'Projects', to: '/admin/projects', icon: Briefcase },
          { label: 'Blog Posts', to: '/admin/blog', icon: BookOpen },
          { label: 'Services', to: '/admin/services', icon: Layers },
          { label: 'Testimonials', to: '/admin/testimonials', icon: Quote },
          { label: 'Skills & Tools', to: '/admin/skills', icon: Wrench },
          { label: 'Experience', to: '/admin/experience', icon: History },
          { label: 'Media Library', to: '/admin/media', icon: ImageIcon },
        ],
      },
      {
        group: 'System',
        items: [{ label: 'Settings & Database', to: '/admin/settings', icon: Settings }],
      },
    ],
    [unreadMessagesCount]
  );

  const filteredNavGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return navGroups;
    return navGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (it) =>
            it.label.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [navGroups, navSearch]);

  const activeGroupName = useMemo(() => {
    for (const group of navGroups) {
      for (const item of group.items) {
        if (
          path === item.to ||
          (item.to === '/admin/projects' && path.startsWith('/admin/projects')) ||
          (item.to === '/admin/blog' && path.startsWith('/admin/blog'))
        ) {
          return group.group;
        }
      }
    }
    return 'Workspace';
  }, [navGroups, path]);

  if (isAuthChecking && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-[#111113] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          <span>Verifying secure session...</span>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  const renderNavContent = (isMobile: boolean) => (
    <div className="space-y-4">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={navSearch}
          onChange={(e) => setNavSearch(e.target.value)}
          placeholder="Quick jump..."
          aria-label="Filter admin sections"
          className="w-full min-h-[36px] pl-8 pr-7 py-1.5 text-xs rounded-lg bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        />
        {navSearch && (
          <button
            type="button"
            onClick={() => setNavSearch('')}
            aria-label="Clear filter"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <nav className="space-y-4 text-xs font-medium" aria-label="Admin Navigation">
        {filteredNavGroups.map((group) => (
          <div key={group.group} className="space-y-0.5">
            <span className="px-2.5 pb-1 text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold block">
              {group.group}
            </span>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                path === item.to ||
                (item.to === '/admin/projects' && path.startsWith('/admin/projects')) ||
                (item.to === '/admin/blog' && path.startsWith('/admin/blog'));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => {
                    if (isMobile) setMobileDrawerOpen(false);
                  }}
                  className={`relative flex items-center justify-between px-2.5 ${
                    isMobile ? 'min-h-[42px] py-2' : 'min-h-[36px] py-1.5'
                  } rounded-lg transition-colors ${
                    isActive
                      ? 'bg-blue-50 dark:bg-sky-500/10 text-blue-700 dark:text-sky-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-600 dark:bg-sky-400"
                    />
                  )}
                  <div className="flex items-center gap-2.5 min-w-0 pl-1">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold tabular-nums shrink-0 bg-blue-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#111113] text-slate-900 dark:text-slate-100 flex flex-col md:flex-row selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-64 bg-white dark:bg-[#161619] text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-white/10 shrink-0 sticky top-0 h-screen">
        <div className="flex flex-col h-full overflow-hidden">
          {/* Top Brand */}
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
            <Link to="/admin/dashboard" className="flex items-center gap-2.5 min-w-0">
              {siteSettings?.logo_url ? (
                <img
                  src={siteSettings.logo_url}
                  alt={siteSettings?.fav_name || 'Logo'}
                  className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-white/10 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center font-bold text-xs shrink-0">
                  {siteSettings?.logo_text || 'AS'}
                </div>
              )}
              <div className="min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block leading-tight">
                  Studio CMS
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight block truncate">
                  {siteSettings?.fav_name || 'Anil Shrestha'}
                </span>
              </div>
            </Link>
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 shrink-0"
              title="Open Public Portfolio"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Scrollable Nav */}
          <div className="p-3 flex-1 overflow-y-auto">{renderNavContent(false)}</div>

          {/* Bottom Status & Actions */}
          <div className="p-3.5 border-t border-slate-200 dark:border-white/10 space-y-2.5 shrink-0 bg-slate-50/60 dark:bg-white/[0.02]">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                {isCloudConnected ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Synced</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                    <span className="text-amber-600 dark:text-amber-400 font-medium">Local Cache</span>
                  </>
                )}
              </span>
              <span className="truncate max-w-[100px] font-mono text-[10px]" title={user?.email}>
                {user?.email?.split('@')[0]}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex-1 min-h-[34px] flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-slate-600" />
                    <span>Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/admin/login');
                }}
                className="min-h-[34px] flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 border border-transparent hover:border-rose-200 dark:hover:border-rose-800/40 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Sign out from CMS"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header Bar */}
      <div className="md:hidden h-14 bg-white dark:bg-[#161619] text-slate-900 dark:text-white px-3 flex items-center justify-between border-b border-slate-200 dark:border-white/10 sticky top-0 z-40">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 dark:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer shrink-0"
            aria-label="Toggle admin menu"
          >
            {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block leading-none">
              {activeGroupName}
            </span>
            <span className="text-xs font-bold tracking-tight truncate block mt-0.5">
              {title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
          <Link
            to="/"
            target="_blank"
            className="min-h-[36px] text-xs text-slate-700 dark:text-slate-200 hover:text-blue-600 flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 font-medium"
          >
            <span>Site</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 top-14 bg-white dark:bg-[#161619] text-slate-900 dark:text-slate-200 z-50 p-4 flex flex-col justify-between overflow-y-auto">
          <div className="pb-6">{renderNavContent(true)}</div>

          <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                {isCloudConnected ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Cloud Sync Active</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                    <span className="text-amber-600 dark:text-amber-400 font-medium">Local Cache</span>
                  </>
                )}
              </span>
              <span className="truncate max-w-[140px] font-mono text-[11px]" title={user?.email}>
                {user?.email?.split('@')[0]}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                setMobileDrawerOpen(false);
                navigate('/admin/login');
              }}
              className="min-h-[44px] flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden bg-[#f8fafc] dark:bg-[#111113] transition-colors duration-200">
        {/* Top bar inside dashboard */}
        <header className="bg-white/95 dark:bg-[#161619]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 md:sticky md:top-0 z-30">
          <div className="min-w-0">
            <div className="hidden md:flex items-center gap-1 text-[11px] font-mono text-slate-400 dark:text-slate-500">
              <span>CMS</span>
              <ChevronRight className="w-3 h-3" />
              <span>{activeGroupName}</span>
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={toggleTheme}
              className="hidden md:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
              title={`Toggle ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            {actionButton || (
              <Link
                to="/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 items-center gap-1.5 transition-colors"
              >
                <span>View Site</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </header>

        {/* Content Body */}
        <div className="p-3.5 sm:p-6 md:p-7 flex-1 max-w-7xl w-full mx-auto">
          {lastSyncError && (
            <div className="mb-5 p-3.5 sm:p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold block">Cloud Sync Warning</span>
                  <p className="leading-relaxed">{lastSyncError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearSyncError}
                className="p-1.5 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-200/50 dark:hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Dismiss sync warning"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
};
