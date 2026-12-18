import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { useRouter } from '../../lib/router';
import type {
  BlogBlock,
  BlogCategory,
  BlogDisplayOptions,
  BlogMediaItem,
  BlogPost,
  BlogPostStatus,
  BlogTag,
} from '../../types/database';
import {
  DEFAULT_BLOG_CATEGORIES,
  DEFAULT_BLOG_DISPLAY_OPTIONS,
  calculateBlogMetrics,
  isBlogPostPubliclyLive,
  markdownToBlocks,
  resolveBlogDisplayOptions,
  slugifyBlogText,
} from '../../lib/blogContent';
import { BlogBlockEditor } from '../../components/admin/BlogBlockEditor';
import { BlogMediaDrawer } from '../../components/admin/BlogMediaDrawer';
import { BlogMasterMarkdownModal } from '../../components/admin/BlogMasterMarkdownModal';
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sliders,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Unlock,
  User,
  X,
} from 'lucide-react';

type AdminCmsTab = 'articles' | 'taxonomy' | 'media' | 'comments';
type ArticleFilterStatus = 'all' | 'published' | 'draft' | 'scheduled' | 'archived' | 'trash';
type EditorSectionTab = 'compose' | 'publish' | 'media' | 'author' | 'seo';

const DISPLAY_OPTION_CONTROLS: {
  key: keyof BlogDisplayOptions;
  label: string;
  hint: string;
  group: 'header' | 'layout';
}[] = [
  { key: 'show_read_time', label: 'Read Time', hint: 'Display estimated reading minutes', group: 'header' },
  { key: 'show_published_date', label: 'Publication Date', hint: 'Show publish calendar date', group: 'header' },
  { key: 'show_publish_time', label: 'Exact Publish Time', hint: 'Include hour & minute next to date', group: 'header' },
  { key: 'show_updated_date', label: 'Updated Date', hint: 'Show last-updated timestamp when edited', group: 'header' },
  { key: 'show_author', label: 'Writer / Author Byline', hint: 'Show writer name & avatar link', group: 'header' },
  { key: 'show_excerpt', label: 'Subtitle / Deck', hint: 'Show deck/summary under headline', group: 'header' },
  { key: 'show_views', label: 'Views Count', hint: 'Display public reader view counter', group: 'header' },
  { key: 'show_cover_image', label: 'Hero Cover on Article', hint: 'Render featured cover inside article view', group: 'layout' },
  { key: 'show_toc', label: 'Table of Contents', hint: 'Auto-generated heading navigation', group: 'layout' },
  { key: 'show_tags', label: 'Topic Tags', hint: 'Show clickable #tag links below body', group: 'layout' },
  { key: 'show_author_bio', label: 'Writer Bio Card', hint: 'Show author bio & archive link at bottom', group: 'layout' },
  { key: 'show_related', label: 'Related & Prev/Next', hint: 'Show next/previous & suggested reads', group: 'layout' },
  { key: 'show_share', label: 'Share Buttons', hint: 'Copy link, X, LinkedIn, native share', group: 'layout' },
  { key: 'show_bookmark', label: 'Bookmark Button', hint: 'Allow readers to save article locally', group: 'layout' },
];

