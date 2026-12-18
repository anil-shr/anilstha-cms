import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileCode2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { BlogPost } from '../../types/database';
import {
  buildBlogMasterPrompt,
  exportMasterMarkdown,
  parseMasterMarkdown,
} from '../../lib/masterMarkdown';

interface BlogMasterMarkdownModalProps {
  isOpen: boolean;
  initialTab?: 'prompt' | 'import' | 'export';
  currentPost?: Partial<BlogPost>;
  availableCategories?: string[];
  onClose: () => void;
  onImport: (patch: Partial<BlogPost>, parsedKeys: string[], warnings: string[]) => void;
}

export const BlogMasterMarkdownModal: React.FC<BlogMasterMarkdownModalProps> = ({
  isOpen,
  initialTab = 'prompt',
  currentPost,
  availableCategories = ['Tips & Tricks', 'Design Process', 'UI/UX', 'Tutorials', 'Tech Guides'],
  onClose,
  onImport,
}) => {
  const [tab, setTab] = useState<'prompt' | 'import' | 'export'>(initialTab);
  const [topic, setTopic] = useState(currentPost?.title || '');
  const [category, setCategory] = useState(currentPost?.category || availableCategories[0] || 'Tips & Tricks');
  const [audience, setAudience] = useState('designers, developers, founders, and curious readers');
  const [tone, setTone] = useState('practical, clear, editorial, and human (zero fluff)');
  const [wordCount, setWordCount] = useState('1,000–1,400 words');
  const [coverImageUrl, setCoverImageUrl] = useState(currentPost?.cover_image_url || '');
  const [inlineImageUrls, setInlineImageUrls] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [rawImport, setRawImport] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setImportError(null);
      if (currentPost?.title && !topic) setTopic(currentPost.title);
      if (currentPost?.category) setCategory(currentPost.category);
      if (currentPost?.cover_image_url && !coverImageUrl) setCoverImageUrl(currentPost.cover_image_url);
    }
  }, [isOpen, initialTab]);

  const masterPrompt = useMemo(
    () =>
      buildBlogMasterPrompt({
        topic,
        category,
        audience,
        tone,
        wordCount,
        coverImageUrl,
        inlineImageUrls,
      }),
    [topic, category, audience, tone, wordCount, coverImageUrl, inlineImageUrls]
  );

  const exportedMarkdown = useMemo(
    () => (currentPost ? exportMasterMarkdown(currentPost) : ''),
    [currentPost]
  );

  const liveImportPreview = useMemo(() => {
    if (!rawImport.trim()) return null;
    return parseMasterMarkdown(rawImport);
  }, [rawImport]);

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(masterPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedMarkdown);
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleDownloadExport = () => {
    const slug = currentPost?.slug || 'blog-article';
    const blob = new Blob([exportedMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawImport(String(reader.result || ''));
      setImportError(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyImport = () => {
    if (!rawImport.trim()) {
      setImportError('Paste a Master Markdown document or upload a .md file first.');
      return;
    }
    const parsed = parseMasterMarkdown(rawImport);
    if (!parsed.postPatch.title && !parsed.postPatch.content) {
      setImportError('Could not detect article content. Make sure the markdown has text or YAML frontmatter.');
      return;
    }
    onImport(parsed.postPatch, parsed.parsedFrontmatterKeys, parsed.warnings);
    setRawImport('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Master Markdown & AI Prompt Studio"
      className="fixed inset-0 z-[90] bg-zinc-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">Master Markdown &amp; AI Prompt</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Generate complete AI blog prompts, import full frontmatter + images in 1 click, or export articles.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#131316] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'prompt' as const, label: 'AI Master Prompt', Icon: Sparkles },
            { id: 'import' as const, label: 'Import Master MD', Icon: Upload },
            ...(currentPost ? [{ id: 'export' as const, label: 'Export Current MD', Icon: Download }] : []),
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#1e1e22] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-blue-400/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {tab === 'prompt' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Article Topic / Working Title
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. How to Fix Color Contrast in Dark Mode UI Systems"
                    className="w-full min-h-[42px] px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  >
                    {Array.from(new Set([...availableCategories, category])).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Target Length
                  </label>
                  <input
                    type="text"
                    value={wordCount}
                    onChange={(e) => setWordCount(e.target.value)}
                    placeholder="1,000–1,400 words"
                    className="w-full min-h-[42px] px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Cover Image Direct URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://example.com/hero.jpg"
                    className="w-full min-h-[42px] px-3.5 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Audience / Tone
                  </label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Inline Image URLs to Embed (one per line, optional)
                  </label>
                  <textarea
                    rows={2}
                    value={inlineImageUrls}
                    onChange={(e) => setInlineImageUrls(e.target.value)}
                    placeholder={"https://example.com/diagram-1.jpg\nhttps://example.com/example-2.webp"}
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Writing Voice / Style
                  </label>
                  <input
                    type="text"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Copy-Paste AI Master Prompt
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPrompt ? 'Copied Prompt!' : 'Copy Master Prompt'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-[11px] leading-relaxed font-mono overflow-x-auto max-h-72 border border-slate-800 whitespace-pre-wrap break-words">
                  {masterPrompt}
                </pre>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Paste this prompt into any AI, copy its returned markdown block, then switch to <strong>Import Master MD</strong> above to auto-fill title, tags, SEO, display toggles, cover image, embedded images, callouts, and tables in one click.
                </p>
              </div>
            </div>
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Paste an AI-generated Master Markdown document (with YAML frontmatter <code className="font-mono text-[11px]">---</code>) or upload a <code className="font-mono text-[11px]">.md</code> file.
                </p>
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".md,.markdown,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111113] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-blue-400/50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Load .md File</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={12}
                value={rawImport}
                onChange={(e) => {
                  setRawImport(e.target.value);
                  setImportError(null);
                }}
                placeholder={`---\ntitle: "Your Article Title"\ncategory: "Tips & Tricks"\ntags: ["Design", "Workflow"]\ncover_image_url: "https://example.com/cover.jpg"\n---\n\nOpening hook paragraph...\n\n## First Section\nWrite content here and embed images via ![Alt](https://example.com/img.jpg "Caption").`}
                className="w-full p-4 text-xs font-mono leading-relaxed rounded-xl bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-white/10"
              />

              {importError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {liveImportPreview && (
                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs space-y-1.5">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    Detected from Master Markdown:
                  </p>
                  <p className="text-emerald-900 dark:text-emerald-100">
                    <strong>Title:</strong> {liveImportPreview.postPatch.title || 'Not found'} ·{' '}
                    <strong>Category:</strong> {liveImportPreview.postPatch.category} ·{' '}
                    <strong>Tags:</strong> {(liveImportPreview.postPatch.tags || []).length} ·{' '}
                    <strong>Read Time:</strong> {liveImportPreview.postPatch.reading_time} min
                  </p>
                  <p className="text-emerald-800/80 dark:text-emerald-200/80">
                    <strong>Cover Image:</strong> {liveImportPreview.postPatch.cover_image_url ? 'Linked' : 'None'} ·{' '}
                    <strong>Blocks:</strong> {(liveImportPreview.postPatch.content_blocks || []).length} ·{' '}
                    <strong>Fields Parsed:</strong> {liveImportPreview.parsedFrontmatterKeys.length}
                  </p>
                  {liveImportPreview.warnings.length > 0 && (
                    <p className="text-amber-700 dark:text-amber-300 pt-1">
                      Note: {liveImportPreview.warnings.join(' ')}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Import &amp; Populate Article</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && currentPost && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Full backup of this article including frontmatter, tags, SEO fields, image links, and display options.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedExport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedExport ? 'Copied' : 'Copy MD'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>
                </div>
              </div>
              <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-[11px] leading-relaxed font-mono overflow-x-auto max-h-80 border border-slate-800 whitespace-pre-wrap break-words">
                {exportedMarkdown}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
