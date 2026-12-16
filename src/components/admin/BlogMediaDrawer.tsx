import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  Search,
  Image as ImageIcon,
  FolderOpen,
  Trash2,
  Check,
  Crosshair,
  Copy,
  FileText,
  Sparkles,
  Link2,
} from 'lucide-react';
import type { BlogMediaItem } from '../../types/database';
import { useData } from '../../context/DataContext';
import { optimizeImageFile } from '../../lib/imageOptimizer';

const FOLDERS = ['all', 'general', 'covers', 'inline', 'galleries', 'downloads'];

interface BlogMediaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  multiple?: boolean;
  defaultFolder?: string;
  onSelect: (items: BlogMediaItem[]) => void;
}

export const BlogMediaDrawer: React.FC<BlogMediaDrawerProps> = ({
  isOpen,
  onClose,
  multiple = false,
  defaultFolder = 'general',
  onSelect,
}) => {
  const {
    blogMedia,
    blogPosts,
    media,
    uploadBlogMediaFile,
    saveBlogMediaItem,
    deleteBlogMediaItem,
  } = useData();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('all');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'image' | 'svg' | 'pdf'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectedItem, setInspectedItem] = useState<BlogMediaItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [aspectPreview, setAspectPreview] = useState<'auto' | '16/9' | '4/3' | '1/1' | '3/2'>('16/9');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'assets' | 'inspector'>('assets');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [externalUrl, setExternalUrl] = useState('');
  const [externalAlt, setExternalAlt] = useState('');
  const [externalCaption, setExternalCaption] = useState('');
  const [externalUrlError, setExternalUrlError] = useState<string | null>(null);

  // Merge dedicated blogMedia with general portfolio media as read-compatible items
  const combinedItems = useMemo<BlogMediaItem[]>(() => {
    const seenUrls = new Set(blogMedia.map((m) => m.url));
    const mappedLegacy: BlogMediaItem[] = media
      .filter((m) => !seenUrls.has(m.url))
      .map((m) => ({
        id: m.id,
        filename: m.filename,
        original_name: m.original_name,
        url: m.url,
        file_size: m.file_size,
        mime_type: m.mime_type,
        focal_point: '50% 50%',
        alt_text: m.alt_text || m.original_name,
        folder: 'general',
        created_at: m.created_at,
      }));
    return [...blogMedia, ...mappedLegacy];
  }, [blogMedia, media]);

  // Compute usage across posts dynamically
  const usageMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of combinedItems) {
      const usedIn = blogPosts
        .filter((p) => {
          if (p.cover_image_url === item.url) return true;
          if (p.og_image_url === item.url) return true;
          if ((p.content || '').includes(item.url)) return true;
          return JSON.stringify(p.content_blocks || []).includes(item.url);
        })
        .map((p) => p.title);
      map.set(item.id, usedIn);
    }
    return map;
  }, [combinedItems, blogPosts]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedItems.filter((item) => {
      if (folder !== 'all' && (item.folder || 'general') !== folder) return false;
      if (mimeFilter === 'image' && !item.mime_type.startsWith('image/')) return false;
      if (mimeFilter === 'svg' && item.mime_type !== 'image/svg+xml') return false;
      if (mimeFilter === 'pdf' && item.mime_type !== 'application/pdf') return false;
      if (q) {
        const hay = `${item.original_name} ${item.alt_text || ''} ${item.caption || ''} ${item.credit || ''} ${item.folder}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [combinedItems, folder, mimeFilter, search]);

  if (!isOpen) return null;

  const handleFilesUpload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploading(true);
    setUploadError(null);
    const uploaded: BlogMediaItem[] = [];
    for (const rawFile of list) {
      let fileToUpload = rawFile;
      const ext = rawFile.name.split('.').pop()?.toLowerCase() || '';
      const mime = (rawFile.type || '').toLowerCase().trim();
      const isHeic = ext === 'heic' || ext === 'heif' || mime === 'image/heic' || mime === 'image/heif';
      const isOptimizable =
        isHeic ||
        (rawFile.size > 2.2 * 1024 * 1024 &&
          mime !== 'image/svg+xml' &&
          mime !== 'image/gif' &&
          mime !== 'application/pdf' &&
          ext !== 'svg' &&
          ext !== 'gif' &&
          ext !== 'pdf');
      if (isOptimizable) {
        try {
          const optimized = await optimizeImageFile(rawFile, { maxDimension: 2048, quality: 0.84 });
          fileToUpload = optimized.file;
        } catch {
          if (isHeic) {
            setUploadError(`HEIC/HEIF photo "${rawFile.name}" could not be decoded in this browser. Please export as JPG/PNG/WebP.`);
            continue;
          }
        }
      }
      const res = await uploadBlogMediaFile(fileToUpload, {
        folder: folder === 'all' ? defaultFolder : folder,
      });
      if (res.success && res.item) {
        uploaded.push(res.item);
      } else if (res.error) {
        setUploadError(res.error);
      }
    }
    setIsUploading(false);
    if (uploaded.length > 0) {
      setInspectedItem(uploaded[0]);
      if (multiple) {
        setSelectedIds((prev) => Array.from(new Set([...prev, ...uploaded.map((u) => u.id)])));
      } else {
        setSelectedIds([uploaded[0].id]);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      void handleFilesUpload(files);
    }
  };

  const toggleSelect = (item: BlogMediaItem) => {
    setInspectedItem(item);
    if (multiple) {
      setSelectedIds((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
      );
    } else {
      setSelectedIds([item.id]);
    }
  };

  const handleConfirmSelection = () => {
    const chosen = combinedItems.filter((item) => selectedIds.includes(item.id));
    if (chosen.length === 0 && inspectedItem) {
      onSelect([inspectedItem]);
    } else if (chosen.length > 0) {
      onSelect(chosen);
    }
    onClose();
  };

  const handleFocalPointClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!inspectedItem) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setInspectedItem({ ...inspectedItem, focal_point: `${x}% ${y}%` });
  };

  const focalParts = (inspectedItem?.focal_point || '50% 50%').split(' ');
  const focalX = parseFloat(focalParts[0]) || 50;
  const focalY = parseFloat(focalParts[1]) || 50;

  return (
    <div
      className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
      onPaste={handlePaste}
      role="dialog"
      aria-modal="true"
      aria-label="Blog Media Library"
    >
      <div className="w-full max-w-6xl h-[92dvh] sm:h-[88vh] rounded-2xl bg-white dark:bg-[#111113] border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-200 dark:border-white/10 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
              <ImageIcon size={18} className="text-blue-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">Media Library</span>
              <span className="hidden sm:inline text-xs font-normal text-slate-500 dark:text-slate-400">
                (JPG, PNG, WebP, AVIF, GIF, SVG, PDF)
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 cursor-pointer"
            aria-label="Close Media Library"
          >
            <X size={18} />
          </button>
        </div>

        {/* Upload Dropzone & Filter Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] space-y-2.5 shrink-0">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesUpload(e.dataTransfer.files);
            }}
            className={`rounded-xl border border-dashed px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70 dark:bg-sky-500/10'
                : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#16161a]'
            }`}
          >
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 min-w-0">
              <Upload size={15} className="text-blue-600 dark:text-sky-400 shrink-0" />
              <span className="hidden sm:inline">
                Drag &amp; drop multiple files, <strong>Ctrl/Cmd+V</strong> to paste clipboard images, or browse. SVGs are sanitized automatically.
              </span>
              <span className="sm:hidden">Upload images, SVGs, or PDFs</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,.avif,.heic,.heif"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void handleFilesUpload(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setShowLinkInput((v) => !v);
                  setExternalUrlError(null);
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1e1e24] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Link2 size={14} className="text-blue-600 dark:text-sky-400" />
                <span>Add Image Link</span>
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {isUploading ? 'Uploading...' : 'Upload Files'}
              </button>
            </div>
          </div>

          {showLinkInput && (
            <div className="p-3 rounded-xl border border-blue-200 dark:border-sky-500/30 bg-white dark:bg-[#16161a] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Link2 size={14} className="text-blue-600 dark:text-sky-400" />
                  <span>Insert External Image by URL (no upload needed)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowLinkInput(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Close external image link form"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => {
                    setExternalUrl(e.target.value);
                    setExternalUrlError(null);
                  }}
                  placeholder="https://images.unsplash.com/..."
                  className="sm:col-span-6 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-slate-900 dark:text-white font-mono"
                />
                <input
                  type="text"
                  value={externalAlt}
                  onChange={(e) => setExternalAlt(e.target.value)}
                  placeholder="Alt text (accessibility)"
                  className="sm:col-span-3 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={externalCaption}
                  onChange={(e) => setExternalCaption(e.target.value)}
                  placeholder="Optional caption"
                  className="sm:col-span-3 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-slate-900 dark:text-white"
                />
              </div>
              {externalUrlError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{externalUrlError}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {externalUrl.trim() && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <img
                      src={externalUrl.trim()}
                      alt={externalAlt || 'Preview'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40"
                    />
                    <span>Live URL preview</span>
                  </div>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={async () => {
                      const clean = externalUrl.trim();
                      if (!clean || !(clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('/'))) {
                        setExternalUrlError('Please enter a valid https://, http://, or / image URL.');
                        return;
                      }
                      const synthItem: BlogMediaItem = {
                        id: 'ext-' + Date.now(),
                        filename: clean.split('/').pop()?.split('?')[0] || 'linked-image',
                        original_name: externalAlt.trim() || 'Linked Image',
                        url: clean,
                        file_size: 0,
                        mime_type: 'image/jpeg',
                        focal_point: '50% 50%',
                        alt_text: externalAlt.trim() || undefined,
                        caption: externalCaption.trim() || undefined,
                        folder: folder === 'all' ? defaultFolder : folder,
                        created_at: new Date().toISOString(),
                      };
                      await saveBlogMediaItem(synthItem).catch(() => {});
                      onSelect([synthItem]);
                      setExternalUrl('');
                      setExternalAlt('');
                      setExternalCaption('');
                      setShowLinkInput(false);
                      onClose();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    Save to Library &amp; Insert
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const clean = externalUrl.trim();
                      if (!clean || !(clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('/'))) {
                        setExternalUrlError('Please enter a valid https://, http://, or / image URL.');
                        return;
                      }
                      const synthItem: BlogMediaItem = {
                        id: 'ext-' + Date.now(),
                        filename: clean.split('/').pop()?.split('?')[0] || 'linked-image',
                        original_name: externalAlt.trim() || 'Linked Image',
                        url: clean,
                        file_size: 0,
                        mime_type: 'image/jpeg',
                        focal_point: '50% 50%',
                        alt_text: externalAlt.trim() || undefined,
                        caption: externalCaption.trim() || undefined,
                        folder: folder === 'all' ? defaultFolder : folder,
                        created_at: new Date().toISOString(),
                      };
                      onSelect([synthItem]);
                      setExternalUrl('');
                      setExternalAlt('');
                      setExternalCaption('');
                      setShowLinkInput(false);
                      onClose();
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Insert Image Link
                  </button>
                </div>
              </div>
            </div>
          )}

          {uploadError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{uploadError}</p>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {FOLDERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFolder(f)}
                  className={`shrink-0 min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    folder === f
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                      : 'bg-white dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                  }`}
                >
                  <FolderOpen size={12} />
                  {f}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:flex-none">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search alt, caption, file..."
                  className="w-full md:w-52 min-h-[38px] pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <select
                value={mimeFilter}
                onChange={(e) => setMimeFilter(e.target.value as any)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="all">All Types</option>
                <option value="image">Images</option>
                <option value="svg">SVG</option>
                <option value="pdf">PDF</option>
              </select>
            </div>
          </div>

          {/* Mobile Pane Switcher */}
          <div className="grid grid-cols-2 gap-1.5 lg:hidden pt-0.5">
            <button
              type="button"
              onClick={() => setMobilePane('assets')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                mobilePane === 'assets'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'bg-white dark:bg-[#16161a] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              Assets ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('inspector')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                mobilePane === 'inspector'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'bg-white dark:bg-[#16161a] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              {inspectedItem ? 'Edit & Focal Point' : 'Inspector'}
            </button>
          </div>
        </div>

        {/* Body Split: Grid + Inspector */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Asset Grid */}
          <div
            className={`${
              mobilePane === 'assets' ? 'grid' : 'hidden lg:grid'
            } lg:col-span-8 overflow-y-auto p-3 sm:p-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start`}
          >
            {filteredItems.length === 0 ? (
              <div className="col-span-full py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                No media assets match this filter. Upload or paste an image above.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                const isInspected = inspectedItem?.id === item.id;
                const usedCount = (usageMap.get(item.id) || []).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSelect(item)}
                    className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 ring-2 ring-blue-500/30'
                        : isInspected
                        ? 'border-slate-400 dark:border-white/40'
                        : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-slate-100 dark:bg-white/[0.04] flex items-center justify-center overflow-hidden">
                      {item.mime_type === 'application/pdf' ? (
                        <FileText size={28} className="text-slate-400" />
                      ) : (
                        <img
                          src={item.url}
                          alt={item.alt_text || item.original_name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: item.focal_point || '50% 50%' }}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                        <Check size={13} />
                      </span>
                    )}
                    <div className="p-2 bg-white dark:bg-[#16161a] space-y-0.5">
                      <p className="text-[11px] font-medium text-slate-900 dark:text-white truncate">
                        {item.original_name}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>{item.folder || 'general'}</span>
                        {usedCount > 0 && <span>{usedCount} post{usedCount > 1 ? 's' : ''}</span>}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Inspector Panel */}
          <div
            className={`${
              mobilePane === 'inspector' ? 'block' : 'hidden lg:block'
            } lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/10 overflow-y-auto p-4 bg-slate-50/70 dark:bg-white/[0.02] space-y-4`}
          >
            {!inspectedItem ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 py-10">
                <Crosshair size={24} className="mb-2 opacity-60" />
                <p>Select an asset to set its focal point, crop preview, alt text, caption, credit, and view usage.</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Focal Point &amp; Crop Preview
                    </span>
                    <select
                      value={aspectPreview}
                      onChange={(e) => setAspectPreview(e.target.value as any)}
                      className="min-h-[34px] text-[11px] px-2 py-1 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a]"
                    >
                      <option value="16/9">16:9 Crop</option>
                      <option value="4/3">4:3 Crop</option>
                      <option value="3/2">3:2 Crop</option>
                      <option value="1/1">1:1 Square</option>
                      <option value="auto">Original</option>
                    </select>
                  </div>

                  {inspectedItem.mime_type.startsWith('image/') && (
                    <div
                      onClick={handleFocalPointClick}
                      title="Click anywhere on image to set focal point"
                      className={`relative w-full overflow-hidden rounded-lg border border-slate-200 dark:border-white/10 cursor-crosshair bg-slate-200 dark:bg-black/40 ${
                        aspectPreview === '16/9'
                          ? 'aspect-video'
                          : aspectPreview === '4/3'
                          ? 'aspect-[4/3]'
                          : aspectPreview === '3/2'
                          ? 'aspect-[3/2]'
                          : aspectPreview === '1/1'
                          ? 'aspect-square'
                          : 'aspect-[4/3]'
                      }`}
                    >
                      <img
                        src={inspectedItem.url}
                        alt={inspectedItem.alt_text || ''}
                        referrerPolicy="no-referrer"
                        style={{ objectPosition: inspectedItem.focal_point || '50% 50%' }}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600/80 shadow pointer-events-none"
                        style={{ left: `${focalX}%`, top: `${focalY}%` }}
                      />
                    </div>
                  )}
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Focal: {inspectedItem.focal_point || '50% 50%'}
                    {inspectedItem.width && inspectedItem.height
                      ? ` · ${inspectedItem.width}×${inspectedItem.height}px`
                      : ''}
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Folder
                    </label>
                    <select
                      value={inspectedItem.folder || 'general'}
                      onChange={(e) => setInspectedItem({ ...inspectedItem, folder: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a]"
                    >
                      {FOLDERS.filter((f) => f !== 'all').map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Alt Text (Accessibility &amp; SEO)
                    </label>
                    <input
                      type="text"
                      value={inspectedItem.alt_text || ''}
                      onChange={(e) => setInspectedItem({ ...inspectedItem, alt_text: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Caption
                    </label>
                    <input
                      type="text"
                      value={inspectedItem.caption || ''}
                      onChange={(e) => setInspectedItem({ ...inspectedItem, caption: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Photo / Design Credit
                    </label>
                    <input
                      type="text"
                      value={inspectedItem.credit || ''}
                      onChange={(e) => setInspectedItem({ ...inspectedItem, credit: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a]"
                    />
                  </div>
                </div>

                {/* Usage Tracking */}
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16161a] text-[11px] space-y-1">
                  <p className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles size={12} className="text-blue-600 dark:text-sky-400" />
                    Used in Articles ({(usageMap.get(inspectedItem.id) || []).length})
                  </p>
                  {(usageMap.get(inspectedItem.id) || []).length === 0 ? (
                    <p className="text-slate-400">Not referenced in any saved article yet.</p>
                  ) : (
                    <ul className="list-disc pl-4 text-slate-600 dark:text-slate-300 space-y-0.5">
                      {(usageMap.get(inspectedItem.id) || []).map((title, idx) => (
                        <li key={idx} className="truncate">
                          {title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void saveBlogMediaItem(inspectedItem)}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16161a] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  >
                    Save Metadata
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(inspectedItem.url);
                      setCopiedId(inspectedItem.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16161a] text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="Copy Asset URL"
                  >
                    {copiedId === inspectedItem.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteBlogMediaItem(inspectedItem.id);
                      setInspectedItem(null);
                      setSelectedIds((prev) => prev.filter((id) => id !== inspectedItem.id));
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-500/20 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    title="Delete Asset"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#111113] shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              {selectedIds.length} asset{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            {inspectedItem && mobilePane === 'assets' && (
              <button
                type="button"
                onClick={() => setMobilePane('inspector')}
                className="lg:hidden text-blue-600 dark:text-sky-400 font-semibold underline cursor-pointer"
              >
                Edit details
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 && !inspectedItem}
              onClick={handleConfirmSelection}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              {multiple ? 'Insert Selected' : 'Insert Asset'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
