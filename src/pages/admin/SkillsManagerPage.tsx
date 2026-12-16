import React, { useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { Skill } from '../../types/database';
import {
  Plus,
  Check,
  X,
  Edit,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { IconPickerField } from '../../components/admin/IconPickerField';

export const SkillsManagerPage: React.FC = () => {
  const { skills, saveSkill, deleteSkill, reorderSkills } = useData();

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Graphic Design');
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [newCustomIconUrl, setNewCustomIconUrl] = useState('');
  const [savedNotice, setSavedNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);

  const baseCategories = [
    'Graphic Design',
    'UI/UX Design',
    'Software & Tools',
    'Craft & Technical',
    'Vibe Coding',
  ];

  const allCategories = Array.from(
    new Set([...baseCategories, ...skills.map((s) => s.category).filter(Boolean)])
  );

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setSavedNotice({ type, text });
    setTimeout(() => setSavedNotice(null), type === 'error' ? 5000 : 2500);
  };

  const handleIconUpload = (file: File, targetSetter: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      targetSetter(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const resolvedCategory =
      newCategory === '__custom__' && customCategoryInput.trim()
        ? customCategoryInput.trim()
        : newCategory === '__custom__'
        ? 'Graphic Design'
        : newCategory;

    const newSkill: Skill = {
      id: 'sk-' + Date.now(),
      name: newName.trim(),
      category: resolvedCategory,
      sort_order: skills.length + 1,
      custom_icon_url: newCustomIconUrl.trim() || undefined,
    };

    const ok = await saveSkill(newSkill);
    if (ok) {
      setNewName('');
      setNewCustomIconUrl('');
      setCustomCategoryInput('');
      notify('Skill added and published to Supabase!');
    } else {
      notify('Failed to save skill to Supabase. Please check the sync warning above.', 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkill || !editingSkill.name.trim()) return;
    const ok = await saveSkill(editingSkill);
    if (ok) {
      setEditingSkill(null);
      notify('Skill updated and synced to Supabase!');
    } else {
      notify('Failed to update skill in Supabase. Changes were reverted.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this skill?')) {
      const ok = await deleteSkill(id);
      if (ok) {
        notify('Skill removed from Supabase.');
      } else {
        notify('Failed to delete skill from Supabase.', 'error');
      }
    }
  };

  const handleMoveWithinCategory = async (cat: string, idxInCat: number, dir: -1 | 1) => {
    const catSkills = skills.filter((s) => s.category === cat);
    const targetIdxInCat = idxInCat + dir;
    if (targetIdxInCat < 0 || targetIdxInCat >= catSkills.length) return;

    const itemA = catSkills[idxInCat];
    const itemB = catSkills[targetIdxInCat];
    const globalIdxA = skills.findIndex((s) => s.id === itemA.id);
    const globalIdxB = skills.findIndex((s) => s.id === itemB.id);
    if (globalIdxA < 0 || globalIdxB < 0) return;

    const next = [...skills];
    next[globalIdxA] = itemB;
    next[globalIdxB] = itemA;
    const ok = await reorderSkills(next);
    if (ok) {
      notify('Skill display order updated in Supabase.');
    } else {
      notify('Failed to reorder skills in Supabase.', 'error');
    }
  };

  return (
    <AdminLayout title="Skills & Tools">
      <div className="space-y-5 sm:space-y-8 max-w-4xl text-left">
        <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 p-3.5 sm:p-4 rounded-xl text-xs text-slate-600 dark:text-slate-400">
          Manage design disciplines, tools, categories, icons, and display order. All changes sync live to the public Skills & Resume views.
        </div>

        {savedNotice && (
          <div
            className={`p-3.5 border text-xs rounded-xl flex items-center gap-2 ${
              savedNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/40 text-red-800 dark:text-red-300'
            }`}
          >
            {savedNotice.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <X className="w-4 h-4 text-red-500 shrink-0" />
            )}
            <span>{savedNotice.text}</span>
          </div>
        )}

        {/* Add Skill Form */}
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs"
        >
          <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
            Add New Discipline, Tool or Skill
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                Skill / Tool Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Adobe InDesign, Figma, Risograph"
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__custom__">+ Custom Category...</option>
              </select>
              {newCategory === '__custom__' && (
                <input
                  type="text"
                  required
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="Enter custom category name"
                  className="mt-2 w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-blue-400 dark:border-blue-500/40 rounded-lg focus:outline-none text-slate-900 dark:text-slate-100"
                />
              )}
            </div>
          </div>

          <IconPickerField
            label="Skill / Tool Icon (Online Iconify, Built-in, URL, or Upload)"
            iconValue="sparkles"
            customIconUrl={newCustomIconUrl || undefined}
            defaultSearchQuery="logos"
            onChange={({ customIconUrl, icon }) =>
              setNewCustomIconUrl(
                customIconUrl || (icon && icon !== 'sparkles' ? `iconify:mono:lucide:${icon}` : '')
              )
            }
          />

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill</span>
            </button>
          </div>
        </form>

        {/* Categorized Skills List */}
        <div className="space-y-4 sm:space-y-6">
          {allCategories.map((cat) => {
            const catSkills = skills.filter((s) => s.category === cat);
            return (
              <div
                key={cat}
                className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
                  <h3 className="text-xs uppercase tracking-widest font-bold text-slate-900 dark:text-white">
                    {cat}
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {catSkills.length} entries
                  </span>
                </div>

                {catSkills.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No skills in this category yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {catSkills.map((sk, idx) => (
                      <div
                        key={sk.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl text-xs text-slate-800 dark:text-slate-200"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {sk.custom_icon_url ? (
                            <DynamicIcon
                              customIconUrl={sk.custom_icon_url}
                              alt={sk.name}
                              className="w-4 h-4 shrink-0"
                            />
                          ) : (
                            <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                          )}
                          <span className="font-medium truncate">{sk.name}</span>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveWithinCategory(cat, idx, -1)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5 disabled:opacity-25 cursor-pointer"
                            title="Move earlier"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === catSkills.length - 1}
                            onClick={() => handleMoveWithinCategory(cat, idx, 1)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5 disabled:opacity-25 cursor-pointer"
                            title="Move later"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSkill({ ...sk })}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-white dark:hover:bg-white/5 transition-colors cursor-pointer"
                            title="Edit skill"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(sk.id)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-white dark:hover:bg-white/5 transition-colors cursor-pointer"
                            title="Delete skill"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit Skill Modal */}
      {editingSkill && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <h2 className="text-sm font-bold uppercase tracking-tight text-slate-900 dark:text-white">
                Edit Skill
              </h2>
              <button
                type="button"
                onClick={() => setEditingSkill(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Skill Name
                </label>
                <input
                  type="text"
                  required
                  value={editingSkill.name}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, name: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Category
                </label>
                <input
                  type="text"
                  required
                  value={editingSkill.category}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, category: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                />
              </div>

              <IconPickerField
                label="Skill Icon (Online Iconify, Built-in, URL, or Upload)"
                iconValue="sparkles"
                customIconUrl={editingSkill.custom_icon_url}
                defaultSearchQuery={editingSkill.name || 'design'}
                onChange={({ customIconUrl, icon }) =>
                  setEditingSkill({
                    ...editingSkill,
                    custom_icon_url:
                      customIconUrl || (icon && icon !== 'sparkles' ? `iconify:mono:lucide:${icon}` : undefined),
                  })
                }
              />

              <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSkill(null)}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                >
                  Save Skill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
