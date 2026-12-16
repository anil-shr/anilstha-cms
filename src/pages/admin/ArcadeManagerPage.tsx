import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import {
  DEFAULT_ARCADE_TOOLS,
  getArcadeToolSlug,
  getArcadeTools,
  slugifyArcadeText,
} from '../../lib/siteDefaults';
import { ArcadeToolItem } from '../../types/database';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { IconPickerField } from '../../components/admin/IconPickerField';
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Check,
  AlertCircle,
  Edit3,
  X,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Monitor,
  Copy,
  Link2,
} from 'lucide-react';

export const ArcadeManagerPage: React.FC = () => {
  const { siteSettings, updateSiteSettings } = useData();
  const [items, setItems] = useState<ArcadeToolItem[]>(() => getArcadeTools(siteSettings));
  const [editingItem, setEditingItem] = useState<ArcadeToolItem | null>(null);
  const [showLiveTest, setShowLiveTest] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isDirty) {
      setItems(getArcadeTools(siteSettings));
    }
  }, [siteSettings, isDirty]);

  const handleSaveToCloud = async (nextItems = items, customSuccessMsg?: string): Promise<boolean> => {
    setSaving(true);
    setNotice(null);
    try {
      const normalized = nextItems.map((it, idx) => ({ ...it, sort_order: idx + 1 }));
      const ok = await updateSiteSettings({
        ...siteSettings,
        arcade_tools: normalized,
      });
      if (ok) {
        setItems(normalized);
        setIsDirty(false);
        setNotice({
          type: 'success',
          message: customSuccessMsg || 'Arcade tools & games published live to Supabase!',
        });
        return true;
      } else {
        setNotice({
          type: 'error',
          message: 'Saved locally, but Supabase sync reported an error. Check Settings -> Backend SQL.',
        });
        return false;
      }
    } finally {
      setSaving(false);
    }
  };

  const moveItem = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const normalized = copy.map((it, i) => ({ ...it, sort_order: i + 1 }));
    setItems(normalized);
    setIsDirty(true);
  };

  const toggleEnabled = (id: string) => {
    const next = items.map((it) => (it.id === id ? { ...it, enabled: !it.enabled } : it));
    setItems(next);
    setIsDirty(true);
    setNotice(null);
  };

  const handleAddCustomTool = () => {
    setShowLiveTest(false);
    setEditingItem({
      id: 'custom-tool-' + Date.now(),
      kind: 'embed',
      embedMode: 'proxy',
      label: '',
      shortLabel: '',
      subtitle: '',
      description: '',
      icon: 'wrench',
      url: 'https://',
      category: 'Tool',
      badgeText: 'Interactive',
      enabled: true,
      sort_order: items.length + 1,
    });
  };

  const normalizeExternalUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/')
    ) {
      return trimmed;
    }
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  };

  const handleSaveEditingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.label.trim()) return;

    let itemToSave = { ...editingItem };
    if (itemToSave.slug) {
      itemToSave.slug = slugifyArcadeText(itemToSave.slug);
    }

    if (itemToSave.kind !== 'builtin') {
      const normalizedUrl = normalizeExternalUrl(itemToSave.url || '');
      if (
        !normalizedUrl ||
        !(
          normalizedUrl.startsWith('https://') ||
          normalizedUrl.startsWith('http://') ||
          normalizedUrl.startsWith('/')
        )
      ) {
        setNotice({
          type: 'error',
          message: 'Custom tools must have a valid https://, http://, or / internal URL.',
        });
        return;
      }
      itemToSave.url = normalizedUrl;
      if (itemToSave.kind === 'embed' && !itemToSave.embedMode) {
        itemToSave.embedMode = 'proxy';
      }
    }

    const exists = items.some((i) => i.id === itemToSave.id);
    const next = (
      exists ? items.map((i) => (i.id === itemToSave.id ? itemToSave : i)) : [...items, itemToSave]
    ).map((it, idx) => ({ ...it, sort_order: idx + 1 }));

    const savedSlug = getArcadeToolSlug(itemToSave, next);
    setItems(next);
    setEditingItem(null);
    setShowLiveTest(false);
    await handleSaveToCloud(
      next,
      `"${itemToSave.label}" published live at /arcade/${savedSlug}!`
    );
  };

  const handleDeleteCustom = async (item: ArcadeToolItem) => {
    if (!confirm(`Delete "${item.label}" from Arcade?`)) return;
    const next = items
      .filter((i) => i.id !== item.id)
      .map((it, idx) => ({ ...it, sort_order: idx + 1 }));
    setItems(next);
    await handleSaveToCloud(next, `Removed "${item.label}" and updated /arcade.`);
  };

  const handleResetDefaults = () => {
    if (!confirm('Reset Arcade list back to default studio tools & games?')) return;
    setItems([...DEFAULT_ARCADE_TOOLS]);
    setIsDirty(true);
    setNotice(null);
  };

  const enabledCount = items.filter((i) => i.enabled).length;

  const getTestIframeSrc = (item: ArcadeToolItem): string | null => {
    const clean = normalizeExternalUrl(item.url || '');
    if (!clean || !(clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('/'))) {
      return null;
    }
    if (item.embedMode !== 'direct' && clean.startsWith('http')) {
      return `/api/arcade/proxy?url=${encodeURIComponent(clean)}`;
    }
    return clean;
  };

  return (
    <AdminLayout
      title="Arcade Games & Creative Tools"
      actionButton={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddCustomTool}
            className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Tool / Game</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveToCloud()}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
              isDirty
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
            }`}
          >
            {saving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isDirty ? (
              <Save className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{saving ? 'Saving...' : isDirty ? 'Publish Changes' : 'Synced'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-5xl text-left">
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{notice.message}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="p-1 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isDirty && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span>You have unpublished ordering or visibility changes.</span>
            <button
              type="button"
              onClick={() => handleSaveToCloud()}
              disabled={saving}
              className="min-h-[32px] px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
            >
              Publish Order Now
            </button>
          </div>
        )}

        {/* Header Summary Card */}
        <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Arcade Playground &amp; Embedded Tools (/arcade)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Embed external sites seamlessly using our built-in reverse proxy (bypasses <code className="font-mono text-[11px]">X-Frame-Options</code> / frame blocks), add custom icons, or reorder games. <strong className="tabular-nums text-slate-700 dark:text-slate-200">{enabledCount}</strong> of <strong className="tabular-nums text-slate-700 dark:text-slate-200">{items.length}</strong> live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/arcade"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-lg inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview /arcade</span>
            </a>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Add/Edit Tool Panel */}
        {editingItem && (
          <form
            onSubmit={handleSaveEditingItem}
            className="bg-white dark:bg-[#18181b] border border-blue-500/50 rounded-xl p-4 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingItem.kind === 'builtin'
                    ? `Customize Built-in: ${editingItem.label}`
                    : items.some((i) => i.id === editingItem.id)
                    ? 'Edit Arcade Tool'
                    : 'Add New Embedded Tool or Link'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saves directly to your live site when you click Save &amp; Publish.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowLiveTest(false);
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {editingItem.kind !== 'builtin' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-slate-500 block">Launch Mode</label>
                  <select
                    value={editingItem.kind}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        kind: e.target.value as 'link' | 'embed',
                        embedMode: e.target.value === 'embed' ? editingItem.embedMode || 'proxy' : undefined,
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                  >
                    <option value="embed">Embed Inside /arcade (Part of Site)</option>
                    <option value="link">Launcher Card (Open in New Tab)</option>
                  </select>
                </div>
              )}

              {editingItem.kind === 'embed' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-slate-500 block">
                    Iframe Compatibility Mode
                  </label>
                  <select
                    value={editingItem.embedMode || 'proxy'}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        embedMode: e.target.value as 'proxy' | 'direct',
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                  >
                    <option value="proxy">Seamless Proxy (Bypasses Site Frame Blocks)</option>
                    <option value="direct">Direct Iframe (Standard)</option>
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">Category</label>
                <select
                  value={editingItem.category || 'Tool'}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, category: e.target.value as 'Tool' | 'Game' })
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                >
                  <option value="Tool">Creative Tool</option>
                  <option value="Game">Mini-Game</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">Badge Label (Optional)</label>
                <input
                  type="text"
                  value={editingItem.badgeText || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, badgeText: e.target.value })}
                  placeholder="e.g., Utility or Live"
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">Display Name *</label>
                <input
                  type="text"
                  required
                  value={editingItem.label}
                  onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })}
                  placeholder="e.g., SVG Path Optimizer"
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">Short Tab Label</label>
                <input
                  type="text"
                  value={editingItem.shortLabel || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, shortLabel: e.target.value })}
                  placeholder="e.g., SVGOMG"
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                  Direct Shareable URL Slug (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                    /arcade/
                  </span>
                  <input
                    type="text"
                    value={editingItem.slug || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, slug: e.target.value })}
                    placeholder={getArcadeToolSlug(editingItem, items)}
                    className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {editingItem.kind !== 'builtin' && (
                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold uppercase text-slate-500">
                      Target URL (https://...) *
                    </label>
                    {editingItem.kind === 'embed' && (
                      <button
                        type="button"
                        onClick={() => setShowLiveTest((v) => !v)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>{showLiveTest ? 'Hide Frame Test' : 'Test Embed Preview'}</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={editingItem.url || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, url: e.target.value })}
                    placeholder="https://jakearchibald.github.io/svgomg/ or https://coolors.co"
                    className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                  />
                  {editingItem.kind === 'embed' && editingItem.embedMode !== 'direct' && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Seamless Proxy removes frame-blocking headers and isolates third-party scripts from your admin session.
                      </span>
                    </p>
                  )}
                </div>
              )}

              {showLiveTest && editingItem.kind === 'embed' && (
                <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-100 dark:bg-black/40">
                  <div className="px-3 py-2 bg-slate-50 dark:bg-[#141416] border-b border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500 truncate">
                      Testing: {getTestIframeSrc(editingItem) || 'Enter a valid URL above'}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-sky-400">
                      {editingItem.embedMode === 'direct' ? 'Direct Mode' : 'Seamless Proxy'}
                    </span>
                  </div>
                  {getTestIframeSrc(editingItem) ? (
                    <iframe
                      key={`${getTestIframeSrc(editingItem)}-${editingItem.embedMode}`}
                      src={getTestIframeSrc(editingItem)!}
                      title="Embed Test Preview"
                      sandbox={
                        editingItem.embedMode === 'direct'
                          ? 'allow-scripts allow-same-origin allow-forms allow-popups'
                          : 'allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock'
                      }
                      className="w-full h-[320px] border-0 bg-white"
                    />
                  ) : (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Enter a valid https:// URL above to preview the framed site.
                    </div>
                  )}
                </div>
              )}

              <div className="sm:col-span-2">
                <IconPickerField
                  label="Tool / Game Icon (Built-in, Online Iconify, URL, or Upload)"
                  iconValue={editingItem.icon || 'wrench'}
                  customIconUrl={editingItem.customIconUrl}
                  defaultSearchQuery={editingItem.category === 'Game' ? 'gamepad' : 'design tool'}
                  onChange={({ icon, customIconUrl }) =>
                    setEditingItem({
                      ...editingItem,
                      icon,
                      customIconUrl,
                    })
                  }
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                  Subtitle / Short Description
                </label>
                <textarea
                  rows={2}
                  value={editingItem.subtitle || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, subtitle: e.target.value })}
                  placeholder="Brief note explaining what visitors can do with this tool..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowLiveTest(false);
                }}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Publishing...' : 'Save & Publish Tool'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Ordered Tool & Game List */}
        <div className="space-y-2.5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors ${
                item.enabled
                  ? 'bg-white dark:bg-[#18181b] border-slate-200 dark:border-white/10'
                  : 'bg-slate-50/70 dark:bg-[#141416] border-dashed border-slate-300 dark:border-white/10 opacity-70'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0 p-1.5">
                  <DynamicIcon
                    icon={item.icon}
                    customIconUrl={item.customIconUrl}
                    fallback={item.category === 'Game' ? 'gamepad' : 'wrench'}
                    alt={item.label}
                    className="w-5 h-5"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      #{idx + 1}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.label}
                    </h3>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      {item.kind === 'builtin'
                        ? `Built-in ${item.category || 'Tool'}`
                        : item.kind === 'embed'
                        ? item.embedMode === 'direct'
                          ? 'Direct Frame'
                          : 'Seamless Frame'
                        : 'New Tab Link'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {item.subtitle || item.url || 'Interactive studio module'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-sky-950/40 text-blue-700 dark:text-sky-300 border border-blue-200/70 dark:border-sky-800/40">
                      <Link2 className="w-3 h-3" />
                      /arcade/{getArcadeToolSlug(item, items)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const slug = getArcadeToolSlug(item, items);
                        const fullUrl =
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/arcade/${slug}`
                            : `/arcade/${slug}`;
                        navigator.clipboard?.writeText(fullUrl).catch(() => {});
                        setCopiedId(item.id);
                        setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                    <a
                      href={`/arcade/${getArcadeToolSlug(item, items)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-white/5 justify-between sm:justify-end">
                <button
                  type="button"
                  onClick={() => toggleEnabled(item.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    item.enabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{item.enabled ? 'Live' : 'Hidden'}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLiveTest(false);
                      setEditingItem({ ...item });
                    }}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Edit Tool, URL & Icon"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  {item.kind !== 'builtin' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(item)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="Delete Custom Tool"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};
