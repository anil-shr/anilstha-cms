import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { DEFAULT_ARCADE_TOOLS, getArcadeTools } from '../../lib/siteDefaults';
import { ArcadeToolItem } from '../../types/database';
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
  Gamepad2,
  Wrench,
  Edit3,
  X,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

const ICON_OPTIONS = [
  'palette',
  'zap',
  'grid',
  'swords',
  'code',
  'trophy',
  'gamepad',
  'calendar',
  'wrench',
  'globe',
  'sparkles',
  'external',
];

export const ArcadeManagerPage: React.FC = () => {
  const { siteSettings, updateSiteSettings } = useData();
  const [items, setItems] = useState<ArcadeToolItem[]>(() => getArcadeTools(siteSettings));
  const [editingItem, setEditingItem] = useState<ArcadeToolItem | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isDirty) {
      setItems(getArcadeTools(siteSettings));
    }
  }, [siteSettings, isDirty]);

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setItems(copy.map((it, i) => ({ ...it, sort_order: i + 1 })));
    setIsDirty(true);
    setNotice(null);
  };

  const toggleEnabled = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, enabled: !it.enabled } : it)));
    setIsDirty(true);
    setNotice(null);
  };

  const handleSaveToCloud = async (nextItems = items) => {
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
          message: 'Arcade games & tools order and visibility synced to Supabase!',
        });
      } else {
        setNotice({
          type: 'error',
          message: 'Saved locally, but Supabase sync reported an error. Check Settings -> Backend SQL.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomTool = () => {
    setEditingItem({
      id: 'custom-tool-' + Date.now(),
      kind: 'link',
      label: '',
      shortLabel: '',
      subtitle: '',
      description: '',
      icon: 'wrench',
      url: 'https://',
      category: 'Tool',
      badgeText: 'Custom Tool',
      enabled: true,
      sort_order: items.length + 1,
    });
  };

  const handleSaveEditingItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.label.trim()) return;

    if (editingItem.kind !== 'builtin') {
      const urlTrimmed = (editingItem.url || '').trim();
      if (!urlTrimmed || !(urlTrimmed.startsWith('https://') || urlTrimmed.startsWith('http://') || urlTrimmed.startsWith('/'))) {
        setNotice({
          type: 'error',
          message: 'Custom tools must have a valid https://, http://, or / internal URL.',
        });
        return;
      }
    }

    const exists = items.some((i) => i.id === editingItem.id);
    const next = exists
      ? items.map((i) => (i.id === editingItem.id ? editingItem : i))
      : [...items, editingItem];

    setItems(next.map((it, idx) => ({ ...it, sort_order: idx + 1 })));
    setEditingItem(null);
    setIsDirty(true);
    setNotice(null);
  };

  const handleDeleteCustom = (id: string) => {
    const next = items.filter((i) => i.id !== id).map((it, idx) => ({ ...it, sort_order: idx + 1 }));
    setItems(next);
    setIsDirty(true);
    setNotice(null);
  };

  const handleResetDefaults = () => {
    setItems([...DEFAULT_ARCADE_TOOLS]);
    setIsDirty(true);
    setNotice(null);
  };

  const enabledCount = items.filter((i) => i.enabled).length;

  return (
    <AdminLayout
      title="Arcade Games & Creative Tools"
      actionButton={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddCustomTool}
            className="min-h-[38px] px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Custom Tool</span>
            <span className="sm:hidden">Add Tool</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveToCloud()}
            className="min-h-[38px] px-3.5 sm:px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Publishing...' : isDirty ? 'Publish Order' : 'Synced'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 sm:space-y-6 max-w-5xl text-left">
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
            }`}
          >
            {notice.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.message}</span>
          </div>
        )}

        {/* Header Summary Card */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Manage Games &amp; Utilities on /arcade
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reorder items, enable/disable individual mini-games or utilities, edit titles/icons, or add new external/embedded tools. Currently <strong className="tabular-nums">{enabledCount}</strong> of <strong className="tabular-nums">{items.length}</strong> items are enabled live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/arcade"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open /arcade</span>
            </a>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[38px] px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Add/Edit Modal Drawer */}
        {editingItem && (
          <form
            onSubmit={handleSaveEditingItem}
            className="bg-white dark:bg-[#1e1e1e] border-2 border-blue-500/40 rounded-2xl p-4 sm:p-6 space-y-4 shadow-md"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingItem.kind === 'builtin'
                  ? `Customize Built-in: ${editingItem.label}`
                  : items.some((i) => i.id === editingItem.id)
                  ? 'Edit Custom Tool'
                  : 'Add New Custom Game / Tool'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {editingItem.kind !== 'builtin' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-slate-500">Launch Mode</label>
                  <select
                    value={editingItem.kind}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, kind: e.target.value as 'link' | 'embed' })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                  >
                    <option value="link">Launcher Card + Open in New Tab</option>
                    <option value="embed">Sandboxed Interactive Embed (iframe)</option>
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500">Category</label>
                <select
                  value={editingItem.category || 'Tool'}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, category: e.target.value as 'Tool' | 'Game' })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                >
                  <option value="Tool">Creative Tool</option>
                  <option value="Game">Mini-Game</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500">Display Name *</label>
                <input
                  type="text"
                  required
                  value={editingItem.label}
                  onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })}
                  placeholder="e.g., SVG Path Optimizer"
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500">Short Mobile Tab Label</label>
                <input
                  type="text"
                  value={editingItem.shortLabel || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, shortLabel: e.target.value })}
                  placeholder="e.g., SVG Optimizer"
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500">Icon</label>
                <select
                  value={editingItem.icon || 'wrench'}
                  onChange={(e) => setEditingItem({ ...editingItem, icon: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500">Badge Label (Optional)</label>
                <input
                  type="text"
                  value={editingItem.badgeText || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, badgeText: e.target.value })}
                  placeholder="e.g., New Utility"
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>

              {editingItem.kind !== 'builtin' && (
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase text-slate-500">Target URL (https://...) *</label>
                  <input
                    type="text"
                    required
                    value={editingItem.url || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, url: e.target.value })}
                    placeholder="https://svgomg.net/ or /work"
                    className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
              )}

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase text-slate-500">Short Subtitle / Description</label>
                <textarea
                  rows={2}
                  value={editingItem.subtitle || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, subtitle: e.target.value })}
                  placeholder="Brief note explaining what this tool or game does..."
                  className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl cursor-pointer"
              >
                Apply Changes
              </button>
            </div>
          </form>
        )}

        {/* Ordered Tool & Game List */}
        <div className="space-y-2.5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-all ${
                item.enabled
                  ? 'bg-white dark:bg-[#1e1e1e] border-slate-200 dark:border-white/10'
                  : 'bg-slate-50/70 dark:bg-[#161618] border-dashed border-slate-300 dark:border-white/10 opacity-65'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-blue-600/10 text-blue-600 dark:text-sky-400 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.category === 'Game' ? (
                      <Gamepad2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <Wrench className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    )}
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.label}
                    </h3>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      {item.kind === 'builtin' ? `Built-in (${item.category || 'Tool'})` : `Custom ${item.kind}`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {item.subtitle || item.url || 'Interactive studio module'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-white/5 justify-between sm:justify-end">
                <button
                  type="button"
                  onClick={() => toggleEnabled(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    item.enabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{item.enabled ? 'Enabled' : 'Disabled'}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingItem({ ...item })}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Edit Label, Subtitle & Icon"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  {item.kind !== 'builtin' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(item.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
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
