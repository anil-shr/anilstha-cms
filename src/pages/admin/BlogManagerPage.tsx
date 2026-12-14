import React, { useState, useEffect, useRef } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { useRouter } from '../../lib/router';
import { BlogPost } from '../../types/database';
import { InlineImageUpload } from '../../components/admin/InlineImageUpload';
import { MarkdownArticleRenderer } from '../../components/public/MarkdownArticleRenderer';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Star,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Save,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Info,
  Code,
  Quote,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Image as ImageIcon,
  Link as LinkIcon,
  Minus,
  Check,
  AlertCircle,
  Clock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

const BLOG_CATEGORIES = [
  'Tips & Tricks',
  'News & Updates',
  'Design Process',
  'UI/UX',
  'Branding',
  'Print & Packaging',
  'Tutorials',
];

function createEmptyPost(nextSortOrder: number, authorName: string): BlogPost {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : 'post-' + Date.now(),
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: 'Tips & Tricks',
    tags: [],
    cover_image_url: '',
    alt_text: '',
    author_name: authorName || 'Anil Shrestha',
    reading_time: 3,
    featured: false,
    published: true,
    published_at: new Date().toISOString().split('T')[0],
    sort_order: nextSortOrder,
    seo_title: '',
    seo_description: '',
    og_image_url: '',
  };
}

