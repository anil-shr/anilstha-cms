import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Copy,
  Check,
  Lightbulb,
  Info,
  AlertTriangle,
  Sparkles,
  FileText,
  Download,
  ChevronDown,
  ArrowUpRight,
  Columns2,
} from 'lucide-react';
import type { BlogCalloutVariant, BlogGalleryImage } from '../../types/database';
import { sanitizeSafeArticleUrl, tokenizeCodeLine } from '../../lib/blogContent';

export interface LightboxImageItem {
  url: string;
  alt?: string;
  caption?: string;
  credit?: string;
}

export const BlogLightbox: React.FC<{
  images: LightboxImageItem[];
  initialIndex: number;
  onClose: () => void;
}> = ({ images, initialIndex, onClose }) => {
  const [index, setIndex] = useState(Math.max(0, Math.min(initialIndex, images.length - 1)));
  const [zoom, setZoom] = useState<1 | 1.5 | 2.25>(1);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && images.length > 1) {
        setZoom(1);
        setIndex((i) => (i + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setZoom(1);
        setIndex((i) => (i - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [images.length, onClose]);

  const active = images[index];
  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/92 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Image Lightbox"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="flex items-center justify-between text-white/90"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs font-mono tracking-wider uppercase text-slate-300">
          {images.length > 1 ? `Image ${index + 1} of ${images.length}` : 'Lightbox Preview'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2.25 : 1))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            title="Toggle Zoom"
          >
            {zoom > 1 ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
            <span>{zoom}x</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Close Lightbox"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Image */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-auto my-4"
        onClick={(e) => e.stopPropagation()}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setIndex((i) => (i - 1 + images.length) % images.length);
            }}
            className="absolute left-2 sm:left-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 transition-colors"
            aria-label="Previous Image"
          >
            <ChevronLeft size={20} />
          </button>
        )}

        <img
          src={active.url}
          alt={active.alt || active.caption || 'Article visual'}
          referrerPolicy="no-referrer"
          onClick={() => setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2.25 : 1))}
          style={{ transform: `scale(${zoom})` }}
          className="max-h-[76vh] max-w-[90vw] object-contain rounded-lg transition-transform duration-200 cursor-zoom-in select-none"
        />

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setIndex((i) => (i + 1) % images.length);
            }}
            className="absolute right-2 sm:right-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 transition-colors"
            aria-label="Next Image"
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>

      {/* Caption & Credit Footer */}
      {(active.caption || active.credit || active.alt) && (
        <div
          className="max-w-2xl mx-auto text-center text-sm text-slate-200 space-y-1"
          onClick={(e) => e.stopPropagation()}
        >
          {active.caption && <p className="font-medium">{active.caption}</p>}
          {active.credit && <p className="text-xs text-slate-400">Credit: {active.credit}</p>}
        </div>
      )}
    </div>
  );
};