function getEffectiveStatus(post: BlogPost): BlogPostStatus {
  if (post.status) return post.status;
  return post.published === false ? 'draft' : 'published';
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createEmptyPost(nextSortOrder: number, authorName: string, defaultAvatar?: string): BlogPost {
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `post-${Date.now()}`;
  const nowIso = new Date().toISOString();
  return {
    id,
    title: '',
    subtitle: '',
    slug: '',
    excerpt: '',
    content: '',
    content_blocks: [{ id: `blk-${Date.now().toString(36)}`, type: 'paragraph', text: '', align: 'left' }],
    editor_mode: 'visual',
    category: 'Tips & Tricks',
    category_slug: 'tips-tricks',
    tags: [],
    cover_image_url: '',
    cover_image_caption: '',
    cover_image_credit: '',
    cover_focal_point: '50% 50%',
    alt_text: '',
    author_name: authorName || 'Anil Shrestha',
    author_slug: slugifyBlogText(authorName || 'Anil Shrestha', 'author'),
    author_bio: 'Multidisciplinary graphic designer and UI/UX specialist focused on clean visual systems and craft.',
    author_avatar_url: defaultAvatar || '',
    reading_time: 1,
    word_count: 0,
    featured: false,
    published: false,
    status: 'draft',
    published_at: nowIso,
    scheduled_at: '',
    sort_order: nextSortOrder,
    seo_title: '',
    seo_description: '',
    canonical_url: '',
    og_image_url: '',
    social_title: '',
    social_description: '',
    comments_enabled: true,
    display_options: { ...DEFAULT_BLOG_DISPLAY_OPTIONS },
    views_count: 0,
    previous_slugs: [],
  };
}

export const BlogManagerPage: React.FC = () => {
  const { path, params, navigate } = useRouter();
  const {
    profile,
    blogPosts,
    blogCategories,
    blogTags,
    blogMedia,
    blogRevisions,
    blogComments,
    saveBlogPost,
    duplicateBlogPost,
    deleteBlogPost,
    restoreBlogPost,
    bulkBlogAction,
    toggleBlogPostPublish,
    toggleBlogPostFeature,
    reorderBlogPosts,
    saveBlogCategory,
    deleteBlogCategory,
    saveBlogTag,
    deleteBlogTag,
    deleteBlogMediaItem,
    restoreBlogRevision,
    moderateBlogComment,
    deleteBlogComment,
  } = useData();

  const isCreating = path === '/admin/blog/new';
  const editingId = params.id;
  const isEditing = isCreating || Boolean(editingId);

  // CMS Overview State
  const [activeTab, setActiveTab] = useState<AdminCmsTab>('articles');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<ArticleFilterStatus>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [commentFilter, setCommentFilter] = useState<'all' | 'pending' | 'approved'>('all');

  // Editor State
  const [formData, setFormData] = useState<BlogPost>(() =>
    createEmptyPost((blogPosts?.length || 0) + 1, profile.name, profile.profile_image_url)
  );
  const [editorSection, setEditorSection] = useState<EditorSectionTab>('compose');
  const [readTimeCustom, setReadTimeCustom] = useState(false);
  const [slugCopied, setSlugCopied] = useState(false);
  const [tagsInput, setTagsInput] = useState('');
  const [slugLocked, setSlugLocked] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<string>('');
  const [pendingAutosave, setPendingAutosave] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals & Drawers
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<
    null | 'cover' | 'og' | 'author' | 'library'
  >(null);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [masterMdOpen, setMasterMdOpen] = useState(false);
  const [masterMdTab, setMasterMdTab] = useState<'prompt' | 'import' | 'export'>('prompt');
  const pendingMasterImportRef = useRef<Partial<BlogPost> | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [unsavedGuardOpen, setUnsavedGuardOpen] = useState(false);
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Taxonomy Form State
  const [categoryDraft, setCategoryDraft] = useState<BlogCategory>({
    id: '',
    name: '',
    slug: '',
    description: '',
    color: '#2563eb',
    sort_order: 1,
  });
  const [tagDraft, setTagDraft] = useState<BlogTag>({
    id: '',
    name: '',
    slug: '',
    description: '',
  });
  const [taxonomyMessage, setTaxonomyMessage] = useState<string | null>(null);

  const loadedKeyRef = useRef<string>('');

  const availableCategories = useMemo(() => {
    const base = blogCategories.length > 0 ? blogCategories : DEFAULT_BLOG_CATEGORIES;
    return [...base].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [blogCategories]);

  const sortedPosts = useMemo(
    () => [...blogPosts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [blogPosts]
  );

  // Load post into editor when route changes
  useEffect(() => {
    if (!isEditing) {
      loadedKeyRef.current = '';
      setIsDirty(false);
      setPendingAutosave(null);
      return;
    }

    const loadKey = isCreating ? 'new' : `edit-${editingId}`;
    if (loadedKeyRef.current === loadKey) return;

    if (!pendingMasterImportRef.current) {
      setFeedback(null);
    }
    setEditorSection('compose');
    setReadTimeCustom(false);

    if (isCreating) {
      if (pendingMasterImportRef.current) {
        const imported = pendingMasterImportRef.current as BlogPost;
        pendingMasterImportRef.current = null;
        setFormData(imported);
        setTagsInput((imported.tags || []).join(', '));
        setSlugLocked(Boolean(imported.slug));
        setIsDirty(true);
        loadedKeyRef.current = loadKey;
      } else {
        const fresh = createEmptyPost((blogPosts?.length || 0) + 1, profile.name, profile.profile_image_url);
        setFormData(fresh);
        setTagsInput('');
        setSlugLocked(false);
        setIsDirty(false);
        loadedKeyRef.current = loadKey;
        try {
          const rawDraft = localStorage.getItem('as_blog_autosave_new');
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as { data: BlogPost; savedAt: number };
            if (parsed?.data?.title || parsed?.data?.content) {
              setPendingAutosave(parsed.data);
            }
          }
        } catch {}
      }
    } else if (editingId) {
      const found = blogPosts.find((p) => p.id === editingId);
      if (found) {
        const initialBlocks =
          Array.isArray(found.content_blocks) && found.content_blocks.length > 0
            ? found.content_blocks
            : markdownToBlocks(found.content || '');
        const normalized: BlogPost = {
          ...found,
          content_blocks: initialBlocks,
          editor_mode: found.editor_mode || 'visual',
          cover_focal_point: found.cover_focal_point || '50% 50%',
          status: getEffectiveStatus(found),
          published_at: found.published_at || found.created_at || new Date().toISOString(),
          scheduled_at: found.scheduled_at || '',
          comments_enabled: found.comments_enabled !== false,
          display_options: resolveBlogDisplayOptions(found),
          author_bio:
            found.author_bio ||
            'Multidisciplinary graphic designer and UI/UX specialist focused on visual systems and craft.',
          author_avatar_url: found.author_avatar_url || profile.profile_image_url || '',
        };
        setFormData(normalized);
        setTagsInput((found.tags || []).join(', '));
        setSlugLocked(true);
        setIsDirty(false);
        loadedKeyRef.current = loadKey;

        try {
          const rawDraft = localStorage.getItem(`as_blog_autosave_${found.id}`);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as { data: BlogPost; savedAt: number };
            const serverTime = new Date(found.updated_at || found.created_at || 0).getTime();
            if (parsed?.data && parsed.savedAt > serverTime) {
              setPendingAutosave(parsed.data);
            }
          }
        } catch {}
      }
    }
  }, [isEditing, isCreating, editingId, blogPosts, profile.name, profile.profile_image_url]);

  // Warn before browser tab unload if unsaved changes exist
  useEffect(() => {
    if (!isEditing || !isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isEditing, isDirty]);

  // Local Autosave every 2.5s when dirty
  useEffect(() => {
    if (!isEditing || !isDirty) return;
    const key = isCreating ? 'as_blog_autosave_new' : `as_blog_autosave_${formData.id}`;
    setAutosaveStatus('Unsaved edits…');
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify({ data: formData, savedAt: Date.now() }));
        setAutosaveStatus(`Autosaved locally at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      } catch {
        setAutosaveStatus('Local autosave unavailable');
      }
    }, 2200);
    return () => clearTimeout(timer);
  }, [isEditing, isDirty, isCreating, formData]);

  const updateForm = (updater: (prev: BlogPost) => BlogPost) => {
    setFormData((prev) => updater(prev));
    setIsDirty(true);
  };

  const handleTitleChange = (title: string) => {
    updateForm((prev) => ({
      ...prev,
      title,
      ...(!slugLocked ? { slug: slugifyBlogText(title, 'article') } : {}),
    }));
  };

  const handleEditorContentChange = (next: {
    markdown: string;
    blocks: BlogBlock[];
    editorMode: 'visual' | 'markdown';
  }) => {
    const metrics = calculateBlogMetrics(
      next.markdown,
      next.editorMode === 'visual' ? next.blocks : undefined,
      next.editorMode
    );
    updateForm((prev) => ({
      ...prev,
      content: next.markdown,
      content_blocks: next.blocks,
      editor_mode: next.editorMode,
      word_count: metrics.wordCount,
      reading_time: readTimeCustom ? prev.reading_time : metrics.readingTime,
    }));
  };

  const commitSaveArticle = async (opts?: {
    overrideStatus?: BlogPostStatus;
    createRevision?: boolean;
    note?: string;
  }) => {
    if (!formData.title.trim()) {
      setFeedback({ type: 'error', message: 'Please enter an article title before saving.' });
      return;
    }

    const nextStatus = opts?.overrideStatus || getEffectiveStatus(formData);
    if (nextStatus === 'scheduled' && !formData.scheduled_at) {
      setFeedback({
        type: 'error',
        message: 'Please choose a future Schedule Date & Time before scheduling this post.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const parsedTags = Array.from(
        new Set(
          tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      );

      const cleanSlug = slugifyBlogText(formData.slug || formData.title, 'post');
      const matchedCat = availableCategories.find(
        (c) => c.name.toLowerCase() === (formData.category || '').toLowerCase()
      );
      const syncedBlocks =
        formData.editor_mode === 'markdown'
          ? markdownToBlocks(formData.content || '')
          : formData.content_blocks;
      const metrics = calculateBlogMetrics(
        formData.content,
        formData.editor_mode === 'visual' ? syncedBlocks : undefined,
        formData.editor_mode
      );

      const existingPost = blogPosts.find((p) => p.id === formData.id);
      const previousSlugs = Array.from(new Set(formData.previous_slugs || existingPost?.previous_slugs || []));
      if (existingPost?.slug && existingPost.slug !== cleanSlug && !previousSlugs.includes(existingPost.slug)) {
        previousSlugs.push(existingPost.slug);
      }

      const payload: BlogPost = {
        ...formData,
        content_blocks: syncedBlocks,
        slug: cleanSlug,
        category_slug: matchedCat?.slug || slugifyBlogText(formData.category, 'general'),
        author_slug: slugifyBlogText(formData.author_slug || formData.author_name || 'anil-shrestha', 'author'),
        tags: parsedTags,
        status: nextStatus,
        published: nextStatus === 'published',
        published_at:
          formData.published_at || (nextStatus === 'published' ? new Date().toISOString() : undefined),
        scheduled_at: nextStatus === 'scheduled' ? formData.scheduled_at : undefined,
        archived_at: nextStatus === 'archived' ? new Date().toISOString() : undefined,
        word_count: metrics.wordCount,
        reading_time: formData.reading_time || metrics.readingTime,
        previous_slugs: previousSlugs,
      };

      const ok = await saveBlogPost(payload, {
        createRevision: opts?.createRevision !== false,
        revisionNote: opts?.note || revisionNote || undefined,
      });

      if (ok) {
        try {
          localStorage.removeItem(isCreating ? 'as_blog_autosave_new' : `as_blog_autosave_${payload.id}`);
        } catch {}
        setFormData(payload);
        setIsDirty(false);
        setPendingAutosave(null);
        setPublishModalOpen(false);
        setRevisionNote('');
        setAutosaveStatus('Synced to Supabase');
        setFeedback({
          type: 'success',
          message:
            nextStatus === 'published'
              ? 'Article published live & synced to Supabase!'
              : nextStatus === 'scheduled'
              ? 'Article scheduled & synced to Supabase!'
              : 'Draft saved & revision recorded.',
        });
        if (isCreating) {
          loadedKeyRef.current = `edit-${payload.id}`;
          navigate(`/admin/blog/${payload.id}`);
        }
      } else {
        setFeedback({
          type: 'error',
          message:
            'Could not save to Supabase. Open Settings and run the 1-Click Schema Auto-Updater if blog tables or columns have not been migrated yet.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGuardedNavigate = (target: string) => {
    if (isEditing && isDirty) {
      setPendingNavTarget(target);
      setUnsavedGuardOpen(true);
      return;
    }
    navigate(target);
  };

  const handleCoverFocalClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    const clampedX = Math.max(0, Math.min(100, x));
    const clampedY = Math.max(0, Math.min(100, y));
    updateForm((prev) => ({ ...prev, cover_focal_point: `${clampedX}% ${clampedY}%` }));
  };

  const handleToggleTagChip = (tagName: string) => {
    const current = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const exists = current.some((t) => t.toLowerCase() === tagName.toLowerCase());
    const next = exists
      ? current.filter((t) => t.toLowerCase() !== tagName.toLowerCase())
      : [...current, tagName];
    setTagsInput(next.join(', '));
    setIsDirty(true);
  };

  const handleMove = async (postId: string, dir: -1 | 1) => {
    const activeNonTrashed = sortedPosts.filter((p) => !p.deleted_at);
    const idx = activeNonTrashed.findIndex((p) => p.id === postId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= activeNonTrashed.length) return;
    const next = [...activeNonTrashed];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    await reorderBlogPosts([...next, ...sortedPosts.filter((p) => Boolean(p.deleted_at))]);
  };

  // Counts for Overview Filter Tabs
  const statusCounts = useMemo(() => {
    const nonTrash = sortedPosts.filter((p) => !p.deleted_at);
    return {
      all: nonTrash.length,
      published: nonTrash.filter((p) => getEffectiveStatus(p) === 'published').length,
      draft: nonTrash.filter((p) => getEffectiveStatus(p) === 'draft').length,
      scheduled: nonTrash.filter((p) => getEffectiveStatus(p) === 'scheduled').length,
      archived: nonTrash.filter((p) => getEffectiveStatus(p) === 'archived').length,
      trash: sortedPosts.filter((p) => Boolean(p.deleted_at)).length,
    };
  }, [sortedPosts]);

  const filteredPosts = useMemo(() => {
    return sortedPosts.filter((p) => {
      const isTrashed = Boolean(p.deleted_at);
      if (filterStatus === 'trash') {
        if (!isTrashed) return false;
      } else {
        if (isTrashed) return false;
        const st = getEffectiveStatus(p);
        if (filterStatus !== 'all' && st !== filterStatus) return false;
      }

      if (filterCategory !== 'All' && p.category !== filterCategory) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.title} ${p.subtitle || ''} ${p.excerpt} ${p.slug} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedPosts, filterStatus, filterCategory, searchQuery]);

  const currentRevisions = useMemo(
    () =>
      blogRevisions
        .filter((r) => r.post_id === formData.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [blogRevisions, formData.id]
  );

  const pendingCommentsCount = useMemo(
    () => blogComments.filter((c) => !c.approved).length,
    [blogComments]
  );

  const filteredComments = useMemo(() => {
    return blogComments
      .filter((c) => {
        if (commentFilter === 'pending') return !c.approved;
        if (commentFilter === 'approved') return c.approved;
        return true;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [blogComments, commentFilter]);

  const postTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of blogPosts) map.set(p.id, p.title);
    return map;
  }, [blogPosts]);

  // ===========================================================================
  // VIEW 1: ARTICLE EDITOR WORKSPACE
  // ===========================================================================
  if (isEditing) {
    const currentStatus = getEffectiveStatus(formData);
    const activeFocal = (formData.cover_focal_point || '50% 50%').split(' ');
    const focalX = parseFloat(activeFocal[0] || '50') || 50;
    const focalY = parseFloat(activeFocal[1] || '50') || 50;
    const seoTitleDisplay = formData.seo_title || formData.title || 'Article Title — Anil Shrestha';
    const seoDescDisplay =
      formData.seo_description || formData.excerpt || 'Concise summary displayed in search results and link previews.';
    const cleanSlugPreview = slugifyBlogText(formData.slug || formData.title || 'article-slug');
    const resolvedDisplay = resolveBlogDisplayOptions(formData);
    const computedMetrics = calculateBlogMetrics(
      formData.content,
      formData.editor_mode === 'visual' ? formData.content_blocks : undefined,
      formData.editor_mode
    );

    const updateDisplayOption = (key: keyof BlogDisplayOptions, value: boolean) => {
      updateForm((prev) => ({
        ...prev,
        display_options: {
          ...resolveBlogDisplayOptions(prev),
          [key]: value,
        },
      }));
    };

    const applyDisplayPreset = (preset: 'full' | 'minimal') => {
      updateForm((prev) => ({
        ...prev,
        display_options:
          preset === 'full'
            ? { ...DEFAULT_BLOG_DISPLAY_OPTIONS, show_publish_time: true }
            : {
                show_read_time: false,
                show_published_date: true,
                show_publish_time: false,
                show_updated_date: false,
                show_author: true,
                show_author_bio: false,
                show_views: false,
                show_toc: false,
                show_tags: false,
                show_share: false,
                show_bookmark: false,
                show_excerpt: false,
                show_cover_image: true,
                show_related: false,
              },
      }));
    };

    return (
      <AdminLayout
        title={isCreating ? 'New Article' : 'Edit Article'}
        actionButton={
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleGuardedNavigate('/admin/blog')}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              title="Back to All Posts"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Posts</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMasterMdTab('prompt');
                setMasterMdOpen(true);
              }}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 bg-blue-50 dark:bg-sky-500/10 border border-blue-200 dark:border-sky-500/25 rounded-xl hover:bg-blue-100 dark:hover:bg-sky-500/20 inline-flex items-center gap-1.5 cursor-pointer"
              title="AI Master Prompt & Master Markdown Import/Export"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Master MD / AI</span>
            </button>

            {!isCreating && (
              <button
                type="button"
                onClick={async () => {
                  const dup = await duplicateBlogPost(formData.id);
                  if (dup) {
                    loadedKeyRef.current = '';
                    navigate(`/admin/blog/${dup.id}`);
                  }
                }}
                className="hidden md:inline-flex min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15 items-center gap-1.5 cursor-pointer"
                title="Duplicate Article"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
            )}

            {!isCreating && (
              <button
                type="button"
                onClick={() => setRevisionsOpen(true)}
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1.5 cursor-pointer"
                title="Revision History"
              >
                <History className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span className="hidden md:inline">Revisions</span>
                <span className="text-[11px] font-mono tabular-nums opacity-75">({currentRevisions.length})</span>
              </button>
            )}

            {formData.slug && (
              <a
                href={`/blog/${cleanSlugPreview}?preview=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview</span>
              </a>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => commitSaveArticle({ overrideStatus: 'draft', createRevision: true })}
              className="hidden lg:inline-flex min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => setPublishModalOpen(true)}
              className="hidden lg:inline-flex min-h-[38px] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>
                {currentStatus === 'published'
                  ? 'Update Live'
                  : currentStatus === 'scheduled'
                  ? 'Schedule'
                  : 'Publish'}
              </span>
            </button>
          </div>
        }
      >
        <div className="space-y-4 sm:space-y-5 max-w-6xl text-left pb-20 lg:pb-6">
          {/* Autosave Recovery Banner */}
          {pendingAutosave && (
            <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  A newer local autosaved draft ({pendingAutosave.title || 'Untitled'}) was found on this browser.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormData({
                      ...pendingAutosave,
                      display_options: resolveBlogDisplayOptions(pendingAutosave),
                    });
                    setTagsInput((pendingAutosave.tags || []).join(', '));
                    setPendingAutosave(null);
                    setIsDirty(true);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer hover:bg-amber-500"
                >
                  Restore Draft
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem(
                        isCreating ? 'as_blog_autosave_new' : `as_blog_autosave_${formData.id}`
                      );
                    } catch {}
                    setPendingAutosave(null);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-amber-400/50 font-semibold cursor-pointer"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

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

          {/* Horizontal Scrollable Section Tabs + Live Status Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 dark:border-white/10 pb-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'compose', label: 'Compose', Icon: Edit3 },
                  { id: 'publish', label: 'Publish & Options', Icon: Sliders },
                  { id: 'media', label: 'Media & Cover', Icon: ImageIcon },
                  { id: 'author', label: 'Author & History', Icon: User },
                  { id: 'seo', label: 'SEO & Social', Icon: Globe },
                ] as { id: EditorSectionTab; label: string; Icon: React.FC<{ className?: string }> }[]
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditorSection(id)}
                  className={`shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    editorSection === id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white dark:bg-[#1e1e1e] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-blue-500/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              <span className="capitalize font-semibold text-slate-800 dark:text-slate-200">{currentStatus}</span>
              <span>·</span>
              <span>{computedMetrics.wordCount} words</span>
              <span>·</span>
              <span>{formData.reading_time || computedMetrics.readingTime} min read</span>
              {autosaveStatus && (
                <>
                  <span className="hidden md:inline">·</span>
                  <span className="hidden md:inline truncate max-w-[160px]">{autosaveStatus}</span>
                </>
              )}
            </div>
          </div>

          {/* SECTION 1: COMPOSE (HEADLINE, SUMMARY, SLUG & CONTENT BLOCKS) */}
          {editorSection === 'compose' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Article Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g., Designing Resilient Brand Systems Across Print & Digital"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-base font-bold bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Subtitle / Deck (Optional)
                    </label>
                    <input
                      type="text"
                      value={formData.subtitle || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                      placeholder="Concise statement under the headline"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        URL Slug
                      </label>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`https://www.anilshrestha11.com.np/blog/${cleanSlugPreview}`);
                            setSlugCopied(true);
                            setTimeout(() => setSlugCopied(false), 1500);
                          }}
                          className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 dark:hover:text-sky-400 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {slugCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{slugCopied ? 'Copied' : 'Copy URL'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSlugLocked((v) => !v)}
                          className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {slugLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          <span>{slugLocked ? 'Locked' : 'Auto-sync'}</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={formData.slug}
                      onChange={(e) => {
                        setSlugLocked(true);
                        updateForm((prev) => ({ ...prev, slug: e.target.value }));
                      }}
                      placeholder="resilient-brand-systems"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                    {(formData.previous_slugs || []).length > 0 && (
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        Redirects from: {(formData.previous_slugs || []).join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Short Summary / Excerpt
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {(formData.excerpt || '').length} chars
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={formData.excerpt}
                    onChange={(e) => updateForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                    placeholder="Concise summary displayed on blog cards, RSS feeds, and search snippets..."
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Visual Block + Markdown Editor */}
              <BlogBlockEditor
                markdown={formData.content}
                blocks={formData.content_blocks || []}
                editorMode={formData.editor_mode || 'visual'}
                autosaveLabel={autosaveStatus}
                articleContext={{
                  title: formData.title,
                  category: formData.category,
                  tags: formData.tags,
                }}
                onChange={handleEditorContentChange}
                onSaveShortcut={() => commitSaveArticle({ createRevision: true })}
              />
            </div>
          )}

          {/* SECTION 2: PUBLISH, TAXONOMY, TIME & PER-ARTICLE DISPLAY TOGGLES */}
          {editorSection === 'publish' && (
            <div className="space-y-5">
              {/* Workflow, Publication Date & Time, Read Time & Taxonomy */}
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Workflow Status
                    </label>
                    <select
                      value={currentStatus}
                      onChange={(e) => {
                        const st = e.target.value as BlogPostStatus;
                        updateForm((prev) => ({
                          ...prev,
                          status: st,
                          published: st === 'published',
                        }));
                      }}
                      className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published (Live)</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Publication Date &amp; Time
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateForm((prev) => ({ ...prev, published_at: new Date().toISOString() }))
                        }
                        className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 cursor-pointer"
                      >
                        Set Now
                      </button>
                    </div>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalValue(formData.published_at)}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          published_at: e.target.value ? new Date(e.target.value).toISOString() : undefined,
                        }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Read Time (min)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setReadTimeCustom(false);
                          updateForm((prev) => ({
                            ...prev,
                            reading_time: computedMetrics.readingTime,
                          }));
                        }}
                        className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 cursor-pointer"
                      >
                        Auto (~{computedMetrics.readingTime}m)
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={formData.reading_time || 1}
                        onChange={(e) => {
                          setReadTimeCustom(true);
                          updateForm((prev) => ({
                            ...prev,
                            reading_time: Math.max(1, Number(e.target.value) || 1),
                          }));
                        }}
                        className="w-full min-h-[42px] px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                      />
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {readTimeCustom ? 'Custom' : 'Auto'}
                      </span>
                    </div>
                  </div>
                </div>

                {currentStatus === 'scheduled' && (
                  <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/70 dark:bg-indigo-950/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5" />
                        Scheduled Go-Live Date &amp; Time
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateForm((prev) => ({
                              ...prev,
                              scheduled_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#16161a] border border-indigo-200 dark:border-indigo-700/40 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                        >
                          +1 Hour
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date();
                            d.setDate(d.getDate() + 1);
                            d.setHours(9, 0, 0, 0);
                            updateForm((prev) => ({ ...prev, scheduled_at: d.toISOString() }));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#16161a] border border-indigo-200 dark:border-indigo-700/40 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                        >
                          Tomorrow 9:00 AM
                        </button>
                      </div>
                    </div>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalValue(formData.scheduled_at)}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          scheduled_at: e.target.value ? new Date(e.target.value).toISOString() : '',
                        }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-white dark:bg-[#121214] text-slate-900 dark:text-white border border-indigo-300 dark:border-indigo-700/50 rounded-xl"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-white/10">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => {
                        const catName = e.target.value;
                        const foundCat = availableCategories.find((c) => c.name === catName);
                        updateForm((prev) => ({
                          ...prev,
                          category: catName,
                          category_slug: foundCat?.slug || slugifyBlogText(catName),
                        }));
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                    >
                      {availableCategories.map((c) => (
                        <option key={c.id || c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Tags (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={tagsInput}
                      onChange={(e) => {
                        setTagsInput(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="Figma, Pre-Press, Typography, Branding"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {blogTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {blogTags.slice(0, 16).map((t) => {
                      const active = tagsInput
                        .split(',')
                        .map((x) => x.trim().toLowerCase())
                        .includes(t.name.toLowerCase());
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleToggleTagChip(t.name)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-blue-400'
                          }`}
                        >
                          #{t.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-white/10">
                  <label className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] flex items-center justify-between gap-3 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <span>Featured Article Spotlight</span>
                    <input
                      type="checkbox"
                      checked={Boolean(formData.featured)}
                      onChange={(e) => updateForm((prev) => ({ ...prev, featured: e.target.checked }))}
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                  </label>
                  <label className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] flex items-center justify-between gap-3 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <span>Enable Reader Comments</span>
                    <input
                      type="checkbox"
                      checked={formData.comments_enabled !== false}
                      onChange={(e) => updateForm((prev) => ({ ...prev, comments_enabled: e.target.checked }))}
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                  </label>
                </div>
              </div>

              {/* Per-Article Reader Visibility Controls */}
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Per-Article Public Display Controls
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Enable or hide metadata and page sections individually for this article.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyDisplayPreset('full')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Full Editorial
                    </button>
                    <button
                      type="button"
                      onClick={() => applyDisplayPreset('minimal')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Minimal Clean
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DISPLAY_OPTION_CONTROLS.map(({ key, label, hint }) => {
                    const enabled = resolvedDisplay[key] !== false;
                    return (
                      <label
                        key={key}
                        className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          enabled
                            ? 'border-blue-500/30 bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] opacity-75'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">{label}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{hint}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => updateDisplayOption(key, e.target.checked)}
                          className="w-4 h-4 accent-blue-600 rounded shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: COVER IMAGE, FOCAL POINT & CREDITS */}
          {editorSection === 'media' && (
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Featured Cover Media &amp; Focal Point
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose from the reusable Media Library or upload JPG, PNG, WebP, GIF, or SVG.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMediaTarget('cover')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{formData.cover_image_url ? 'Replace Cover' : 'Choose Cover Image'}</span>
                  </button>
                  {formData.cover_image_url && (
                    <button
                      type="button"
                      onClick={() => updateForm((prev) => ({ ...prev, cover_image_url: '' }))}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold text-rose-500 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5">
                  {formData.cover_image_url ? (
                    <div className="space-y-2">
                      <div
                        onClick={handleCoverFocalClick}
                        title="Click anywhere on cover to set crop focal point"
                        className="relative aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 cursor-crosshair select-none"
                      >
                        <img
                          src={formData.cover_image_url}
                          alt={formData.alt_text || formData.title || 'Cover preview'}
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: formData.cover_focal_point || '50% 50%' }}
                          className="w-full h-full object-cover"
                        />
                        <span
                          style={{ left: `${focalX}%`, top: `${focalY}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white bg-blue-600/80 shadow-md pointer-events-none"
                        />
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        Focal Point: {formData.cover_focal_point || '50% 50%'} (tap image to reposition)
                      </p>
                    </div>
                  ) : (
                    <div
                      onClick={() => setMediaTarget('cover')}
                      className="aspect-[16/9] rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#121214] flex flex-col items-center justify-center gap-2 text-slate-500 cursor-pointer hover:border-blue-500 transition-colors"
                    >
                      <ImageIcon className="w-6 h-6 text-blue-600 dark:text-sky-400" />
                      <span className="text-xs font-semibold">Select or upload featured image</span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">Cover Image URL</label>
                    <input
                      type="text"
                      value={formData.cover_image_url || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, cover_image_url: e.target.value }))}
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">Alt Text (Accessibility &amp; SEO)</label>
                    <input
                      type="text"
                      value={formData.alt_text || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, alt_text: e.target.value }))}
                      placeholder="Describe the cover image clearly"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">Image Caption</label>
                    <input
                      type="text"
                      value={formData.cover_image_caption || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, cover_image_caption: e.target.value }))}
                      placeholder="Optional caption below hero image"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">Photo / Art Credit</label>
                    <input
                      type="text"
                      value={formData.cover_image_credit || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, cover_image_credit: e.target.value }))}
                      placeholder="e.g., Photo by Anil Shrestha"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: WRITER / AUTHOR & REVISION HISTORY */}
          {editorSection === 'author' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Writer &amp; Byline Override
                </h3>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {formData.author_avatar_url ? (
                      <img
                        src={formData.author_avatar_url}
                        alt={formData.author_name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-blue-600/10 text-blue-600 dark:text-sky-400 flex items-center justify-center font-bold text-sm shrink-0">
                        {(formData.author_name || 'AS').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setMediaTarget('author')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer hover:bg-slate-200 dark:hover:bg-white/15"
                    >
                      Pick Avatar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase text-slate-500">Writer Name</label>
                      <input
                        type="text"
                        value={formData.author_name}
                        onChange={(e) =>
                          updateForm((prev) => ({
                            ...prev,
                            author_name: e.target.value,
                            author_slug: slugifyBlogText(e.target.value, 'author'),
                          }))
                        }
                        className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase text-slate-500">Author Slug</label>
                      <input
                        type="text"
                        value={formData.author_slug || ''}
                        onChange={(e) => updateForm((prev) => ({ ...prev, author_slug: e.target.value }))}
                        placeholder="anil-shrestha"
                        className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">Author Bio</label>
                    <textarea
                      rows={3}
                      value={formData.author_bio || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, author_bio: e.target.value }))}
                      placeholder="Short author bio displayed at the end of the article and on /blog/author/:slug"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                    <span>Saved Revisions ({currentRevisions.length})</span>
                  </h3>
                  {!isCreating && currentRevisions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRevisionsOpen(true)}
                      className="text-xs font-semibold text-blue-600 dark:text-sky-400 cursor-pointer"
                    >
                      Open Drawer
                    </button>
                  )}
                </div>
                {currentRevisions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    Revision snapshots are saved automatically each time you save or publish updates.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {currentRevisions.slice(0, 8).map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{rev.title}</p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            {new Date(rev.created_at).toLocaleString()} · {rev.status}
                          </p>
                          {rev.revision_note && (
                            <p className="text-[11px] text-slate-500 italic truncate">{rev.revision_note}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const restored = await restoreBlogRevision(rev.id);
                            if (restored) {
                              setFormData({
                                ...restored,
                                display_options: resolveBlogDisplayOptions(restored),
                              });
                              setTagsInput((restored.tags || []).join(', '));
                              setIsDirty(false);
                              setFeedback({ type: 'success', message: 'Revision restored & synchronized.' });
                            }
                          }}
                          className="min-h-[36px] shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-blue-500"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restore</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: SEO, CANONICAL & SOCIAL CARD */}
          {editorSection === 'seo' && (
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  SEO, Canonical &amp; Social Card
                </h3>
                <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">SEO Title</label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        seoTitleDisplay.length > 60 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                    >
                      {seoTitleDisplay.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={formData.seo_title || ''}
                    onChange={(e) => updateForm((prev) => ({ ...prev, seo_title: e.target.value }))}
                    placeholder="Defaults to Article Title"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase text-slate-500">Canonical URL</label>
                  <input
                    type="text"
                    value={formData.canonical_url || ''}
                    onChange={(e) => updateForm((prev) => ({ ...prev, canonical_url: e.target.value }))}
                    placeholder={`https://www.anilshrestha11.com.np/blog/${cleanSlugPreview}`}
                    className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold uppercase text-slate-500">SEO Meta Description</label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        seoDescDisplay.length > 160 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                    >
                      {seoDescDisplay.length}/160
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={formData.seo_description || ''}
                    onChange={(e) => updateForm((prev) => ({ ...prev, seo_description: e.target.value }))}
                    placeholder="Defaults to Excerpt"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase text-slate-500">Social Share Title</label>
                  <input
                    type="text"
                    value={formData.social_title || ''}
                    onChange={(e) => updateForm((prev) => ({ ...prev, social_title: e.target.value }))}
                    placeholder="Optional X / LinkedIn title"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase text-slate-500">OpenGraph Image</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={formData.og_image_url || ''}
                      onChange={(e) => updateForm((prev) => ({ ...prev, og_image_url: e.target.value }))}
                      placeholder="Defaults to Cover Image"
                      className="flex-1 min-w-0 min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setMediaTarget('og')}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer"
                      title="Pick OG Image"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-semibold uppercase text-slate-500">Social Description</label>
                  <input
                    type="text"
                    value={formData.social_description || ''}
                    onChange={(e) => updateForm((prev) => ({ ...prev, social_description: e.target.value }))}
                    placeholder="Optional social share description"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                  />
                </div>
              </div>

              {/* Google SERP Preview */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Search Snippet Preview
                </span>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate font-mono">
                  https://www.anilshrestha11.com.np/blog/{cleanSlugPreview}
                </p>
                <p className="text-sm font-semibold text-blue-700 dark:text-sky-400 truncate">
                  {seoTitleDisplay}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {seoDescDisplay}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Compact Mobile Action Bar */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => commitSaveArticle({ overrideStatus: 'draft', createRevision: true })}
            className="flex-1 min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-white/10 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          {formData.slug && (
            <a
              href={`/blog/${cleanSlugPreview}?preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl inline-flex items-center justify-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview</span>
            </a>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => setPublishModalOpen(true)}
            className="flex-1 min-h-[40px] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/20 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>
              {currentStatus === 'published'
                ? 'Update'
                : currentStatus === 'scheduled'
                ? 'Schedule'
                : 'Publish'}
            </span>
          </button>
        </div>

        {/* Media Drawer Picker */}
        <BlogMediaDrawer
          isOpen={mediaTarget !== null}
          onClose={() => setMediaTarget(null)}
          defaultFolder={mediaTarget === 'cover' ? 'covers' : 'general'}
          onSelect={(items: BlogMediaItem[]) => {
            const first = items[0];
            if (!first) return;
            if (mediaTarget === 'cover') {
              updateForm((prev) => ({
                ...prev,
                cover_image_url: first.url,
                alt_text: prev.alt_text || first.alt_text || first.original_name,
                cover_image_caption: prev.cover_image_caption || first.caption || '',
                cover_image_credit: prev.cover_image_credit || first.credit || '',
                cover_focal_point: first.focal_point || prev.cover_focal_point || '50% 50%',
              }));
            } else if (mediaTarget === 'og') {
              updateForm((prev) => ({ ...prev, og_image_url: first.url }));
            } else if (mediaTarget === 'author') {
              updateForm((prev) => ({ ...prev, author_avatar_url: first.url }));
            }
            setMediaTarget(null);
          }}
        />

        {/* Revision History Drawer */}
        {revisionsOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end" onClick={() => setRevisionsOpen(false)}>
            <div
              className="w-full max-w-md bg-white dark:bg-[#18181b] h-full border-l border-slate-200 dark:border-white/10 p-5 flex flex-col justify-between overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Revision History ({currentRevisions.length})
                    </h3>
                  </div>
                  <button type="button" onClick={() => setRevisionsOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {currentRevisions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    Revisions are automatically snapshots created each time you save or publish updates.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {currentRevisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                          <span>{new Date(rev.created_at).toLocaleString()}</span>
                          <span className="uppercase font-bold text-blue-600 dark:text-sky-400">{rev.status}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{rev.title}</p>
                        {rev.revision_note && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                            Note: {rev.revision_note}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-400">{rev.author_name || 'Anil Shrestha'}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              const restored = await restoreBlogRevision(rev.id);
                              if (restored) {
                                setFormData({
                                  ...restored,
                                  display_options: resolveBlogDisplayOptions(restored),
                                });
                                setTagsInput((restored.tags || []).join(', '));
                                setIsDirty(false);
                                setRevisionsOpen(false);
                                setFeedback({ type: 'success', message: 'Revision restored & synchronized.' });
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-blue-500"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Publishing Confirmation Modal */}
        {publishModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4" onClick={() => setPublishModalOpen(false)}>
            <div
              className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  Confirm Article Save &amp; Visibility
                </h3>
                <button type="button" onClick={() => setPublishModalOpen(false)} className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs bg-slate-50 dark:bg-[#121214] p-4 rounded-xl border border-slate-200 dark:border-white/10">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Title:</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-right truncate">{formData.title || '(Missing title)'}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">URL:</span>
                  <span className="font-mono text-blue-600 dark:text-sky-400">/blog/{cleanSlugPreview}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Category:</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{formData.category}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Cover &amp; SEO Alt:</span>
                  <span className={formData.cover_image_url ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                    {formData.cover_image_url ? 'Cover attached' : 'No cover image'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Revision Note (Optional)
                </label>
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="e.g., Added CMYK pre-press table and updated screenshots"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-xl"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => commitSaveArticle({ overrideStatus: 'draft', createRevision: true })}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer"
                >
                  Save as Draft
                </button>
                {formData.scheduled_at && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => commitSaveArticle({ overrideStatus: 'scheduled', createRevision: true })}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    Schedule Post
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => commitSaveArticle({ overrideStatus: 'published', createRevision: true })}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white cursor-pointer inline-flex items-center gap-1.5"
                >
                  {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Publish Live Now</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Unsaved Changes Guard Modal */}
        {unsavedGuardOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 p-6 space-y-4 shadow-2xl">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Unsaved Changes</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                You have unsaved edits in this article. Leaving now will leave them unsaved in Supabase (your local browser autosave remains intact).
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUnsavedGuardOpen(false);
                    setPendingNavTarget(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = pendingNavTarget || '/admin/blog';
                    setIsDirty(false);
                    setUnsavedGuardOpen(false);
                    setPendingNavTarget(null);
                    navigate(next);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Leave Anyway
                </button>
              </div>
            </div>
          </div>
        )}

        <BlogMasterMarkdownModal
          isOpen={masterMdOpen}
          initialTab={masterMdTab}
          currentPost={formData}
          availableCategories={availableCategories.map((c) => c.name)}
          onClose={() => setMasterMdOpen(false)}
          onImport={(patch, parsedKeys, warnings) => {
            setFormData((prev) => ({
              ...prev,
              ...patch,
              id: prev.id,
              sort_order: prev.sort_order,
              display_options: patch.display_options
                ? resolveBlogDisplayOptions({ display_options: patch.display_options })
                : prev.display_options,
            }));
            if (Array.isArray(patch.tags)) {
              setTagsInput(patch.tags.join(', '));
            }
            if (patch.slug) setSlugLocked(true);
            setIsDirty(true);
            setEditorSection('compose');
            setFeedback({
              type: 'success',
              message: `Imported Master Markdown (${parsedKeys.length} frontmatter fields + ${(patch.content_blocks || []).length} blocks).${
                warnings.length > 0 ? ` Note: ${warnings.join(' ')}` : ''
              }`,
            });
          }}
        />
      </AdminLayout>
    );
  }

  // ===========================================================================
  // VIEW 2: BLOG CMS MANAGER (ARTICLES, CATEGORIES/TAGS, MEDIA, COMMENTS)
  // ===========================================================================
  return (
    <AdminLayout
      title="Blog Studio"
      actionButton={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMasterMdTab('prompt');
              setMasterMdOpen(true);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 bg-blue-50 dark:bg-sky-500/10 border border-blue-200 dark:border-sky-500/25 rounded-xl hover:bg-blue-100 dark:hover:bg-sky-500/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">AI Prompt / Import MD</span>
            <span className="sm:hidden">AI MD</span>
          </button>
          <a
            href="/blog"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 rounded-xl hover:bg-slate-200 dark:hover:bg-white/15"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Public Blog</span>
          </a>
          <button
            type="button"
            onClick={() => navigate('/admin/blog/new')}
            className="min-h-[38px] px-3.5 sm:px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Article</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-left">
        {/* Top CMS Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-white/10 pb-3">
          {[
            { id: 'articles' as AdminCmsTab, label: `Articles (${statusCounts.all})`, Icon: BookOpen },
            { id: 'taxonomy' as AdminCmsTab, label: `Categories & Tags (${availableCategories.length + blogTags.length})`, Icon: Layers },
            { id: 'media' as AdminCmsTab, label: `Media Library (${blogMedia.length})`, Icon: ImageIcon },
            {
              id: 'comments' as AdminCmsTab,
              label: `Comments (${blogComments.length}${pendingCommentsCount > 0 ? ` · ${pendingCommentsCount} pending` : ''})`,
              Icon: MessageSquare,
            },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold tabular-nums inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-[#1e1e1e] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-blue-500/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: ARTICLES LIST & BULK OPERATIONS */}
        {activeTab === 'articles' && (
          <div className="space-y-4">
            {/* Status Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  ['all', `All (${statusCounts.all})`],
                  ['published', `Published (${statusCounts.published})`],
                  ['draft', `Drafts (${statusCounts.draft})`],
                  ['scheduled', `Scheduled (${statusCounts.scheduled})`],
                  ['archived', `Archived (${statusCounts.archived})`],
                  ['trash', `Trash (${statusCounts.trash})`],
                ] as [ArticleFilterStatus, string][]
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setFilterStatus(st);
                    setSelectedIds([]);
                  }}
                  className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums cursor-pointer border transition-colors ${
                    filterStatus === st
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                      : 'bg-white dark:bg-[#1e1e1e] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Search & Category Filter */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white dark:bg-[#1e1e1e] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-white/10">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search articles by title, slug, or tags..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-xl"
              >
                <option value="All">All Categories</option>
                {availableCategories.map((c) => (
                  <option key={c.id || c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Bulk Selection Action Bar */}
            {selectedIds.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-blue-900 dark:text-sky-200">
                  {selectedIds.length} article{selectedIds.length === 1 ? '' : 's'} selected
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {filterStatus !== 'trash' ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await bulkBlogAction(selectedIds, 'publish');
                          setSelectedIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Publish
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await bulkBlogAction(selectedIds, 'draft');
                          setSelectedIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Move to Draft
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await bulkBlogAction(selectedIds, 'archive');
                          setSelectedIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Archive
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await bulkBlogAction(selectedIds, 'trash');
                          setSelectedIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Move to Trash
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await bulkBlogAction(selectedIds, 'restore');
                          setSelectedIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Restore Selected
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteTarget({
                            title: 'Permanently Delete Selected Posts?',
                            message: `This will permanently remove ${selectedIds.length} article(s) and their revision history from Supabase.`,
                            onConfirm: async () => {
                              await bulkBlogAction(selectedIds, 'delete');
                              setSelectedIds([]);
                            },
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Delete Forever
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Articles List */}
            {filteredPosts.length === 0 ? (
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center space-y-3">
                <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {blogPosts.length === 0 ? 'No blog posts published yet' : 'No articles match this filter'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Create your first news announcement, visual workflow guide, or pre-press tip to share on /blog.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/admin/blog/new')}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Write New Post</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-2 text-xs text-slate-500">
                  <input
                    type="checkbox"
                    checked={filteredPosts.length > 0 && selectedIds.length === filteredPosts.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filteredPosts.map((p) => p.id) : [])
                    }
                    className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                  />
                  <span>Select all visible ({filteredPosts.length})</span>
                </div>

                {filteredPosts.map((post, idx) => {
                  const effStatus = getEffectiveStatus(post);
                  const live = isBlogPostPubliclyLive(post);
                  const isChecked = selectedIds.includes(post.id);
                  return (
                    <div
                      key={post.id}
                      className={`p-4 rounded-2xl bg-white dark:bg-[#1e1e1e] border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ${
                        isChecked
                          ? 'border-blue-500 ring-1 ring-blue-500/30'
                          : 'border-slate-200 dark:border-white/10 hover:border-blue-500/40'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, post.id] : prev.filter((x) => x !== post.id)
                            )
                          }
                          className="w-4 h-4 mt-1 accent-blue-600 rounded cursor-pointer shrink-0"
                        />

                        {post.cover_image_url ? (
                          <img
                            src={post.cover_image_url}
                            alt={post.alt_text || post.title}
                            referrerPolicy="no-referrer"
                            style={{ objectPosition: post.cover_focal_point || '50% 50%' }}
                            className="w-16 h-12 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 flex items-center justify-center text-blue-600 dark:text-sky-400 shrink-0">
                            <BookOpen className="w-5 h-5" />
                          </div>
                        )}

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {post.title || 'Untitled Article'}
                            </h3>
                            <span
                              className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${
                                post.deleted_at
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : effStatus === 'published'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : effStatus === 'scheduled'
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : effStatus === 'archived'
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {post.deleted_at ? 'Trashed' : effStatus}
                            </span>
                            {post.featured && (
                              <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                                · <Sparkles className="w-3 h-3" /> Featured
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                            {post.subtitle || post.excerpt || 'No summary added'}
                          </p>

                          <div className="text-[11px] font-mono tabular-nums text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>{post.category}</span>
                            <span>·</span>
                            <span>{post.reading_time || 3} min read</span>
                            {typeof post.views_count === 'number' && post.views_count > 0 && (
                              <>
                                <span>·</span>
                                <span>{post.views_count} views</span>
                              </>
                            )}
                            {effStatus === 'scheduled' && post.scheduled_at && (
                              <>
                                <span>·</span>
                                <span className="text-indigo-500 inline-flex items-center gap-1">
                                  <CalendarClock className="w-3 h-3" />
                                  {new Date(post.scheduled_at).toLocaleString()}
                                </span>
                              </>
                            )}
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline truncate max-w-[200px]">/blog/{post.slug}</span>
                          </div>
                        </div>
                      </div>

                      {/* Row Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 lg:pt-0 border-t border-slate-100 dark:border-white/5 lg:border-t-0">
                        {!post.deleted_at ? (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMove(post.id, -1)}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filteredPosts.length - 1}
                              onClick={() => handleMove(post.id, 1)}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBlogPostFeature(post.id)}
                              className={`min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg cursor-pointer ${
                                post.featured
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                                  : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                              }`}
                              title={post.featured ? 'Unfeature' : 'Feature article'}
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBlogPostPublish(post.id)}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                              title={live ? 'Unpublish to draft' : 'Publish live'}
                            >
                              {live ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const dup = await duplicateBlogPost(post.id);
                                if (dup) navigate(`/admin/blog/${dup.id}`);
                              }}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                              title="Duplicate Article"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`/blog/${post.slug}${live ? '' : '?preview=1'}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-blue-600"
                              title={live ? 'View Live Post' : 'Preview Draft'}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/blog/${post.id}`)}
                              className="min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await saveBlogPost({
                                  ...post,
                                  status: 'archived',
                                  published: false,
                                  archived_at: new Date().toISOString(),
                                });
                              }}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-800 cursor-pointer"
                              title="Archive"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteBlogPost(post.id, false);
                              }}
                              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="Move to Trash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => restoreBlogPost(post.id, 'draft')}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Restore Draft</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteTarget({
                                  title: 'Delete Article Permanently?',
                                  message: `Are you sure you want to permanently erase "${post.title}"? This cannot be undone.`,
                                  onConfirm: async () => {
                                    await deleteBlogPost(post.id, true);
                                  },
                                })
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Delete Forever
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CATEGORIES & TAGS */}
        {activeTab === 'taxonomy' && (
          <div className="space-y-6">
            {taxonomyMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-700 dark:text-emerald-300">
                {taxonomyMessage}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Categories Manager */}
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Blog Categories ({availableCategories.length})</span>
                </h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!categoryDraft.name.trim()) return;
                    const payload: BlogCategory = {
                      id: categoryDraft.id || `cat-${Date.now().toString(36)}`,
                      name: categoryDraft.name.trim(),
                      slug: categoryDraft.slug.trim() || slugifyBlogText(categoryDraft.name, 'cat'),
                      description: categoryDraft.description || '',
                      color: categoryDraft.color || '#2563eb',
                      sort_order: Number(categoryDraft.sort_order) || availableCategories.length + 1,
                    };
                    const ok = await saveBlogCategory(payload);
                    if (ok) {
                      setCategoryDraft({ id: '', name: '', slug: '', description: '', color: '#2563eb', sort_order: availableCategories.length + 2 });
                      setTaxonomyMessage(`Saved category "${payload.name}".`);
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10"
                >
                  <input
                    type="text"
                    required
                    value={categoryDraft.name}
                    onChange={(e) =>
                      setCategoryDraft((prev) => ({
                        ...prev,
                        name: e.target.value,
                        slug: prev.id ? prev.slug : slugifyBlogText(e.target.value, 'cat'),
                      }))
                    }
                    placeholder="Category name"
                    className="px-3 py-2 text-xs bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                  />
                  <input
                    type="text"
                    value={categoryDraft.slug}
                    onChange={(e) => setCategoryDraft((prev) => ({ ...prev, slug: e.target.value }))}
                    placeholder="slug-name"
                    className="px-3 py-2 text-xs font-mono bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                  />
                  <input
                    type="text"
                    value={categoryDraft.description || ''}
                    onChange={(e) => setCategoryDraft((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Short category description"
                    className="sm:col-span-2 px-3 py-2 text-xs bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={categoryDraft.color || '#2563eb'}
                      onChange={(e) => setCategoryDraft((prev) => ({ ...prev, color: e.target.value }))}
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                    />
                    <input
                      type="number"
                      value={categoryDraft.sort_order}
                      onChange={(e) => setCategoryDraft((prev) => ({ ...prev, sort_order: Number(e.target.value) || 1 }))}
                      className="w-20 px-2.5 py-1.5 text-xs bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                      title="Sort order"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    {categoryDraft.id && (
                      <button
                        type="button"
                        onClick={() => setCategoryDraft({ id: '', name: '', slug: '', description: '', color: '#2563eb', sort_order: 1 })}
                        className="px-3 py-1.5 text-xs rounded-lg bg-slate-200 dark:bg-white/10 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                    >
                      {categoryDraft.id ? 'Update' : 'Add Category'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {availableCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color || '#2563eb' }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{cat.name}</p>
                          <p className="text-[11px] font-mono text-slate-400 truncate">/blog/category/{cat.slug}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCategoryDraft(cat)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Category"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlogCategory(cat.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="Delete Category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tags Manager */}
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Blog Tags ({blogTags.length})</span>
                </h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!tagDraft.name.trim()) return;
                    const payload: BlogTag = {
                      id: tagDraft.id || `tag-${Date.now().toString(36)}`,
                      name: tagDraft.name.trim(),
                      slug: tagDraft.slug.trim() || slugifyBlogText(tagDraft.name, 'tag'),
                      description: tagDraft.description || '',
                    };
                    const ok = await saveBlogTag(payload);
                    if (ok) {
                      setTagDraft({ id: '', name: '', slug: '', description: '' });
                      setTaxonomyMessage(`Saved tag "#${payload.name}".`);
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10"
                >
                  <input
                    type="text"
                    required
                    value={tagDraft.name}
                    onChange={(e) =>
                      setTagDraft((prev) => ({
                        ...prev,
                        name: e.target.value,
                        slug: prev.id ? prev.slug : slugifyBlogText(e.target.value, 'tag'),
                      }))
                    }
                    placeholder="Tag label (e.g., Typography)"
                    className="px-3 py-2 text-xs bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                  />
                  <input
                    type="text"
                    value={tagDraft.slug}
                    onChange={(e) => setTagDraft((prev) => ({ ...prev, slug: e.target.value }))}
                    placeholder="slug"
                    className="px-3 py-2 text-xs font-mono bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-lg"
                  />
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    {tagDraft.id && (
                      <button
                        type="button"
                        onClick={() => setTagDraft({ id: '', name: '', slug: '', description: '' })}
                        className="px-3 py-1.5 text-xs rounded-lg bg-slate-200 dark:bg-white/10 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                    >
                      {tagDraft.id ? 'Update Tag' : 'Add Tag'}
                    </button>
                  </div>
                </form>

                {blogTags.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Tags added on articles or created above appear here with archive pages at /blog/tag/:slug.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {blogTags.map((tag) => (
                      <div
                        key={tag.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          #{tag.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTagDraft(tag)}
                          className="text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Edit Tag"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlogTag(tag.id)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Delete Tag"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BLOG MEDIA LIBRARY */}
        {activeTab === 'media' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Reusable Editorial Media Library
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload multi-image galleries, set focal points, sanitize SVGs, track article usage, and organize folders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMediaTarget('library')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Open Full Media Studio</span>
              </button>
            </div>

            {blogMedia.length === 0 ? (
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center space-y-3">
                <ImageIcon className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">No dedicated blog assets yet</p>
                <p className="text-xs text-slate-500">Click &ldquo;Open Full Media Studio&rdquo; to drag &amp; drop photos, SVGs, or downloads.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {blogMedia.map((asset) => (
                  <div
                    key={asset.id}
                    className="rounded-xl overflow-hidden bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-slate-100 dark:bg-black/40 overflow-hidden">
                      {asset.mime_type.startsWith('image/') ? (
                        <img
                          src={asset.url}
                          alt={asset.alt_text || asset.original_name}
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: asset.focal_point || '50% 50%' }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <FileText className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {asset.original_name}
                      </p>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                        <span>{asset.folder}</span>
                        <button
                          type="button"
                          onClick={() => deleteBlogMediaItem(asset.id)}
                          className="text-rose-500 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: READER COMMENTS MODERATION */}
        {activeTab === 'comments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'pending', 'approved'] as const).map((cf) => (
                <button
                  key={cf}
                  type="button"
                  onClick={() => setCommentFilter(cf)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer border ${
                    commentFilter === cf
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                      : 'bg-white dark:bg-[#1e1e1e] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {cf}
                </button>
              ))}
            </div>

            {filteredComments.length === 0 ? (
              <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-blue-600 dark:text-sky-400 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">No reader comments in this view</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">{c.author_name}</span>
                        {c.author_email && <span className="text-slate-400 font-mono">({c.author_email})</span>}
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            c.approved
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {c.approved ? 'Approved' : 'Pending Review'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300">{c.body}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        On: {postTitleById.get(c.post_id) || c.post_id} · {new Date(c.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => moderateBlogComment(c.id, !c.approved)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          c.approved
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {c.approved ? 'Hide' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlogComment(c.id)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        title="Delete Comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Media Studio Modal for Library Tab */}
      <BlogMediaDrawer
        isOpen={mediaTarget === 'library'}
        onClose={() => setMediaTarget(null)}
        onSelect={() => setMediaTarget(null)}
      />

      {/* Delete Confirmation Modal */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{confirmDeleteTarget.title}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">{confirmDeleteTarget.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await confirmDeleteTarget.onConfirm();
                  setConfirmDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <BlogMasterMarkdownModal
        isOpen={masterMdOpen}
        initialTab={masterMdTab}
        availableCategories={availableCategories.map((c) => c.name)}
        onClose={() => setMasterMdOpen(false)}
        onImport={(patch, parsedKeys, warnings) => {
          const fresh = createEmptyPost(
            (blogPosts?.length || 0) + 1,
            profile.name,
            profile.profile_image_url
          );
          const merged: BlogPost = {
            ...fresh,
            ...patch,
            display_options: patch.display_options
              ? resolveBlogDisplayOptions({ display_options: patch.display_options })
              : fresh.display_options,
          };
          pendingMasterImportRef.current = merged;
          setFormData(merged);
          setTagsInput((merged.tags || []).join(', '));
          setSlugLocked(Boolean(merged.slug));
          setIsDirty(true);
          setEditorSection('compose');
          setFeedback({
            type: 'success',
            message: `Imported Master Markdown (${parsedKeys.length} frontmatter fields + ${(patch.content_blocks || []).length} blocks).${
              warnings.length > 0 ? ` Note: ${warnings.join(' ')}` : ''
            }`,
          });
          navigate('/admin/blog/new');
        }}
      />
    </AdminLayout>
  );
};
