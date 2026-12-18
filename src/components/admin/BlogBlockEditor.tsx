import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Type,
  Heading,
  List,
  CheckSquare,
  Quote,
  Lightbulb,
  Code2,
  Table2,
  Minus,
  Image as ImageIcon,
  Images,
  Video,
  Columns2,
  MousePointerClick,
  ChevronDownSquare,
  FolderKanban,
  FileDown,
  Bookmark,
  Eye,
  FileCode2,
  LayoutList,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Plus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Link as LinkIcon,
  Upload,
  Crosshair,
  Sparkles,
  Check,
} from 'lucide-react';
import type {
  BlogBlock,
  BlogBlockType,
  BlogCalloutVariant,
  BlogMediaItem,
} from '../../types/database';
import {
  blocksToMarkdown,
  calculateBlogMetrics,
  createBlogBlockId,
  markdownToBlocks,
  type DynamicCalloutContext,
} from '../../lib/blogContent';
import { useData } from '../../context/DataContext';
import { MarkdownArticleRenderer } from '../public/MarkdownArticleRenderer';
import { BlogMediaDrawer } from './BlogMediaDrawer';

interface BlogBlockEditorProps {
  markdown: string;
  blocks: BlogBlock[];
  editorMode: 'visual' | 'markdown';
  autosaveLabel?: string;
  articleContext?: Omit<DynamicCalloutContext, 'blockText'>;
  onChange: (next: {
    markdown: string;
    blocks: BlogBlock[];
    editorMode: 'visual' | 'markdown';
  }) => void;
  onSaveShortcut?: () => void;
}

const BLOCK_CATALOG: {
  type: BlogBlockType;
  label: string;
  Icon: React.FC<{ size?: number; className?: string }>;
}[] = [
  { type: 'paragraph', label: 'Paragraph', Icon: Type },
  { type: 'heading', label: 'Heading H1–H6', Icon: Heading },
  { type: 'list', label: 'List / Checklist', Icon: List },
  { type: 'callout', label: 'Callout (Tip/Warn)', Icon: Lightbulb },
  { type: 'blockquote', label: 'Blockquote', Icon: Quote },
  { type: 'code', label: 'Code Block', Icon: Code2 },
  { type: 'image', label: 'Image (Focal/Crop)', Icon: ImageIcon },
  { type: 'gallery', label: 'Image Gallery', Icon: Images },
  { type: 'comparison', label: 'Before / After', Icon: Columns2 },
  { type: 'video', label: 'Video Embed', Icon: Video },
  { type: 'table', label: 'Data Table', Icon: Table2 },
  { type: 'cta', label: 'CTA Button', Icon: MousePointerClick },
  { type: 'accordion', label: 'Accordion', Icon: ChevronDownSquare },
  { type: 'tabs', label: 'Tabs Block', Icon: FolderKanban },
  { type: 'file_download', label: 'File Download', Icon: FileDown },
  { type: 'divider', label: 'Divider Line', Icon: Minus },
  { type: 'footnote', label: 'Footnote', Icon: Bookmark },
];

function createDefaultBlock(type: BlogBlockType): BlogBlock {
  const id = createBlogBlockId(type.slice(0, 3));
  switch (type) {
    case 'heading':
      return { id, type, level: 2, text: 'Section Heading', align: 'left' };
    case 'paragraph':
      return { id, type, text: '', align: 'left' };
    case 'list':
      return { id, type, listStyle: 'unordered', items: ['First point', 'Second point'] };
    case 'blockquote':
      return { id, type, text: 'Great typography gives ideas room to breathe.', citation: 'Anil Shrestha' };
    case 'callout':
      return { id, type, variant: 'tip', title: '', text: 'Share a practical insight here.' };
    case 'code':
      return { id, type, language: 'typescript', filename: 'tokens.ts', code: 'export const accent = "#2563eb";' };
    case 'table':
      return {
        id,
        type,
        headers: ['Specification', 'Print (CMYK)', 'Digital (RGB)'],
        rows: [
          ['Resolution', '300 DPI', '72–144 PPI'],
          ['Color Profile', 'FOGRA39', 'sRGB'],
        ],
      };
    case 'divider':
      return { id, type };
    case 'image':
      return {
        id,
        type,
        url: '',
        alt: '',
        caption: '',
        credit: '',
        width: 'standard',
        aspectRatio: 'auto',
        focalPoint: '50% 50%',
        align: 'left',
      };
    case 'gallery':
      return { id, type, galleryLayout: 'grid', columns: 2, caption: '', images: [] };
    case 'video':
      return { id, type, videoUrl: '', caption: '' };
    case 'comparison':
      return {
        id,
        type,
        beforeUrl: '',
        afterUrl: '',
        beforeLabel: 'Before',
        afterLabel: 'After',
        caption: '',
      };
    case 'cta':
      return {
        id,
        type,
        title: 'Ready to craft your brand identity?',
        text: 'Let us collaborate on print, packaging, or UI/UX systems.',
        buttonLabel: 'Start a Project',
        buttonUrl: '/contact',
        ctaStyle: 'primary',
      };
    case 'accordion':
      return {
        id,
        type,
        sections: [
          { title: 'How do I prepare files for offset printing?', body: 'Use CMYK, 3mm bleed, and outline fonts.' },
        ],
      };
    case 'tabs':
      return {
        id,
        type,
        sections: [
          { title: 'Print Specs', body: 'CMYK · 300 DPI · 3mm Bleed' },
          { title: 'Web Export', body: 'WebP / AVIF · sRGB · 2x Retina' },
        ],
      };
    case 'file_download':
      return {
        id,
        type,
        title: 'Pre-Press Checklist PDF',
        url: '',
        fileSize: '420 KB',
        fileDescription: 'Printable checklist before sending artwork to press.',
      };
    case 'footnote':
      return { id, type, footnoteId: '1', text: 'Reference source or studio attribution.' };
    default:
      return { id, type: 'paragraph', text: '' };
  }
}

