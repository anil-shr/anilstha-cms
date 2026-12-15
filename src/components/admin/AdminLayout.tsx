import React, { useState, useEffect } from 'react';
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
  Plus,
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

  // Strictly enforce noindex for all admin pages
  useEffect(() => {
    updateSEO({
      title: `${title} — CMS Dashboard | ${siteSettings?.fav_name || 'Anil Shrestha'}`,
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

  const unreadMessagesCount = (contactMessages || []).filter((m) => m.status === 'unread').length;

  const navGroups = [
    {
      group: 'Overview & Inbox',
      items: [
        { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
        { label: 'Inquiries', to: '/admin/inquiries', icon: MessageSquare, badge: unreadMessagesCount },
        { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
      ],
    },
    {
      group: 'Site Architecture & Words',
      items: [
        { label: 'Site Content & Order', to: '/admin/content', icon: LayoutList },
        { label: 'Arcade & Tools', to: '/admin/arcade', icon: Gamepad2 },
        { label: 'Profile & Hero CTA', to: '/admin/profile', icon: User },
        { label: 'Social Links', to: '/admin/social-links', icon: Share2 },
      ],
    },
    {
      group: 'CMS Collections',
      items: [
        { label: 'Projects Archive', to: '/admin/projects', icon: Briefcase },
        { label: 'Blog Posts', to: '/admin/blog', icon: BookOpen },
        { label: 'Services', to: '/admin/services', icon: Layers },
        { label: 'Testimonials', to: '/admin/testimonials', icon: Quote },
        { label: 'Skills & Tools', to: '/admin/skills', icon: Wrench },
        { label: 'Experience', to: '/admin/experience', icon: History },
        { label: 'Media Library', to: '/admin/media', icon: ImageIcon },
      ],
    },
    {
      group: 'System & Backend Link',
      items: [{ label: 'Backend SQL & Settings', to: '/admin/settings', icon: Settings }],
    },
  ];

  if (isAuthChecking && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-[#121212] flex items-center justify-center">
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

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#121212] text-slate-900 dark:text-slate-100 flex flex-col md:flex-row selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-64 bg-white dark:bg-[#18181b] text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-white/10 shrink-0 sticky top-0 h-screen transition-colors duration-200">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Top Brand */}
          <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {siteSettings?.logo_url ? (
                <img
                  src={siteSettings.logo_url}
                  alt={siteSettings?.fav_name || 'Logo'}
                  className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-white/10 shadow-md shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white font-black text-xs shadow-md shadow-blue-600/30 shrink-0">
                  {siteSettings?.logo_text || 'AS'}
                </div>
              )}
              <div className="min-w-0">
                <span className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-slate-400 font-bold block">
                  CMS DASHBOARD
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight block truncate">
                  {siteSettings?.fav_name || 'Anil Shrestha'}
                </span>
              </div>
            </div>
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors rounded-md hover:bg-slate-100 dark:hover:bg-white/5"
              title="View Public Site"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-4 text-xs font-semibold flex-1" aria-label="Admin Navigation">
            {navGroups.map((group) => (
              <div key={group.group} className="space-y-1">
                <span className="px-3 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500 font-bold block">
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
                      className={`flex items-center justify-between px-3 py-2 rounded-xl transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/25'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                            isActive
                              ? 'bg-white text-blue-600'
                              : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-sky-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Bottom Status & Logout */}
          <div className="p-4 border-t border-slate-200 dark:border-white/10 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                {isCloudConnected ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Cloud Sync</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-blue-600 dark:text-sky-400 font-medium">Local Storage</span>
                  </>
                )}
              </span>
              <span className="truncate max-w-[80px]" title={user?.email}>
                {user?.email?.split('@')[0]}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-slate-700" />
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
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                title="Sign out from CMS"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header Bar */}
      <div className="md:hidden h-14 bg-white dark:bg-[#18181b] text-slate-900 dark:text-white px-3 flex items-center justify-between border-b border-slate-200 dark:border-white/10 sticky top-0 z-40 transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 dark:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer shrink-0"
            aria-label="Toggle admin menu"
          >
            {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {siteSettings?.logo_url ? (
              <img
                src={siteSettings.logo_url}
                alt="Logo"
                className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-white/10 shrink-0"
              />
            ) : (
              <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                {siteSettings?.logo_text || 'AS'}
              </div>
            )}
            <span className="text-xs uppercase font-bold tracking-tight truncate">
              {siteSettings?.fav_name || 'Anil Shrestha'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
          <Link
            to="/"
            target="_blank"
            className="min-h-[38px] text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 font-medium"
          >
            <span>Site</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 top-14 bg-white dark:bg-[#18181b] text-slate-900 dark:text-slate-200 z-50 p-4 sm:p-6 flex flex-col justify-between overflow-y-auto">
          <nav className="space-y-4 text-sm font-medium pb-6">
            {navGroups.map((group) => (
              <div key={group.group} className="space-y-1">
                <span className="px-3 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500 font-bold block">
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
                      onClick={() => setMobileDrawerOpen(false)}
                      className={`min-h-[42px] flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-bold tabular-nums bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-sky-300">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                {isCloudConnected ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Cloud Sync Active</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-blue-600 dark:text-sky-400 font-medium">Local Storage</span>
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
              className="min-h-[44px] flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-xs text-red-600 dark:text-red-400 font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden bg-[#f8fafc] dark:bg-[#121212] transition-colors duration-200">
        {/* Top bar inside dashboard */}
        <header className="bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 md:sticky md:top-0 z-30 transition-colors">
          <h1 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight min-w-0 truncate">
            {title}
          </h1>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <button
              type="button"
              onClick={toggleTheme}
              className="hidden md:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
              title={`Toggle ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            {actionButton || (
              <Link
                to="/admin/projects/new"
                className="min-h-[38px] px-3.5 py-2 text-xs font-bold rounded-xl text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/30 transition-all inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Project</span>
              </Link>
            )}
          </div>
        </header>

        {/* Content Body */}
        <div className="p-3.5 sm:p-6 md:p-8 flex-1 max-w-7xl w-full mx-auto">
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
