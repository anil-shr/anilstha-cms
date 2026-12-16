import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import {
  DEFAULT_HERO_TOOLS,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_NAV_ITEMS,
  DEFAULT_SITE_COPY,
  getHeroTools,
  getHomeSections,
  getNavItems,
  getSiteCopy,
} from '../../lib/siteDefaults';
import {
  HeroToolBadge,
  HomeSectionConfig,
  NavItemConfig,
  SiteCopyConfig,
} from '../../types/database';
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Check,
  RefreshCw,
  RotateCcw,
  Plus,
  Trash2,
  LayoutList,
  Navigation,
  Sparkles,
  FileText,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { Link } from '../../lib/router';
import { IconPickerField } from '../../components/admin/IconPickerField';

type ContentTab = 'sections' | 'navigation' | 'hero' | 'copy';

export const SiteContentManagerPage: React.FC = () => {
  const { siteSettings, updateSiteSettings } = useData();

  const [activeTab, setActiveTab] = useState<ContentTab>('sections');
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(() =>
    getHomeSections(siteSettings)
  );
  const [navItems, setNavItems] = useState<NavItemConfig[]>(() => getNavItems(siteSettings));
  const [heroTools, setHeroTools] = useState<HeroToolBadge[]>(() => getHeroTools(siteSettings));
  const [siteCopy, setSiteCopy] = useState<SiteCopyConfig>(() => getSiteCopy(siteSettings));
  const [footerText, setFooterText] = useState<string>(siteSettings.footer_text || '');

  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirty) {
      setHomeSections(getHomeSections(siteSettings));
      setNavItems(getNavItems(siteSettings));
      setHeroTools(getHeroTools(siteSettings));
      setSiteCopy(getSiteCopy(siteSettings));
      setFooterText(siteSettings.footer_text || '');
    }
  }, [siteSettings, isDirty]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved site content & layout changes.';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const markDirty = () => {
    setIsDirty(true);
    setSavedNotice(false);
    setErrorMsg(null);
  };

  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const normalizedSections = homeSections.map((s, idx) => ({ ...s, sort_order: idx + 1 }));
      const normalizedNav = navItems.map((n, idx) => ({ ...n, sort_order: idx + 1 }));
      const normalizedTools = heroTools.map((t, idx) => ({ ...t, sort_order: idx + 1 }));

      const ok = await updateSiteSettings({
        ...siteSettings,
        footer_text: footerText.trim() || undefined,
        home_sections: normalizedSections,
        nav_items: normalizedNav,
        hero_tools: normalizedTools,
        site_copy: siteCopy,
      });

      if (ok) {
        setIsDirty(false);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3500);
      } else {
        setErrorMsg('Failed to publish changes to Supabase — changes were reverted so live site remains consistent. Check Settings -> 1-Click Auto-Updater.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to publish site content.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    markDirty();
    if (activeTab === 'sections') setHomeSections([...DEFAULT_HOME_SECTIONS]);
    if (activeTab === 'navigation') setNavItems([...DEFAULT_NAV_ITEMS]);
    if (activeTab === 'hero') setHeroTools([...DEFAULT_HERO_TOOLS]);
    if (activeTab === 'copy') setSiteCopy({ ...DEFAULT_SITE_COPY });
  };

  // Array reorder helper
  function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    return copy;
  }

  const updateCopyField = <K extends keyof SiteCopyConfig>(key: K, value: SiteCopyConfig[K]) => {
    markDirty();
    setSiteCopy((prev) => ({ ...prev, [key]: value }));
  };

  // String array editor helper
  const renderStringArrayEditor = (
    title: string,
    description: string,
    items: string[],
    onChange: (next: string[]) => void,
    placeholder: string
  ) => (
    <div className="space-y-2.5 p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-[#141416] border border-slate-200 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {title}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...items, ''])}
          className="min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-500 inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Item
        </button>
      </div>
      <div className="space-y-2">
        {items.map((val, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => onChange(moveItem(items, idx, -1))}
                className="min-h-[24px] min-w-[24px] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                title="Move up"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => onChange(moveItem(items, idx, 1))}
                className="min-h-[24px] min-w-[24px] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                title="Move down"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
            </div>
            <input
              type="text"
              value={val}
              placeholder={placeholder}
              onChange={(e) => {
                const next = [...items];
                next[idx] = e.target.value;
                onChange(next);
              }}
              className="flex-1 min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer shrink-0"
              title="Remove item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  const renderCopyInput = (
    label: string,
    key: keyof SiteCopyConfig,
    multiline = false,
    placeholder?: string
  ) => (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
        {label}
      </label>
      {multiline ? (
        <textarea
          rows={2}
          value={String(siteCopy[key] ?? '')}
          placeholder={placeholder}
          onChange={(e) => updateCopyField(key, e.target.value as any)}
          className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
        />
      ) : (
        <input
          type="text"
          value={String(siteCopy[key] ?? '')}
          placeholder={placeholder}
          onChange={(e) => updateCopyField(key, e.target.value as any)}
          className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
        />
      )}
    </div>
  );

  return (
    <AdminLayout
      title="Site Content, Words & Layout Order"
      actionButton={
        <div className="flex items-center gap-2">
          {isDirty && (
            <span className="hidden sm:inline-block text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 px-2.5 py-1 rounded-md">
              Unsaved changes
            </span>
          )}
          <Link
            to="/"
            target="_blank"
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live</span>
          </Link>
          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={saving}
            className="min-h-[38px] px-3.5 sm:px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-md shadow-blue-600/25"
          >
            {saving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : savedNotice ? (
              <Check className="w-3.5 h-3.5" />
            ) : null}
            <span className="hidden sm:inline">{saving ? 'Publishing...' : savedNotice ? 'Published to Live' : 'Publish Changes'}</span>
            <span className="sm:hidden">{saving ? 'Saving...' : savedNotice ? 'Saved ✓' : 'Publish'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 sm:space-y-6 max-w-5xl text-left">
        {errorMsg && (
          <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 text-xs text-red-700 dark:text-red-300 rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300 rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>All section order, menu labels, hero badges, and site copy are now live across Supabase.</span>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto">
            {[
              { id: 'sections', label: 'Section Order', icon: LayoutList },
              { id: 'navigation', label: 'Nav & Footer', icon: Navigation },
              { id: 'hero', label: 'Hero & Marquee', icon: Sparkles },
              { id: 'copy', label: 'Page Copy & Lists', icon: FileText },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as ContentTab)}
                  className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-white dark:bg-[#1e1e1e] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[36px] self-start sm:self-auto px-3 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Tab to Defaults
          </button>
        </div>

        {/* TAB 1: HOMEPAGE SECTION ORDER */}
        {activeTab === 'sections' && (
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Homepage Section Order & Visibility
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Control the exact top-to-bottom sequence of every section on your public homepage, or hide any section without deleting its data.
              </p>
            </div>

            <div className="space-y-2.5">
              {homeSections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border transition-all ${
                    sec.visible
                      ? 'bg-slate-50 dark:bg-[#141416] border-slate-200 dark:border-white/10'
                      : 'bg-slate-50/50 dark:bg-[#141416]/50 border-dashed border-slate-200 dark:border-white/10 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-blue-600/10 text-blue-600 dark:text-sky-400 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {sec.label}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Section ID: {sec.id}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setHomeSections((prev) =>
                          prev.map((item) =>
                            item.id === sec.id ? { ...item, visible: !item.visible } : item
                          )
                        );
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        sec.visible
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                          : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{sec.visible ? 'Visible' : 'Hidden'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        markDirty();
                        setHomeSections((prev) => moveItem(prev, idx, -1));
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === homeSections.length - 1}
                      onClick={() => {
                        markDirty();
                        setHomeSections((prev) => moveItem(prev, idx, 1));
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: NAVIGATION MENU & FOOTER */}
        {activeTab === 'navigation' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Header & Footer Navigation Links (Order, Names & Visibility)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Rename menu items, change their display order, toggle visibility, or add custom route links.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setNavItems((prev) => [
                      ...prev,
                      {
                        id: 'nav-' + Date.now(),
                        label: 'New Link',
                        to: '/work',
                        icon: 'sparkles',
                        visible: true,
                        sort_order: prev.length + 1,
                      },
                    ]);
                  }}
                  className="min-h-[38px] px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Menu Link
                </button>
              </div>

              <div className="space-y-2.5">
                {navItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3.5 rounded-xl bg-slate-50 dark:bg-[#141416] border border-slate-200 dark:border-white/10"
                  >
                    <div className="md:col-span-4">
                      <label className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                        Menu Label
                      </label>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setNavItems((prev) =>
                            prev.map((n, i) => (i === idx ? { ...n, label: val } : n))
                          );
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-4">
                      <label className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                        Route / Target URL
                      </label>
                      <input
                        type="text"
                        value={item.to}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setNavItems((prev) =>
                            prev.map((n, i) => (i === idx ? { ...n, to: val } : n))
                          );
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-1.5 pt-1 md:pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setNavItems((prev) =>
                            prev.map((n, i) => (i === idx ? { ...n, visible: !n.visible } : n))
                          );
                        }}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          item.visible
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {item.visible ? 'Shown' : 'Hidden'}
                      </button>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          markDirty();
                          setNavItems((prev) => moveItem(prev, idx, -1));
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 disabled:opacity-30 cursor-pointer"
                        title="Move Left / Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={idx === navItems.length - 1}
                        onClick={() => {
                          markDirty();
                          setNavItems((prev) => moveItem(prev, idx, 1));
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 disabled:opacity-30 cursor-pointer"
                        title="Move Right / Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      {navItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            markDirty();
                            setNavItems((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="Delete Link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="md:col-span-12 pt-1">
                      <IconPickerField
                        label="Navigation Icon (Mobile Drawer)"
                        iconValue={item.icon || 'sparkles'}
                        customIconUrl={item.icon && (item.icon.startsWith('iconify:') || item.icon.startsWith('http') || item.icon.startsWith('data:') || item.icon.startsWith('/')) ? item.icon : undefined}
                        defaultSearchQuery={item.label || 'navigation'}
                        allowClearCustom={true}
                        onChange={({ icon, customIconUrl }) => {
                          markDirty();
                          const resolved = customIconUrl || icon || 'sparkles';
                          setNavItems((prev) =>
                            prev.map((n, i) => (i === idx ? { ...n, icon: resolved } : n))
                          );
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Navbar Action Button & Footer Headings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('Header Primary CTA Button Label', 'nav_cta_label')}
                {renderCopyInput('Header Primary CTA Route / URL', 'nav_cta_url')}
                {renderCopyInput('Mobile Drawer CTA Label', 'mobile_drawer_cta_label')}
                {renderCopyInput('Footer Navigation Column Heading', 'footer_nav_heading')}
                {renderCopyInput('Footer Connect Column Heading', 'footer_connect_heading')}
                {renderCopyInput('Footer Copyright Suffix', 'footer_copyright')}
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                  Footer Tagline / Extra Note (Optional — defaults to Profile Short Bio)
                </label>
                <textarea
                  rows={2}
                  value={footerText}
                  onChange={(e) => {
                    markDirty();
                    setFooterText(e.target.value);
                  }}
                  placeholder="Leave blank to use Profile Short Bio automatically"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: HERO STAGE, TOOLS & MARQUEE */}
        {activeTab === 'hero' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Hero Typography Highlights, Counters & Scroll Cue
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('Highlighted Gradient Word in Hero Heading', 'hero_highlight_word', false, 'visual')}
                {renderCopyInput('3D Studio Card Subtitle (Under Monogram)', 'hero_card_subtitle', false, 'GRAPHIC DESIGNER')}
                {renderCopyInput('Counter 1 Label (Published Projects)', 'hero_stats_projects_label')}
                {renderCopyInput('Counter 2 Label (Active Services)', 'hero_stats_services_label')}
                {renderCopyInput('Counter 3 Label (Skills / Tools)', 'hero_stats_skills_label')}
              </div>

              <div className="flex flex-wrap gap-4 sm:gap-6 pt-2">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[38px]">
                  <input
                    type="checkbox"
                    checked={siteCopy.show_hero_stats}
                    onChange={(e) => updateCopyField('show_hero_stats', e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  Show Hero Statistics Counters Row
                </label>
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[38px]">
                  <input
                    type="checkbox"
                    checked={siteCopy.show_hero_scroll_cue}
                    onChange={(e) => updateCopyField('show_hero_scroll_cue', e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  Show Hero Bottom Scroll Mouse Cue
                </label>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Hero Hovering Creative Tool Badges (Ps, Ai, Id, Ae, Figma)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Edit badge short label, tooltip name, link destination, order, or hide individual badges around the 3D card.
                </p>
              </div>
              <div className="space-y-2.5">
                {heroTools.map((tool, idx) => (
                  <div
                    key={tool.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3.5 rounded-xl bg-slate-50 dark:bg-[#141416] border border-slate-200 dark:border-white/10"
                  >
                    <div className="md:col-span-2">
                      <label className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                        Short Code
                      </label>
                      <input
                        type="text"
                        value={tool.label}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setHeroTools((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, label: val } : t))
                          );
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs font-bold bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                        Full Tool Name (Aria / Tooltip)
                      </label>
                      <input
                        type="text"
                        value={tool.fullName}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setHeroTools((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, fullName: val } : t))
                          );
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                        Click Target Route
                      </label>
                      <input
                        type="text"
                        value={tool.linkTo}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setHeroTools((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, linkTo: val } : t))
                          );
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-white dark:bg-[#1c1c20] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3 flex items-center justify-end gap-1.5 pt-1 md:pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setHeroTools((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, visible: !t.visible } : t))
                          );
                        }}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          tool.visible
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {tool.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {tool.visible ? 'Shown' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          markDirty();
                          setHeroTools((prev) => moveItem(prev, idx, -1));
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === heroTools.length - 1}
                        onClick={() => {
                          markDirty();
                          setHeroTools((prev) => moveItem(prev, idx, 1));
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 shadow-xs">
              {renderStringArrayEditor(
                'Scrolling Marquee Ribbon Phrases',
                'These phrases scroll continuously in the capability strip below the hero.',
                siteCopy.marquee_items,
                (next) => updateCopyField('marquee_items', next),
                'e.g. ART DIRECTION'
              )}
            </div>
          </div>
        )}

        {/* TAB 4: EVERY PAGE WORDS & DROPDOWN LISTS */}
        {activeTab === 'copy' && (
          <div className="space-y-6">
            {/* Home Section Headers */}
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-white/10 pb-2.5">
                Homepage Section Headings & Button Words
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('Socials Section Eyebrow', 'socials_eyebrow')}
                {renderCopyInput('Socials Section Heading', 'socials_heading')}
                {renderCopyInput('Socials Section Subtitle', 'socials_subtitle', true)}
                {renderCopyInput('Socials Action Label (e.g. Visit)', 'socials_visit_label')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Projects Section Eyebrow', 'projects_eyebrow')}
                {renderCopyInput('Projects Section Heading', 'projects_heading')}
                {renderCopyInput('Projects Section Subtitle', 'projects_subtitle', true)}
                {renderCopyInput('View All Projects Link Text', 'projects_view_all_label')}
                {renderCopyInput('Card Quick Preview Button Label', 'projects_preview_label')}
                {renderCopyInput('Card Case Study Button Label', 'projects_case_study_label')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Testimonials Section Eyebrow', 'testimonials_eyebrow')}
                {renderCopyInput('Testimonials Section Heading', 'testimonials_heading')}
                {renderCopyInput('Testimonials Section Subtitle', 'testimonials_subtitle', true)}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Resume CTA Eyebrow', 'resume_cta_eyebrow')}
                {renderCopyInput('Resume CTA Heading', 'resume_cta_heading')}
                {renderCopyInput('Resume CTA Subtitle', 'resume_cta_subtitle', true)}
                {renderCopyInput('Resume Primary Button Label', 'resume_cta_primary_label')}
                {renderCopyInput('Resume Secondary Button Label', 'resume_cta_secondary_label')}
              </div>
            </div>

            {/* Work, Services & Skills Copy */}
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-white/10 pb-2.5">
                Work, Services & Skills Pages Copy
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('Work Page Eyebrow', 'work_eyebrow')}
                {renderCopyInput('Work Page Heading', 'work_heading')}
                {renderCopyInput('Work Page Subtitle', 'work_subtitle', true)}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Services Page Eyebrow', 'services_eyebrow')}
                {renderCopyInput('Services Page Heading', 'services_heading')}
                {renderCopyInput('Services Page Subtitle', 'services_subtitle', true)}
                {renderCopyInput('Service Card Footer Label', 'services_card_footer_label')}
                {renderCopyInput('Service Card Action Label', 'services_card_cta_label')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Skills Page Eyebrow', 'skills_eyebrow')}
                {renderCopyInput('Skills Page Heading', 'skills_heading')}
                {renderCopyInput('Skills Page Subtitle', 'skills_subtitle', true)}
                {renderCopyInput('Skill Card Tag Badge', 'skills_card_badge_label')}
              </div>
            </div>

            {/* About Page Copy & Focus/Standards Bullets */}
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-white/10 pb-2.5">
                About Page Headings & Practice Bullet Lists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('About Eyebrow Prefix (before Name)', 'about_eyebrow_prefix')}
                {renderCopyInput('Details Sidebar Heading', 'about_details_heading')}
                {renderCopyInput('Biography Card Heading', 'about_bio_heading')}
                {renderCopyInput('Creative Focus Card Heading', 'about_focus_heading')}
                {renderCopyInput('Delivery Standards Card Heading', 'about_standards_heading')}
                {renderCopyInput('Career Timeline Heading', 'about_timeline_heading')}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renderStringArrayEditor(
                  'Creative Focus Bullet Items',
                  'Displayed in the left card below your biography.',
                  siteCopy.about_focus_items,
                  (next) => updateCopyField('about_focus_items', next),
                  'e.g. Brand Identity: Monograms & guidelines.'
                )}
                {renderStringArrayEditor(
                  'Delivery Standards Bullet Items',
                  'Displayed in the right card below your biography.',
                  siteCopy.about_standards_items,
                  (next) => updateCopyField('about_standards_items', next),
                  'e.g. Print-verified CMYK separation & fidelity.'
                )}
              </div>
            </div>

            {/* Contact, Arcade & Empty Messages */}
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-white/10 pb-2.5">
                Contact Form Options, Arcade Copy & Loading States
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCopyInput('Contact Page Eyebrow', 'contact_eyebrow')}
                {renderCopyInput('Contact Page Heading', 'contact_heading')}
                {renderCopyInput('Contact Page Subtitle', 'contact_subtitle', true)}
                {renderCopyInput('Contact Form Heading', 'contact_form_heading')}
                {renderCopyInput('Contact Security Pill Label', 'contact_security_badge')}
                {renderCopyInput('Contact Submit Button Text', 'contact_submit_label')}
                {renderCopyInput('Contact WhatsApp Button Text', 'contact_whatsapp_label')}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renderStringArrayEditor(
                  'Inquiry Form Service Dropdown Options',
                  'Options shown inside the Needed Discipline selector on /contact.',
                  siteCopy.contact_service_options,
                  (next) => updateCopyField('contact_service_options', next),
                  'e.g. Brand Identity & Logo Design'
                )}
                {renderStringArrayEditor(
                  'Inquiry Form Timeline Dropdown Options',
                  'Options shown inside the Target Timeline selector on /contact.',
                  siteCopy.contact_timeline_options,
                  (next) => updateCopyField('contact_timeline_options', next),
                  'e.g. Within 1 month'
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Blog Page Eyebrow', 'blog_eyebrow')}
                {renderCopyInput('Blog Page Heading', 'blog_heading')}
                {renderCopyInput('Blog Page Subtitle', 'blog_subtitle', true)}
                {renderCopyInput('Home Blog Section Eyebrow', 'home_blog_eyebrow')}
                {renderCopyInput('Home Blog Section Heading', 'home_blog_heading')}
                {renderCopyInput('Home Blog Section Subtitle', 'home_blog_subtitle', true)}
                {renderCopyInput('Home Blog View-All Label', 'home_blog_view_all_label')}
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Arcade &amp; Creative Tools Order / Enable &amp; Disable
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Reorder built-in mini-games &amp; tools, disable unused items, or add new custom tools in the Arcade Manager.
                  </p>
                </div>
                <Link
                  to="/admin/arcade"
                  className="px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                >
                  <span>Open Arcade &amp; Tools Manager</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
                {renderCopyInput('Arcade Page Eyebrow', 'arcade_eyebrow')}
                {renderCopyInput('Arcade Page Heading', 'arcade_heading')}
                {renderCopyInput('Arcade Page Subtitle', 'arcade_subtitle', true)}
                {renderCopyInput('Global Loading Message', 'empty_loading_text')}
                {renderCopyInput('Empty Projects Message', 'empty_stay_tuned_projects')}
                {renderCopyInput('Empty Socials Message', 'empty_stay_tuned_socials')}
                {renderCopyInput('Empty Testimonials Message', 'empty_stay_tuned_testimonials')}
                {renderCopyInput('Empty Blog Message', 'empty_stay_tuned_blog')}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Sticky Publish Bar */}
        <div className="flex items-center justify-end gap-3 pt-2 pb-6">
          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={saving}
            className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
          >
            {saving ? 'Publishing to Live Site...' : 'Publish All Content & Order Changes'}
          </button>
        </div>
      </div>
    </AdminLayout>
  );
};