export const BeforeAfterComparison: React.FC<{
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
}> = ({ beforeUrl, afterUrl, beforeLabel = 'Before', afterLabel = 'After', caption }) => {
  const [position, setPosition] = useState(50);

  const safeBefore = sanitizeSafeArticleUrl(beforeUrl);
  const safeAfter = sanitizeSafeArticleUrl(afterUrl);
  if (!safeBefore || !safeAfter) return null;

  return (
    <figure className="my-8 space-y-2.5">
      <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#18181b] select-none group">
        <img
          src={safeAfter}
          alt={afterLabel}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={safeBefore}
            alt={beforeLabel}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        </div>

        {/* Labels */}
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/75 text-white text-[11px] font-mono uppercase tracking-wider pointer-events-none">
          {beforeLabel}
        </span>
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded bg-slate-950/75 text-white text-[11px] font-mono uppercase tracking-wider pointer-events-none">
          {afterLabel}
        </span>

        {/* Divider Line & Handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)] pointer-events-none"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-slate-900 shadow-lg flex items-center justify-center border border-slate-200">
            <Columns2 size={16} />
          </div>
        </div>

        <input
          type="range"
          min={2}
          max={98}
          value={position}
          aria-label="Before and after image comparison slider"
          onChange={(e) => setPosition(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
        />
      </div>
      {caption && (
        <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const BlogGalleryBlock: React.FC<{
  images: BlogGalleryImage[];
  layout?: 'grid' | 'masonry';
  columns?: 2 | 3;
  caption?: string;
  onOpenLightbox: (items: LightboxImageItem[], index: number) => void;
}> = ({ images, layout = 'grid', columns = 2, caption, onOpenLightbox }) => {
  const validImages = (images || []).filter((img) => sanitizeSafeArticleUrl(img.url));
  if (validImages.length === 0) return null;

  const lightboxItems: LightboxImageItem[] = validImages.map((img) => ({
    url: img.url,
    alt: img.alt,
    caption: img.caption,
    credit: img.credit,
  }));

  return (
    <figure className="my-8 space-y-3">
      {layout === 'masonry' ? (
        <div className={`${columns === 3 ? 'columns-1 sm:columns-2 lg:columns-3' : 'columns-1 sm:columns-2'} gap-4 space-y-4`}>
          {validImages.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => onOpenLightbox(lightboxItems, idx)}
              className="group relative block w-full break-inside-avoid rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.03] text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <img
                src={img.url}
                alt={img.alt || img.caption || `Gallery image ${idx + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                style={{ objectPosition: img.focalPoint || '50% 50%' }}
                className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              {(img.caption || img.credit) && (
                <div className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#141417]">
                  {img.caption && <span className="block font-medium">{img.caption}</span>}
                  {img.credit && <span className="text-[11px] text-slate-400">{img.credit}</span>}
                </div>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            columns === 3 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {validImages.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => onOpenLightbox(lightboxItems, idx)}
              className="group flex flex-col rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.03] text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                <img
                  src={img.url}
                  alt={img.alt || img.caption || `Gallery image ${idx + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: img.focalPoint || '50% 50%' }}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              {(img.caption || img.credit) && (
                <div className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#141417] w-full">
                  {img.caption && <span className="block font-medium">{img.caption}</span>}
                  {img.credit && <span className="text-[11px] text-slate-400">{img.credit}</span>}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
      {caption && (
        <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

function resolveEmbedVideoUrl(rawUrl: string): { kind: 'iframe' | 'video'; src: string } | null {
  const safe = sanitizeSafeArticleUrl(rawUrl);
  if (!safe) return null;

  // YouTube
  const ytMatch = safe.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,15})/);
  if (ytMatch) {
    return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}` };
  }

  // Vimeo
  const vimeoMatch = safe.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  // Direct MP4 / WebM / OGG
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(safe)) {
    return { kind: 'video', src: safe };
  }

  return null;
}

export const BlogVideoEmbed: React.FC<{ url: string; caption?: string }> = ({ url, caption }) => {
  const resolved = resolveEmbedVideoUrl(url);
  if (!resolved) {
    const safeLink = sanitizeSafeArticleUrl(url);
    if (!safeLink) return null;
    return (
      <div className="my-6 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] flex items-center justify-between gap-4">
        <span className="text-sm text-slate-700 dark:text-slate-300 truncate">{caption || safeLink}</span>
        <a
          href={safeLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-sky-400 shrink-0"
        >
          Watch Video <ArrowUpRight size={15} />
        </a>
      </div>
    );
  }

  return (
    <figure className="my-8 space-y-2.5">
      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-950">
        {resolved.kind === 'iframe' ? (
          <iframe
            src={resolved.src}
            title={caption || 'Embedded video'}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <video src={resolved.src} controls preload="metadata" className="w-full h-full object-contain" />
        )}
      </div>
      {caption && (
        <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const BlogCalloutBox: React.FC<{
  variant: BlogCalloutVariant;
  title?: string;
  fallbackLabel?: string;
  children: React.ReactNode;
}> = ({ variant, title, fallbackLabel, children }) => {
  const config: Record<
    BlogCalloutVariant,
    { label: string; wrapperClass: string; iconClass: string; Icon: React.FC<{ size?: number }> }
  > = {
    tip: {
      label: 'Pro Tip',
      wrapperClass:
        'bg-emerald-50/95 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-500/45',
      iconClass: 'text-emerald-800 dark:text-emerald-300',
      Icon: Lightbulb,
    },
    note: {
      label: 'Studio Note',
      wrapperClass:
        'bg-slate-100/85 dark:bg-white/[0.045] border-slate-300 dark:border-white/20',
      iconClass: 'text-slate-800 dark:text-slate-200',
      Icon: FileText,
    },
    info: {
      label: 'Key Insight',
      wrapperClass:
        'bg-blue-50/95 dark:bg-sky-950/35 border-blue-300 dark:border-sky-500/45',
      iconClass: 'text-blue-800 dark:text-sky-300',
      Icon: Info,
    },
    warning: {
      label: 'Watch Out',
      wrapperClass:
        'bg-amber-50/95 dark:bg-amber-950/35 border-amber-300 dark:border-amber-500/45',
      iconClass: 'text-amber-800 dark:text-amber-300',
      Icon: AlertTriangle,
    },
    important: {
      label: 'Important',
      wrapperClass:
        'bg-indigo-50/95 dark:bg-indigo-950/35 border-indigo-300 dark:border-indigo-500/45',
      iconClass: 'text-indigo-800 dark:text-indigo-300',
      Icon: Sparkles,
    },
  };

  const active = config[variant] || config.info;
  const Icon = active.Icon;

  return (
    <aside
      data-callout={variant}
      className={`my-7 rounded-xl border p-5 ${active.wrapperClass}`}
    >
      <div className="flex items-start gap-3">
        <span className={`callout-icon mt-0.5 shrink-0 ${active.iconClass}`}>
          <Icon size={18} />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className={`callout-label text-xs font-mono uppercase tracking-[0.14em] font-bold ${active.iconClass}`}>
            {title || fallbackLabel || active.label}
          </p>
          <div className="callout-body text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">
            {children}
          </div>
        </div>
      </div>
    </aside>
  );
};

export const BlogCodeBlock: React.FC<{
  code: string;
  language?: string;
  filename?: string;
}> = ({ code, language = 'text', filename }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const lines = (code || '').split('\n');

  return (
    <div className="blog-code-block my-7 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0d1117] text-slate-100">
      <div className="flex items-center justify-between px-4 py-2.5 bg-white/[0.04] border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
            {language || 'code'}
          </span>
          {filename && (
            <span className="text-xs font-mono text-slate-400 border-l border-white/15 pl-2.5">
              {filename}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] font-mono leading-relaxed">
        <code>
          {lines.map((line, lineIdx) => (
            <div key={lineIdx} className="min-h-[1.35em]">
              {tokenizeCodeLine(line).map((tok, tokIdx) => {
                const cls =
                  tok.kind === 'keyword'
                    ? 'text-sky-400 font-medium'
                    : tok.kind === 'string'
                    ? 'text-emerald-300'
                    : tok.kind === 'comment'
                    ? 'text-slate-500 italic'
                    : tok.kind === 'number'
                    ? 'text-amber-300'
                    : tok.kind === 'tag'
                    ? 'text-indigo-300'
                    : 'text-slate-100';
                return (
                  <span key={tokIdx} className={cls}>
                    {tok.text}
                  </span>
                );
              })}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
};

export const BlogAccordionBlock: React.FC<{
  sections: { title: string; body: string }[];
  renderInline?: (text: string, keyPrefix: string) => React.ReactNode;
}> = ({ sections, renderInline }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  if (!Array.isArray(sections) || sections.length === 0) return null;

  return (
    <div className="my-7 divide-y divide-slate-200 dark:divide-white/10 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02]">
      {sections.map((sec, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={idx}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
            >
              <span>{sec.title}</span>
              <ChevronDown
                size={16}
                className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {renderInline ? renderInline(sec.body, `acc-${idx}`) : sec.body}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const BlogTabsBlock: React.FC<{
  sections: { title: string; body: string }[];
  renderInline?: (text: string, keyPrefix: string) => React.ReactNode;
}> = ({ sections, renderInline }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  if (!Array.isArray(sections) || sections.length === 0) return null;
  const active = sections[Math.min(activeIdx, sections.length - 1)];

  return (
    <div className="my-7 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02] overflow-hidden">
      <div className="flex flex-wrap border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
        {sections.map((sec, idx) => {
          const selected = idx === activeIdx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 ${
                selected
                  ? 'border-blue-600 dark:border-sky-400 text-blue-600 dark:text-sky-400 bg-white dark:bg-[#111113]'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {sec.title}
            </button>
          );
        })}
      </div>
      <div className="p-5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
        {renderInline ? renderInline(active.body, `tab-${activeIdx}`) : active.body}
      </div>
    </div>
  );
};

export const BlogCtaBlock: React.FC<{
  title?: string;
  text?: string;
  buttonLabel: string;
  buttonUrl: string;
  ctaStyle?: 'primary' | 'outline';
}> = ({ title, text, buttonLabel, buttonUrl, ctaStyle = 'primary' }) => {
  const safeUrl = sanitizeSafeArticleUrl(buttonUrl) || '/contact';
  const isExternal = safeUrl.startsWith('http');

  return (
    <div className="my-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
      <div className="space-y-1.5">
        {title && (
          <h4 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h4>
        )}
        {text && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            {text}
          </p>
        )}
      </div>
      <a
        href={safeUrl}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold shrink-0 transition-all ${
          ctaStyle === 'outline'
            ? 'border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10'
            : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
        }`}
      >
        <span>{buttonLabel || 'Learn More'}</span>
        <ArrowUpRight size={16} />
      </a>
    </div>
  );
};

export const BlogDownloadBlock: React.FC<{
  title: string;
  url: string;
  fileSize?: string;
  description?: string;
}> = ({ title, url, fileSize, description }) => {
  const safeUrl = sanitizeSafeArticleUrl(url);
  if (!safeUrl) return null;

  return (
    <div className="my-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.025] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-sky-500/10 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
          <FileText size={18} />
        </div>
        <div>
          <p className="font-semibold text-slate-900 dark:text-white text-sm">
            {title || 'Download Resource'}
            {fileSize && (
              <span className="ml-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                ({fileSize})
              </span>
            )}
          </p>
          {description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{description}</p>
          )}
        </div>
      </div>
      <a
        href={safeUrl}
        download
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
      >
        <Download size={14} />
        <span>Download</span>
      </a>
    </div>
  );
};