export const BlogBlockEditor: React.FC<BlogBlockEditorProps> = ({
  markdown,
  blocks,
  editorMode,
  autosaveLabel,
  articleContext,
  onChange,
  onSaveShortcut,
}) => {
  const { uploadBlogMediaFile } = useData();
  const [viewTab, setViewTab] = useState<'edit' | 'preview'>('edit');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [isUploadingInline, setIsUploadingInline] = useState(false);

  // Media Drawer targeting specific block fields
  const [mediaDrawerTarget, setMediaDrawerTarget] = useState<{
    blockId: string;
    field: 'image' | 'gallery' | 'before' | 'after' | 'download' | 'markdown';
  } | null>(null);

  // Undo / Redo Snapshot Stack
  const [history, setHistory] = useState<{ blocks: BlogBlock[]; markdown: string }[]>([]);
  const [future, setFuture] = useState<{ blocks: BlogBlock[]; markdown: string }[]>([]);
  const markdownRef = useRef<HTMLTextAreaElement>(null);

  const normalizedBlocks = useMemo(() => {
    if (editorMode === 'markdown') {
      const parsed = markdownToBlocks(markdown || '');
      return parsed.length > 0 ? parsed : [createDefaultBlock('paragraph')];
    }
    if (Array.isArray(blocks) && blocks.length > 0) return blocks;
    const parsed = markdownToBlocks(markdown || '');
    return parsed.length > 0 ? parsed : [createDefaultBlock('paragraph')];
  }, [blocks, markdown, editorMode]);

  const metrics = useMemo(
    () => calculateBlogMetrics(markdown, editorMode === 'visual' ? normalizedBlocks : undefined, editorMode),
    [markdown, normalizedBlocks, editorMode]
  );

  const pushUndoSnapshot = () => {
    setHistory((prev) => [...prev.slice(-24), { blocks: normalizedBlocks, markdown }]);
    setFuture([]);
  };

  const commitBlocks = (nextBlocks: BlogBlock[], recordHistory = true) => {
    if (recordHistory) pushUndoSnapshot();
    const nextMarkdown = blocksToMarkdown(nextBlocks);
    onChange({ blocks: nextBlocks, markdown: nextMarkdown, editorMode });
  };

  const commitMarkdown = (nextMarkdown: string, recordHistory = false) => {
    if (recordHistory) pushUndoSnapshot();
    const parsed = markdownToBlocks(nextMarkdown);
    onChange({
      blocks: parsed.length > 0 ? parsed : [createDefaultBlock('paragraph')],
      markdown: nextMarkdown,
      editorMode,
    });
  };

  const switchMode = (targetMode: 'visual' | 'markdown') => {
    if (targetMode === editorMode) return;
    if (targetMode === 'markdown') {
      const syncedMd = blocksToMarkdown(normalizedBlocks);
      onChange({ blocks: normalizedBlocks, markdown: syncedMd, editorMode: 'markdown' });
    } else {
      const syncedBlocks = markdownToBlocks(markdown);
      onChange({
        blocks: syncedBlocks.length > 0 ? syncedBlocks : [createDefaultBlock('paragraph')],
        markdown,
        editorMode: 'visual',
      });
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [...f, { blocks: normalizedBlocks, markdown }]);
    onChange({ blocks: prev.blocks, markdown: prev.markdown, editorMode });
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    setFuture((f) => f.slice(0, -1));
    setHistory((h) => [...h, { blocks: normalizedBlocks, markdown }]);
    onChange({ blocks: next.blocks, markdown: next.markdown, editorMode });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveShortcut?.();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          handleUndo();
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const updateBlock = (id: string, patch: Partial<BlogBlock>) => {
    commitBlocks(
      normalizedBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      false
    );
  };

  const addBlock = (type: BlogBlockType, afterIndex?: number) => {
    const blk = createDefaultBlock(type);
    const next = [...normalizedBlocks];
    if (typeof afterIndex === 'number') {
      next.splice(afterIndex + 1, 0, blk);
    } else {
      next.push(blk);
    }
    commitBlocks(next, true);
    setInsertMenuOpen(false);
  };

  const moveBlock = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= normalizedBlocks.length || fromIdx === toIdx) return;
    const next = [...normalizedBlocks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitBlocks(next, true);
  };

  const duplicateBlock = (idx: number) => {
    const src = normalizedBlocks[idx];
    if (!src) return;
    const clone: BlogBlock = {
      ...JSON.parse(JSON.stringify(src)),
      id: createBlogBlockId(src.type.slice(0, 3)),
    };
    const next = [...normalizedBlocks];
    next.splice(idx + 1, 0, clone);
    commitBlocks(next, true);
  };

  const removeBlock = (id: string) => {
    const next = normalizedBlocks.filter((b) => b.id !== id);
    commitBlocks(next.length > 0 ? next : [createDefaultBlock('paragraph')], true);
  };

  const applyInlineWrapper = (blockId: string, prefix: string, suffix: string, fallbackText = 'text') => {
    const target = normalizedBlocks.find((b) => b.id === blockId);
    if (!target) return;
    const currentText = target.text || '';
    updateBlock(blockId, {
      text: currentText ? `${currentText} ${prefix}${fallbackText}${suffix}` : `${prefix}${fallbackText}${suffix}`,
    });
  };

  const applyMarkdownInsert = (snippet: string) => {
    const el = markdownRef.current;
    if (!el) {
      commitMarkdown(`${markdown}\n${snippet}`, true);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const before = markdown.slice(0, start);
    const after = markdown.slice(end);
    const next = `${before}${snippet}${after}`;
    commitMarkdown(next, true);
  };

  const handlePasteUpload = async (e: React.ClipboardEvent, targetBlockId?: string) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f && f.type.startsWith('image/')) files.push(f);
      }
    }
    if (files.length === 0) return;
    e.preventDefault();
    setIsUploadingInline(true);
    for (const file of files) {
      const res = await uploadBlogMediaFile(file, { folder: 'inline' });
      if (res.success && res.item) {
        if (editorMode === 'markdown') {
          applyMarkdownInsert(`\n![${res.item.alt_text || 'Image'}](${res.item.url})\n`);
        } else if (targetBlockId) {
          const blk = normalizedBlocks.find((b) => b.id === targetBlockId);
          if (blk?.type === 'image') {
            updateBlock(targetBlockId, { url: res.item.url, alt: res.item.alt_text || '' });
          } else {
            const idx = normalizedBlocks.findIndex((b) => b.id === targetBlockId);
            const imgBlk: BlogBlock = {
              id: createBlogBlockId('img'),
              type: 'image',
              url: res.item.url,
              alt: res.item.alt_text || '',
              width: 'standard',
              aspectRatio: 'auto',
              focalPoint: res.item.focal_point || '50% 50%',
            };
            const next = [...normalizedBlocks];
            next.splice(idx >= 0 ? idx + 1 : next.length, 0, imgBlk);
            commitBlocks(next, true);
          }
        }
      }
    }
    setIsUploadingInline(false);
  };

  const handleDirectFileUploadForBlock = async (files: FileList | File[], blockId: string, mode: 'single' | 'gallery' | 'download') => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploadingInline(true);
    const uploaded: BlogMediaItem[] = [];
    for (const f of list) {
      const res = await uploadBlogMediaFile(f, {
        folder: mode === 'gallery' ? 'galleries' : mode === 'download' ? 'downloads' : 'inline',
      });
      if (res.success && res.item) uploaded.push(res.item);
    }
    setIsUploadingInline(false);
    if (uploaded.length === 0) return;

    const target = normalizedBlocks.find((b) => b.id === blockId);
    if (!target) return;

    if (mode === 'single') {
      updateBlock(blockId, {
        url: uploaded[0].url,
        alt: target.alt || uploaded[0].alt_text || '',
        focalPoint: uploaded[0].focal_point || '50% 50%',
      });
    } else if (mode === 'download') {
      const kb = Math.max(1, Math.round(uploaded[0].file_size / 1024));
      updateBlock(blockId, {
        url: uploaded[0].url,
        fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      });
    } else if (mode === 'gallery') {
      const newImgs = uploaded.map((u) => ({
        url: u.url,
        alt: u.alt_text || '',
        caption: u.caption || '',
        credit: u.credit || '',
        focalPoint: u.focal_point || '50% 50%',
      }));
      updateBlock(blockId, {
        images: [...(target.images || []), ...newImgs],
      });
    }
  };

  const handleMediaSelection = (items: BlogMediaItem[]) => {
    if (!mediaDrawerTarget || items.length === 0) return;
    const { blockId, field } = mediaDrawerTarget;

    if (field === 'markdown') {
      const snippets = items.map((m) => `![${m.alt_text || 'Image'}](${m.url})`).join('\n');
      applyMarkdownInsert(`\n${snippets}\n`);
      return;
    }

    const blk = normalizedBlocks.find((b) => b.id === blockId);
    if (!blk) return;

    if (field === 'image') {
      const first = items[0];
      updateBlock(blockId, {
        url: first.url,
        alt: blk.alt || first.alt_text || '',
        caption: blk.caption || first.caption || '',
        credit: blk.credit || first.credit || '',
        focalPoint: first.focal_point || '50% 50%',
      });
    } else if (field === 'gallery') {
      const mapped = items.map((m) => ({
        url: m.url,
        alt: m.alt_text || '',
        caption: m.caption || '',
        credit: m.credit || '',
        focalPoint: m.focal_point || '50% 50%',
      }));
      updateBlock(blockId, { images: [...(blk.images || []), ...mapped] });
    } else if (field === 'before') {
      updateBlock(blockId, { beforeUrl: items[0].url });
    } else if (field === 'after') {
      updateBlock(blockId, { afterUrl: items[0].url });
    } else if (field === 'download') {
      const first = items[0];
      const kb = Math.max(1, Math.round((first.file_size || 0) / 1024));
      updateBlock(blockId, {
        url: first.url,
        fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      });
    }
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[95] bg-white dark:bg-[#0d0d0f] flex flex-col overflow-hidden'
          : 'rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] flex flex-col overflow-hidden'
      }
      onPaste={(e) => void handlePasteUpload(e)}
    >
      {/* Top Editor Control Bar */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.025] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center justify-between sm:justify-start gap-2 overflow-x-auto no-scrollbar">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setViewTab('edit');
                switchMode('visual');
              }}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewTab === 'edit' && editorMode === 'visual'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <LayoutList size={13} /> <span>Blocks</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewTab('edit');
                switchMode('markdown');
              }}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewTab === 'edit' && editorMode === 'markdown'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <FileCode2 size={13} /> <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab(viewTab === 'preview' ? 'edit' : 'preview')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewTab === 'preview'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Eye size={13} /> <span>Preview</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              title="Undo (Ctrl/Cmd+Z)"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={handleRedo}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="sm:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-slate-700 dark:text-slate-200 cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Writing Mode'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {isUploadingInline && (
            <span className="text-blue-600 dark:text-sky-400 font-semibold">Uploading pasted media...</span>
          )}
          {autosaveLabel && <span className="truncate max-w-[180px]">{autosaveLabel}</span>}
          <span>
            {metrics.wordCount} words · {metrics.charCount} chars · ~{metrics.readingTime} min
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="hidden sm:inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-slate-700 dark:text-slate-200 font-sans font-semibold cursor-pointer"
            title={isFullscreen ? 'Exit Full-Screen (Esc)' : 'Full-Screen Writing Mode'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      {/* Main Editor Body */}
      <div className={`flex-1 overflow-y-auto p-3 sm:p-5 ${isFullscreen ? 'max-w-5xl w-full mx-auto' : ''}`}>
        {viewTab === 'preview' ? (
          <div className="max-w-3xl mx-auto py-4">
            <MarkdownArticleRenderer
              content={editorMode === 'markdown' ? markdown : blocksToMarkdown(normalizedBlocks)}
              blocks={editorMode === 'visual' ? normalizedBlocks : undefined}
              editorMode={editorMode}
              articleContext={articleContext}
            />
          </div>
        ) : editorMode === 'markdown' ? (
          <MarkdownEditorWithImageLinks
            markdown={markdown}
            markdownRef={markdownRef}
            isFullscreen={isFullscreen}
            onChange={commitMarkdown}
            onApplyInsert={applyMarkdownInsert}
            onPasteUpload={handlePasteUpload}
            onDropUpload={async (files) => {
              setIsUploadingInline(true);
              for (const f of Array.from(files)) {
                const res = await uploadBlogMediaFile(f, { folder: 'inline' });
                if (res.success && res.item) {
                  applyMarkdownInsert(`\n![${res.item.alt_text || 'Image'}](${res.item.url})\n`);
                }
              }
              setIsUploadingInline(false);
            }}
            onOpenMediaDrawer={() => setMediaDrawerTarget({ blockId: 'markdown', field: 'markdown' })}
          />
        ) : (
          <div className="space-y-3">
            {normalizedBlocks.map((block, idx) => (
              <div
                key={block.id}
                draggable
                onDragStart={() => setDraggedIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedIdx !== null) {
                    moveBlock(draggedIdx, idx);
                    setDraggedIdx(null);
                  }
                }}
                onPaste={(e) => void handlePasteUpload(e, block.id)}
                className={`group rounded-xl border p-3.5 transition-colors bg-white dark:bg-[#16161a] ${
                  draggedIdx === idx
                    ? 'border-blue-500 opacity-70'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                {/* Block Header Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-white/5">
                  <div className="flex items-center gap-2">
                    <span
                      className="cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      title="Drag to reorder block"
                    >
                      <GripVertical size={15} />
                    </span>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-sky-400 font-semibold">
                      {block.type.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {(block.type === 'heading' || block.type === 'paragraph') && (
                      <div className="flex items-center border-r border-slate-200 dark:border-white/10 pr-1.5 mr-0.5 gap-0.5">
                        {(['left', 'center', 'right', 'justify'] as const).map((al) => {
                          const Icon =
                            al === 'center'
                              ? AlignCenter
                              : al === 'right'
                              ? AlignRight
                              : al === 'justify'
                              ? AlignJustify
                              : AlignLeft;
                          return (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateBlock(block.id, { align: al })}
                              className={`min-h-[34px] min-w-[34px] sm:min-h-[28px] sm:min-w-[28px] flex items-center justify-center rounded-lg cursor-pointer ${
                                (block.align || 'left') === al
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                              }`}
                              title={`Align ${al}`}
                            >
                              <Icon size={13} />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, idx - 1)}
                      className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === normalizedBlocks.length - 1}
                      onClick={() => moveBlock(idx, idx + 1)}
                      className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateBlock(idx)}
                      className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      title="Duplicate Block"
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Delete Block"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Block-Specific Editor Controls */}
                {block.type === 'heading' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={block.level || 2}
                      onChange={(e) =>
                        updateBlock(block.id, { level: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6 })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-xs font-mono"
                    >
                      {[1, 2, 3, 4, 5, 6].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          H{lvl}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      placeholder="Heading title..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] font-bold text-slate-900 dark:text-white text-base focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {block.type === 'paragraph' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1 text-slate-500">
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '**', '**', 'bold')}
                        className="min-h-[34px] min-w-[34px] px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold cursor-pointer"
                        title="Insert Bold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '*', '*', 'italic')}
                        className="min-h-[34px] min-w-[34px] px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs italic cursor-pointer"
                        title="Insert Italic"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '<u>', '</u>', 'underlined')}
                        className="min-h-[34px] min-w-[34px] px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs underline cursor-pointer"
                        title="Insert Underline"
                      >
                        U
                      </button>
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '~~', '~~', 'strike')}
                        className="min-h-[34px] min-w-[34px] px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs line-through cursor-pointer"
                        title="Insert Strikethrough"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '`', '`', 'code')}
                        className="min-h-[34px] min-w-[34px] px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-mono cursor-pointer"
                        title="Inline Code"
                      >
                        {`</>`}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyInlineWrapper(block.id, '[', '](https://)', 'link text')}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-xs cursor-pointer"
                        title="Insert Link"
                      >
                        Link
                      </button>
                    </div>
                    <textarea
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={3}
                      placeholder="Write paragraph text (supports **bold**, *italic*, <u>underline</u>, ~~strike~~, `code`, [link](url), [^1])..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {block.type === 'list' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={block.listStyle || 'unordered'}
                        onChange={(e) =>
                          updateBlock(block.id, { listStyle: e.target.value as any })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-xs font-medium"
                      >
                        <option value="unordered">Bulleted List (prefix 2 spaces to nest)</option>
                        <option value="ordered">Numbered List</option>
                        <option value="checklist">Checklist ([ ] / [x])</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, {
                            items: [
                              ...(block.items || []),
                              block.listStyle === 'checklist' ? '[ ] New task' : 'New item',
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400"
                      >
                        <Plus size={13} /> Add Item
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {(block.items || []).map((item, i) => (
                        <div key={i} className="flex items-center gap-2">
                          {block.listStyle === 'checklist' && (
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = item.trim();
                                const isDone = /^\[[xX]\]\s/.test(trimmed);
                                const text = trimmed.replace(/^\[[ xX]\]\s*/, '');
                                const toggled = `${item.startsWith('  ') ? '  ' : ''}[${isDone ? ' ' : 'x'}] ${text}`;
                                const next = [...(block.items || [])];
                                next[i] = toggled;
                                updateBlock(block.id, { items: next });
                              }}
                              className="text-blue-600 dark:text-sky-400"
                            >
                              <CheckSquare size={15} />
                            </button>
                          )}
                          <input
                            type="text"
                            value={item}
                            onChange={(e) => {
                              const next = [...(block.items || [])];
                              next[i] = e.target.value;
                              updateBlock(block.id, { items: next });
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, {
                                items: (block.items || []).filter((_, j) => j !== i),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {block.type === 'blockquote' && (
                  <div className="space-y-2">
                    <textarea
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={2}
                      placeholder="Quote text..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-sm italic"
                    />
                    <input
                      type="text"
                      value={block.citation || ''}
                      onChange={(e) => updateBlock(block.id, { citation: e.target.value })}
                      placeholder="Attribution / Source (optional)"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-xs"
                    />
                  </div>
                )}

                {block.type === 'callout' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={block.variant || 'tip'}
                        onChange={(e) =>
                          updateBlock(block.id, { variant: e.target.value as BlogCalloutVariant })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-xs font-semibold capitalize"
                      >
                        <option value="tip">Tip</option>
                        <option value="note">Note</option>
                        <option value="info">Info</option>
                        <option value="warning">Warning</option>
                        <option value="important">Important</option>
                      </select>
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                        placeholder="Custom heading (optional — auto-adapts to topic)"
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-xs font-semibold"
                      />
                    </div>
                    <textarea
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={2}
                      placeholder="Callout message..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-sm"
                    />
                  </div>
                )}

                {block.type === 'code' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={block.language || 'typescript'}
                        onChange={(e) => updateBlock(block.id, { language: e.target.value })}
                        placeholder="Language (ts, css, sql, bash)"
                        className="w-40 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={block.filename || ''}
                        onChange={(e) => updateBlock(block.id, { filename: e.target.value })}
                        placeholder="Optional filename (e.g. grid.css)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] text-xs font-mono"
                      />
                    </div>
                    <textarea
                      value={block.code || ''}
                      onChange={(e) => updateBlock(block.id, { code: e.target.value })}
                      rows={5}
                      className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/10 bg-[#0d1117] text-slate-100 font-mono text-xs leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'table' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          const headers = [...(block.headers || ['Col 1']), `Col ${(block.headers?.length || 1) + 1}`];
                          const rows = (block.rows || []).map((r) => [...r, '']);
                          updateBlock(block.id, { headers, rows });
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                      >
                        + Column
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const colCount = block.headers?.length || 2;
                          updateBlock(block.id, {
                            rows: [...(block.rows || []), Array.from({ length: colCount }, () => '')],
                          });
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
                      >
                        + Row
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr>
                            {(block.headers || []).map((h, hi) => (
                              <th key={hi} className="p-1">
                                <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      value={h}
                                      onChange={(e) => {
                                        const nextH = [...(block.headers || [])];
                                        nextH[hi] = e.target.value;
                                        updateBlock(block.id, { headers: nextH });
                                      }}
                                      className="w-full min-w-[110px] px-2 py-1.5 rounded border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] font-semibold"
                                    />
                                    {(block.headers?.length || 0) > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          updateBlock(block.id, {
                                            headers: (block.headers || []).filter((_, x) => x !== hi),
                                            rows: (block.rows || []).map((r) => r.filter((_, x) => x !== hi)),
                                          });
                                        }}
                                        className="min-h-[28px] min-w-[28px] flex items-center justify-center text-slate-400 hover:text-rose-500"
                                        title="Remove Column"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(block.rows || []).map((row, ri) => (
                              <tr key={ri}>
                                {(block.headers || []).map((_, ci) => (
                                  <td key={ci} className="p-1">
                                    <input
                                      type="text"
                                      value={row[ci] || ''}
                                      onChange={(e) => {
                                        const nextRows = (block.rows || []).map((r, rIdx) =>
                                          rIdx === ri ? r.map((cell, cIdx) => (cIdx === ci ? e.target.value : cell)) : r
                                        );
                                        updateBlock(block.id, { rows: nextRows });
                                      }}
                                      className="w-full min-w-[110px] px-2 py-1.5 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                                    />
                                  </td>
                                ))}
                                <td className="p-1 w-9">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBlock(block.id, {
                                        rows: (block.rows || []).filter((_, x) => x !== ri),
                                      })
                                    }
                                    className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-rose-500"
                                    title="Delete Row"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {block.type === 'divider' && (
                  <div className="py-2">
                    <hr className="border-slate-200 dark:border-white/10" />
                  </div>
                )}

                {block.type === 'image' && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-5 space-y-2">
                      <div
                        onClick={(e) => {
                          if (!block.url) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
                          const y = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
                          updateBlock(block.id, { focalPoint: `${x}% ${y}%` });
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (e.dataTransfer.files?.length > 0) {
                            void handleDirectFileUploadForBlock(e.dataTransfer.files, block.id, 'single');
                          }
                        }}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#111113] flex items-center justify-center cursor-crosshair"
                      >
                        {block.url ? (
                          <>
                            <img
                              src={block.url}
                              alt={block.alt || ''}
                              referrerPolicy="no-referrer"
                              style={{ objectPosition: block.focalPoint || '50% 50%' }}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 shadow pointer-events-none"
                              style={{
                                left: `${parseFloat((block.focalPoint || '50% 50%').split(' ')[0]) || 50}%`,
                                top: `${parseFloat((block.focalPoint || '50% 50%').split(' ')[1]) || 50}%`,
                              }}
                            />
                          </>
                        ) : (
                          <div className="text-center p-4 text-xs text-slate-400">
                            <Upload size={18} className="mx-auto mb-1" />
                            Drop image here or browse Media Library
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setMediaDrawerTarget({ blockId: block.id, field: 'image' })}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                        >
                          {block.url ? 'Replace Image' : 'Choose / Upload'}
                        </button>
                        <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-slate-500">
                          <Crosshair size={11} /> {block.focalPoint || '50% 50%'}
                        </span>
                      </div>
                    </div>

                    <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="sm:col-span-2">
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Image URL</label>
                        <input
                          type="text"
                          value={block.url || ''}
                          onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                          placeholder="https://..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Alt Text</label>
                        <input
                          type="text"
                          value={block.alt || ''}
                          onChange={(e) => updateBlock(block.id, { alt: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Credit</label>
                        <input
                          type="text"
                          value={block.credit || ''}
                          onChange={(e) => updateBlock(block.id, { credit: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Caption</label>
                        <input
                          type="text"
                          value={block.caption || ''}
                          onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Width</label>
                        <select
                          value={block.width || 'standard'}
                          onChange={(e) => updateBlock(block.id, { width: e.target.value as any })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        >
                          <option value="standard">Standard Column</option>
                          <option value="wide">Wide Bleed</option>
                          <option value="full">Full Container</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Crop Aspect Ratio</label>
                        <select
                          value={block.aspectRatio || 'auto'}
                          onChange={(e) => updateBlock(block.id, { aspectRatio: e.target.value as any })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        >
                          <option value="auto">Original Auto</option>
                          <option value="16/9">16:9 Widescreen</option>
                          <option value="3/2">3:2 Editorial</option>
                          <option value="4/3">4:3 Classic</option>
                          <option value="1/1">1:1 Square</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {block.type === 'gallery' && (
                  <div className="space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={block.galleryLayout || 'grid'}
                          onChange={(e) => updateBlock(block.id, { galleryLayout: e.target.value as any })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113]"
                        >
                          <option value="grid">Grid Layout</option>
                          <option value="masonry">Masonry Layout</option>
                        </select>
                        <select
                          value={block.columns || 2}
                          onChange={(e) => updateBlock(block.id, { columns: Number(e.target.value) as 2 | 3 })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113]"
                        >
                          <option value={2}>2 Columns</option>
                          <option value={3}>3 Columns</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <GalleryUrlAdder
                          onAdd={(url, alt) =>
                            updateBlock(block.id, {
                              images: [...(block.images || []), { url, alt }],
                            })
                          }
                        />
                        <label className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 font-semibold">
                          Multi-Upload
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              e.target.files && void handleDirectFileUploadForBlock(e.target.files, block.id, 'gallery')
                            }
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setMediaDrawerTarget({ blockId: block.id, field: 'gallery' })}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer"
                        >
                          + From Library
                        </button>
                      </div>
                    </div>

                    {(block.images || []).length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {(block.images || []).map((img, gi) => (
                          <div
                            key={gi}
                            className="rounded-lg border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-[#111113]"
                          >
                            <div className="relative aspect-[4/3]">
                              <img
                                src={img.url}
                                alt={img.alt || ''}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(block.id, {
                                    images: (block.images || []).filter((_, x) => x !== gi),
                                  })
                                }
                                className="absolute top-1 right-1 p-1 rounded bg-black/65 text-white hover:bg-rose-600"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={img.caption || ''}
                              onChange={(e) => {
                                const next = (block.images || []).map((it, x) =>
                                  x === gi ? { ...it, caption: e.target.value } : it
                                );
                                updateBlock(block.id, { images: next });
                              }}
                              placeholder="Caption..."
                              className="w-full px-2 py-1 text-[11px] bg-transparent border-t border-slate-200 dark:border-white/10"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                      placeholder="Gallery overall caption (optional)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}

                {block.type === 'video' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={block.videoUrl || ''}
                      onChange={(e) => updateBlock(block.id, { videoUrl: e.target.value })}
                      placeholder="YouTube, Vimeo, or MP4 URL..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                      placeholder="Video caption..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}

                {block.type === 'comparison' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Before Image</span>
                        <button
                          type="button"
                          onClick={() => setMediaDrawerTarget({ blockId: block.id, field: 'before' })}
                          className="text-blue-600 dark:text-sky-400 font-semibold"
                        >
                          Browse Media
                        </button>
                      </div>
                      <input
                        type="text"
                        value={block.beforeUrl || ''}
                        onChange={(e) => updateBlock(block.id, { beforeUrl: e.target.value })}
                        placeholder="Before image URL..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                      />
                      <input
                        type="text"
                        value={block.beforeLabel || 'Before'}
                        onChange={(e) => updateBlock(block.id, { beforeLabel: e.target.value })}
                        placeholder="Before label"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">After Image</span>
                        <button
                          type="button"
                          onClick={() => setMediaDrawerTarget({ blockId: block.id, field: 'after' })}
                          className="text-blue-600 dark:text-sky-400 font-semibold"
                        >
                          Browse Media
                        </button>
                      </div>
                      <input
                        type="text"
                        value={block.afterUrl || ''}
                        onChange={(e) => updateBlock(block.id, { afterUrl: e.target.value })}
                        placeholder="After image URL..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                      />
                      <input
                        type="text"
                        value={block.afterLabel || 'After'}
                        onChange={(e) => updateBlock(block.id, { afterLabel: e.target.value })}
                        placeholder="After label"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                      />
                    </div>
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                      placeholder="Comparison caption..."
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}

                {block.type === 'cta' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                      placeholder="CTA headline..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <select
                      value={block.ctaStyle || 'primary'}
                      onChange={(e) => updateBlock(block.id, { ctaStyle: e.target.value as any })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    >
                      <option value="primary">Primary Accent Button</option>
                      <option value="outline">Outline Editorial Button</option>
                    </select>
                    <input
                      type="text"
                      value={block.buttonLabel || ''}
                      onChange={(e) => updateBlock(block.id, { buttonLabel: e.target.value })}
                      placeholder="Button label..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <input
                      type="text"
                      value={block.buttonUrl || ''}
                      onChange={(e) => updateBlock(block.id, { buttonUrl: e.target.value })}
                      placeholder="Button URL (/contact or https://...)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <textarea
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={2}
                      placeholder="Supporting CTA description..."
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}

                {(block.type === 'accordion' || block.type === 'tabs') && (
                  <div className="space-y-2.5 text-xs">
                    {(block.sections || []).map((sec, si) => (
                      <div key={si} className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) => {
                              const next = (block.sections || []).map((s, x) =>
                                x === si ? { ...s, title: e.target.value } : s
                              );
                              updateBlock(block.id, { sections: next });
                            }}
                            placeholder={block.type === 'tabs' ? 'Tab title' : 'Accordion question'}
                            className="flex-1 px-2.5 py-1 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, {
                                sections: (block.sections || []).filter((_, x) => x !== si),
                              })
                            }
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <textarea
                          value={sec.body}
                          onChange={(e) => {
                            const next = (block.sections || []).map((s, x) =>
                              x === si ? { ...s, body: e.target.value } : s
                            );
                            updateBlock(block.id, { sections: next });
                          }}
                          rows={2}
                          placeholder="Section content..."
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, {
                          sections: [
                            ...(block.sections || []),
                            { title: 'New Section', body: 'Details...' },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-sky-400"
                    >
                      <Plus size={13} /> Add {block.type === 'tabs' ? 'Tab' : 'Item'}
                    </button>
                  </div>
                )}

                {block.type === 'file_download' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                      placeholder="Resource title (e.g. Brand Checklist PDF)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <input
                      type="text"
                      value={block.fileSize || ''}
                      onChange={(e) => updateBlock(block.id, { fileSize: e.target.value })}
                      placeholder="File size (e.g. 1.4 MB)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                    <div className="sm:col-span-2 flex gap-2">
                      <input
                        type="text"
                        value={block.url || ''}
                        onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                        placeholder="File URL..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                      />
                      <button
                        type="button"
                        onClick={() => setMediaDrawerTarget({ blockId: block.id, field: 'download' })}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold"
                      >
                        Upload / Browse
                      </button>
                    </div>
                    <input
                      type="text"
                      value={block.fileDescription || ''}
                      onChange={(e) => updateBlock(block.id, { fileDescription: e.target.value })}
                      placeholder="Short file description..."
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}

                {block.type === 'footnote' && (
                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={block.footnoteId || '1'}
                      onChange={(e) => updateBlock(block.id, { footnoteId: e.target.value })}
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] font-mono text-center"
                    />
                    <input
                      type="text"
                      value={block.text || ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      placeholder="Footnote citation or explanation..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
                    />
                  </div>
                )}
              </div>
            ))}

            {/* Add Block Bar */}
            <div className="pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={() => setInsertMenuOpen((v) => !v)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus size={14} /> Insert Block ({BLOCK_CATALOG.length} types)
                </button>
                <span className="hidden sm:inline text-[11px] text-slate-400">
                  Tip: Drag grip handles to reorder or Ctrl/Cmd+V to paste images
                </span>
              </div>

              {insertMenuOpen && (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {BLOCK_CATALOG.map((item) => {
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => addBlock(item.type)}
                        className="min-h-[42px] flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] hover:border-blue-500 text-xs font-medium text-slate-700 dark:text-slate-200 text-left transition-colors cursor-pointer"
                      >
                        <Icon size={14} className="text-blue-600 dark:text-sky-400 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Shared Media Library Drawer */}
      <BlogMediaDrawer
        isOpen={Boolean(mediaDrawerTarget)}
        onClose={() => setMediaDrawerTarget(null)}
        multiple={mediaDrawerTarget?.field === 'gallery' || mediaDrawerTarget?.field === 'markdown'}
        defaultFolder={mediaDrawerTarget?.field === 'gallery' ? 'galleries' : mediaDrawerTarget?.field === 'download' ? 'downloads' : 'inline'}
        onSelect={handleMediaSelection}
      />
    </div>
  );
};

const AI_BLOG_PROMPT_TEMPLATE = `Write a comprehensive, well-structured blog article in Markdown for a design & technology portfolio.

Formatting guidelines you MUST follow:
1. Use clean H2 (##) and H3 (###) headings for clear navigation.
2. For formal editorial paragraphs, optionally place <!-- align:justify --> on the line immediately before a paragraph.
3. Include relevant external image links using standard Markdown with descriptive alt text and optional captions:
   ![Descriptive alt text](https://images.unsplash.com/photo-example "Optional image caption")
4. Use callouts for key insights:
   > [!TIP] Studio Tip
   > Actionable advice here.
5. Include bullet lists, numbered steps, or Markdown comparison tables where helpful.
6. Write in clear, scannable paragraphs with natural spacing.`;

const MarkdownEditorWithImageLinks: React.FC<{
  markdown: string;
  markdownRef: React.RefObject<HTMLTextAreaElement | null>;
  isFullscreen: boolean;
  onChange: (next: string) => void;
  onApplyInsert: (snippet: string) => void;
  onPasteUpload: (e: React.ClipboardEvent) => Promise<void>;
  onDropUpload: (files: FileList) => Promise<void>;
  onOpenMediaDrawer: () => void;
}> = ({
  markdown,
  markdownRef,
  isFullscreen,
  onChange,
  onApplyInsert,
  onPasteUpload,
  onDropUpload,
  onOpenMediaDrawer,
}) => {
  const [showImageLinkForm, setShowImageLinkForm] = useState(false);
  const [imgUrl, setImgUrl] = useState('');
  const [imgAlt, setImgAlt] = useState('');
  const [imgCaption, setImgCaption] = useState('');
  const [showAiGuide, setShowAiGuide] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleInsertImageLink = () => {
    const clean = imgUrl.trim();
    if (!clean) return;
    const alt = imgAlt.trim() || 'Article image';
    const cap = imgCaption.trim();
    const md = cap ? `\n![${alt}](${clean} "${cap.replace(/"/g, "'")}")\n` : `\n![${alt}](${clean})\n`;
    onApplyInsert(md);
    setImgUrl('');
    setImgAlt('');
    setImgCaption('');
    setShowImageLinkForm(false);
  };

  return (
    <div className="space-y-3">
      {/* Markdown Toolbar */}
      <div className="flex items-center gap-1 p-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onApplyInsert('**bold**')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Bold"
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('*italic*')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Italic"
        >
          <Italic size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('<u>underline</u>')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Underline"
        >
          <Underline size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('~~strikethrough~~')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Strikethrough"
        >
          <Strikethrough size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('`code`')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Inline Code"
        >
          <Code2 size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('[Link label](https://)')}
          className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Hyperlink"
        >
          <LinkIcon size={14} />
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('\n<!-- align:justify -->\n')}
          className="min-h-[36px] shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium hover:bg-white dark:hover:bg-white/10 cursor-pointer"
          title="Justify Next Paragraph"
        >
          <AlignJustify size={14} />
          <span className="hidden md:inline">Justify</span>
        </button>
        <span className="w-px h-5 bg-slate-200 dark:bg-white/10 mx-1 shrink-0" />
        <button
          type="button"
          onClick={() => onApplyInsert('\n## Heading\n')}
          className="min-h-[36px] shrink-0 px-2.5 py-1 rounded-lg text-xs font-mono hover:bg-white dark:hover:bg-white/10 cursor-pointer"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('\n> [!TIP]\n> Helpful detail here.\n')}
          className="min-h-[36px] shrink-0 px-2.5 py-1 rounded-lg text-xs font-mono hover:bg-white dark:hover:bg-white/10 cursor-pointer"
        >
          + Callout
        </button>
        <button
          type="button"
          onClick={() => onApplyInsert('\n| Column 1 | Column 2 |\n| --- | --- |\n| Value A | Value B |\n')}
          className="min-h-[36px] shrink-0 px-2.5 py-1 rounded-lg text-xs font-mono hover:bg-white dark:hover:bg-white/10 cursor-pointer"
        >
          + Table
        </button>
        <button
          type="button"
          onClick={() => setShowAiGuide((v) => !v)}
          className={`min-h-[36px] shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
            showAiGuide
              ? 'bg-blue-50 dark:bg-sky-500/15 text-blue-600 dark:text-sky-400'
              : 'hover:bg-white dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
          }`}
          title="AI Markdown Guide & Prompt"
        >
          <Sparkles size={13} />
          <span className="hidden sm:inline">AI Guide</span>
        </button>
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowImageLinkForm((v) => !v)}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
              showImageLinkForm
                ? 'border-blue-500 bg-blue-50 dark:bg-sky-500/10 text-blue-600 dark:text-sky-400'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-slate-700 dark:text-slate-200'
            }`}
          >
            <LinkIcon size={13} />
            <span>Image Link</span>
          </button>
          <button
            type="button"
            onClick={onOpenMediaDrawer}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <ImageIcon size={13} />
            <span>Media</span>
          </button>
        </div>
      </div>

      {showImageLinkForm && (
        <div className="p-3 rounded-xl border border-blue-200 dark:border-sky-500/30 bg-blue-50/40 dark:bg-sky-950/20 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              Insert Image by External Link (Markdown)
            </span>
            <button
              type="button"
              onClick={() => setShowImageLinkForm(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="url"
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
              placeholder="https://images.unsplash.com/photo-..."
              className="sm:col-span-5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113] font-mono"
            />
            <input
              type="text"
              value={imgAlt}
              onChange={(e) => setImgAlt(e.target.value)}
              placeholder="Alt description"
              className="sm:col-span-3 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
            />
            <input
              type="text"
              value={imgCaption}
              onChange={(e) => setImgCaption(e.target.value)}
              placeholder="Optional caption"
              className="sm:col-span-2 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111113]"
            />
            <button
              type="button"
              onClick={handleInsertImageLink}
              className="sm:col-span-2 min-h-[38px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
            >
              Insert
            </button>
          </div>
        </div>
      )}

      {showAiGuide && (
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              AI Blog Prompt &amp; Markdown Cheatsheet (Includes Image Links &amp; Justify)
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(AI_BLOG_PROMPT_TEMPLATE);
                setCopiedPrompt(true);
                setTimeout(() => setCopiedPrompt(false), 2000);
              }}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedPrompt ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedPrompt ? 'Copied Prompt!' : 'Copy AI Prompt'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Supported Markdown: <code className="px-1 rounded bg-slate-200/70 dark:bg-white/10">![Alt](https://... "Caption")</code> for images by link,{' '}
            <code className="px-1 rounded bg-slate-200/70 dark:bg-white/10">&lt;!-- align:justify --&gt;</code> before paragraphs,{' '}
            <code className="px-1 rounded bg-slate-200/70 dark:bg-white/10">&gt; [!TIP] Title</code> callouts, tables, and fenced code blocks.
          </p>
        </div>
      )}

      <textarea
        ref={markdownRef}
        value={markdown}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => void onPasteUpload(e)}
        onDrop={async (e) => {
          if (e.dataTransfer.files?.length > 0) {
            e.preventDefault();
            await onDropUpload(e.dataTransfer.files);
          }
        }}
        rows={isFullscreen ? 28 : 20}
        placeholder="Write in Markdown, insert external image URLs, or paste clipboard images directly (Ctrl/Cmd+V)..."
        className="w-full p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d0d0f] font-mono text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
      />
    </div>
  );
};

const GalleryUrlAdder: React.FC<{ onAdd: (url: string, alt?: string) => void }> = ({ onAdd }) => {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 font-semibold inline-flex items-center gap-1 cursor-pointer"
      >
        <LinkIcon size={12} />
        <span>+ Image Link</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://..."
        className="w-44 px-2.5 py-1 rounded-lg border border-blue-400 bg-white dark:bg-[#111113] text-xs font-mono"
      />
      <button
        type="button"
        onClick={() => {
          const clean = url.trim();
          if (clean) {
            onAdd(clean, '');
            setUrl('');
            setOpen(false);
          }
        }}
        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer"
      >
        Add
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="px-2 py-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
      >
        ×
      </button>
    </div>
  );
};