export const BlogManagerPage: React.FC = () => {
  const { path, params, navigate } = useRouter();
  const {
    profile,
    blogPosts,
    saveBlogPost,
    deleteBlogPost,
    toggleBlogPostPublish,
    toggleBlogPostFeature,
    reorderBlogPosts,
    uploadMediaFile,
  } = useData();

  const isCreating = path === '/admin/blog/new';
  const editingId = params.id;
  const isEditing = isCreating || Boolean(editingId);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'draft'>('all');

  // Editor state
  const [formData, setFormData] = useState<BlogPost>(() =>
    createEmptyPost((blogPosts?.length || 0) + 1, profile.name)
  );
  const [tagsInput, setTagsInput] = useState('');
  const [slugLocked, setSlugLocked] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);

  const sortedPosts = [...blogPosts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  useEffect(() => {
    setFeedback(null);
    if (isCreating) {
      const fresh = createEmptyPost((blogPosts?.length || 0) + 1, profile.name);
      setFormData(fresh);
      setTagsInput('');
      setSlugLocked(false);
      setEditorTab('write');
    } else if (editingId) {
      const found = blogPosts.find((p) => p.id === editingId);
      if (found) {
        setFormData({
          ...found,
          published_at: found.published_at ? found.published_at.split('T')[0] : new Date().toISOString().split('T')[0],
        });
        setTagsInput((found.tags || []).join(', '));
        setSlugLocked(true);
        setEditorTab('write');
      }
    }
  }, [isCreating, editingId, blogPosts.length]);

  const computeReadingTime = (text: string) => {
    const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.min(60, Math.round(words / 200) || 1));
  };

  const handleTitleChange = (title: string) => {
    setFormData((prev) => ({
      ...prev,
      title,
      ...(!slugLocked
        ? {
            slug: title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, ''),
          }
        : {}),
    }));
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setFormData((prev) => ({
        ...prev,
        content: prev.content + (prev.content ? '\n' : '') + before + placeholder + after,
      }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = formData.content.slice(start, end) || placeholder;
    const nextContent =
      formData.content.slice(0, start) + before + selected + after + formData.content.slice(end);
    setFormData((prev) => ({
      ...prev,
      content: nextContent,
      reading_time: computeReadingTime(nextContent),
    }));
    setTimeout(() => {
      el.focus();
      const cursor = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursor, cursor);
    }, 10);
  };

  const handleInlineImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingInlineImage(true);
    setFeedback(null);
    try {
      const res = await uploadMediaFile(file);
      if (res.success && res.item) {
        insertSnippet(`\n![${file.name.split('.')[0]}](${res.item.url})\n`);
      } else {
        setFeedback({ type: 'error', message: res.error || 'Failed to upload inline image.' });
      }
    } finally {
      setUploadingInlineImage(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFeedback({ type: 'error', message: 'Please enter an article title.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const cleanSlug =
        (formData.slug || formData.title)
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '') || `post-${Date.now()}`;

      const payload: BlogPost = {
        ...formData,
        slug: cleanSlug,
        tags,
        reading_time: formData.reading_time || computeReadingTime(formData.content),
        published_at: formData.published_at
          ? new Date(formData.published_at).toISOString()
          : new Date().toISOString(),
      };

      const ok = await saveBlogPost(payload);
      if (ok) {
        setFeedback({
          type: 'success',
          message: 'Article published & synchronized with Supabase!',
        });
        if (isCreating) {
          setTimeout(() => navigate(`/admin/blog/${payload.id}`), 500);
        }
      } else {
        setFeedback({
          type: 'error',
          message:
            'Could not publish to Supabase — changes were rolled back so your live database stays consistent. If blog_posts is missing, open Settings and run the 1-Click Schema Auto-Updater.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sortedPosts.length) return;
    const next = [...sortedPosts];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await reorderBlogPosts(next);
  };

  const filteredPosts = sortedPosts.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.tags || []).some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = filterCategory === 'All' || p.category === filterCategory;
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'published' && p.published) ||
      (filterStatus === 'draft' && !p.published);
    return matchesSearch && matchesCat && matchesStatus;
  });

  if (isEditing) {
    return (
      <AdminLayout
        title={isCreating ? 'Write Blog Article' : 'Edit Blog Article'}
        actionButton={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/admin/blog')}
              className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">All Posts</span>
            </button>
            {!isCreating && formData.slug && formData.published && (
              <a
                href={`/blog/${formData.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>View Post</span>
              </a>
            )}
            <button
              type="submit"
              form="blog-editor-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving...' : 'Save Article'}</span>
            </button>
          </div>
        }
      >
        <form id="blog-editor-form" onSubmit={handleSave} className="space-y-6 max-w-5xl text-left">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Core Post Metadata */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Article Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g., 7 Pre-Press CMYK Checks Before Sending Packaging to Print"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => {
                    setSlugLocked(true);
                    setFormData((prev) => ({ ...prev, slug: e.target.value }));
                  }}
                  placeholder="pre-press-cmyk-checks"
                  className="w-full px-3.5 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                >
                  {BLOG_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Figma, Shortcuts, Typography, CMYK"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Read (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={formData.reading_time}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, reading_time: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="date"
                    value={(formData.published_at || '').split('T')[0]}
                    onChange={(e) => setFormData((prev) => ({ ...prev, published_at: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Author
                  </label>
                  <input
                    type="text"
                    value={formData.author_name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, author_name: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Short Summary / Excerpt
                </label>
                <textarea
                  rows={2}
                  value={formData.excerpt}
                  onChange={(e) => setFormData((prev) => ({ ...prev, excerpt: e.target.value }))}
                  placeholder="Concise summary displayed on blog cards and search snippets..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <InlineImageUpload
              label="Cover Image"
              description="Uploaded to Supabase Storage (optimized WebP/JPEG) for fast article headers & social cards."
              value={formData.cover_image_url || ''}
              onChange={(url) => setFormData((prev) => ({ ...prev, cover_image_url: url }))}
              altText={formData.alt_text || ''}
              onAltChange={(alt) => setFormData((prev) => ({ ...prev, alt_text: alt }))}
            />

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.published}
                  onChange={(e) => setFormData((prev) => ({ ...prev, published: e.target.checked }))}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                Published (Visible to public visitors)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.featured}
                  onChange={(e) => setFormData((prev) => ({ ...prev, featured: e.target.checked }))}
                  className="w-4 h-4 accent-amber-500 rounded"
                />
                Featured Spotlight Article
              </label>
            </div>
          </div>

          {/* Markdown Content Editor with Tips/Tricks Callout Toolbar & Live Preview */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-3.5 bg-slate-50 dark:bg-[#161618] border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-black/40 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setEditorTab('write')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    editorTab === 'write'
                      ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Write Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab('preview')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    editorTab === 'preview'
                      ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Live Reader Preview
                </button>
              </div>

              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {computeReadingTime(formData.content)} min estimated read
              </span>
            </div>

            {editorTab === 'write' ? (
              <>
                {/* Editorial Toolbar */}
                <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#1a1a1d]">
                  <button type="button" onClick={() => insertSnippet('## ', '', 'Section Heading')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold cursor-pointer" title="Heading 2"><Heading2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('### ', '', 'Subsection')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold cursor-pointer" title="Heading 3"><Heading3 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('**', '**', 'bold text')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('*', '*', 'italic text')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('\n- ', '', 'Bullet point')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Bullet List"><List className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('\n1. ', '', 'Step one')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Numbered List"><ListOrdered className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('\n> ', '', 'Quote or design insight')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Quote"><Quote className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('\n```css\n', '\n```\n', '.card { display: flex; }')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Code Block"><Code className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('[', '](https://)', 'Link Text')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Insert Link"><LinkIcon className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertSnippet('\n---\n')} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer" title="Divider"><Minus className="w-3.5 h-3.5" /></button>

                  <span className="h-4 w-px bg-slate-200 dark:bg-white/10 mx-1" />

                  <button
                    type="button"
                    onClick={() => insertSnippet('\n> [!TIP] ', '\n', 'Shortcut or time-saving workflow tip goes here.')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-emerald-100"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>+ Tip Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('\n> [!NOTE] ', '\n', 'Helpful context or design standard note.')}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-blue-100"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>+ Note</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('\n> [!WARNING] ', '\n', 'Common print or UI mistake to avoid.')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-amber-100"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>+ Warning</span>
                  </button>

                  <input
                    ref={inlineImageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleInlineImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingInlineImage}
                    onClick={() => inlineImageInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-200 ml-auto"
                  >
                    {uploadingInlineImage ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    <span>{uploadingInlineImage ? 'Uploading...' : 'Insert Photo'}</span>
                  </button>
                </div>

                <textarea
                  ref={textareaRef}
                  rows={18}
                  value={formData.content}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      content: val,
                      reading_time: computeReadingTime(val),
                    }));
                  }}
                  placeholder={`## Introduction\nShare news, creative workflows, or Figma/print tips...\n\n> [!TIP] Press Ctrl+Shift+O in Illustrator to convert fonts cleanly before pre-press export.\n\n### Step-by-Step Checklist\n1. Verify bleed margins (3mm).\n2. Check CMYK black density.`}
                  className="w-full p-4 sm:p-5 text-sm font-mono bg-white dark:bg-[#121214] text-slate-900 dark:text-slate-100 focus:outline-none leading-relaxed resize-y"
                />
              </>
            ) : (
              <div className="p-6 sm:p-8 bg-white dark:bg-[#121214] min-h-[380px]">
                {formData.content.trim() ? (
                  <MarkdownArticleRenderer content={formData.content} />
                ) : (
                  <p className="text-sm text-slate-500">Write some markdown content to preview the formatted article layout.</p>
                )}
              </div>
            )}
          </div>

          {/* SEO Overrides */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              SEO &amp; Social Share Metadata (Optional)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-slate-500">SEO Title</label>
                <input
                  type="text"
                  value={formData.seo_title || ''}
                  onChange={(e) => setFormData((prev) => ({ ...prev, seo_title: e.target.value }))}
                  placeholder="Defaults to article title"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-slate-500">SEO Description</label>
                <input
                  type="text"
                  value={formData.seo_description || ''}
                  onChange={(e) => setFormData((prev) => ({ ...prev, seo_description: e.target.value }))}
                  placeholder="Defaults to article excerpt"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>
            </div>
          </div>
        </form>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Blog Posts, News & Tips"
      actionButton={
        <button
          type="button"
          onClick={() => navigate('/admin/blog/new')}
          className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Article</span>
        </button>
      }
    >
      <div className="space-y-6 text-left">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white dark:bg-[#1e1e1e] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles by title, excerpt, or tags..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
            >
              <option value="All">All Categories</option>
              {BLOG_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published Only</option>
              <option value="draft">Drafts Only</option>
            </select>
          </div>
        </div>

        {/* Articles List */}
        {filteredPosts.length === 0 ? (
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {blogPosts.length === 0 ? 'No blog posts published yet' : 'No articles match your filter'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Create your first news announcement, UI/UX shortcut guide, or pre-press tip to share with visitors on /blog.
            </p>
            <button
              type="button"
              onClick={() => navigate('/admin/blog/new')}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Write First Post</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPosts.map((post, idx) => (
              <div
                key={post.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-blue-500/40 transition-all"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {post.cover_image_url ? (
                    <img
                      src={post.cover_image_url}
                      alt={post.alt_text || post.title}
                      className="w-16 h-12 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 flex items-center justify-center text-blue-600 dark:text-sky-400 shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {post.title}
                      </h3>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          post.published
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {post.published ? 'Published' : 'Draft'}
                      </span>
                      {post.featured && (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          Featured
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {post.excerpt || 'No summary added'}
                    </p>
                    <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-2">
                      <span>{post.category}</span>
                      <span>•</span>
                      <span>{post.reading_time || 3} min read</span>
                      <span>•</span>
                      <span>/blog/{post.slug}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === filteredPosts.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBlogPostFeature(post.id)}
                    className={`p-2 rounded-lg cursor-pointer ${
                      post.featured
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                    }`}
                    title={post.featured ? 'Remove from featured' : 'Mark featured'}
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBlogPostPublish(post.id)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                    title={post.published ? 'Unpublish to draft' : 'Publish live'}
                  >
                    {post.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/blog/${post.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm(`Delete article "${post.title}" permanently?`)) {
                        await deleteBlogPost(post.id);
                      }
                    }}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    title="Delete Article"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
