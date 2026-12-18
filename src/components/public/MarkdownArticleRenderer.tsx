import React, { useMemo, useState } from 'react';
import { Link2, CheckSquare, Square, Quote, ImageOff } from 'lucide-react';
import type { BlogBlock } from '../../types/database';
import {
  isGenericCalloutTitle,
  markdownToBlocks,
  resolveDynamicCalloutLabel,
  sanitizeSafeArticleUrl,
  type DynamicCalloutContext,
} from '../../lib/blogContent';
import {
  BlogAccordionBlock,
  BlogCalloutBox,
  BlogCodeBlock,
  BlogCtaBlock,
  BlogDownloadBlock,
  BlogGalleryBlock,
  BlogLightbox,
  BlogTabsBlock,
  BlogVideoEmbed,
  BeforeAfterComparison,
  type LightboxImageItem,
} from './BlogInteractiveBlocks';

export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

export function slugifyHeading(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export { sanitizeSafeArticleUrl };

function hasMeaningfulBlocks(blocks?: BlogBlock[]): boolean {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  return blocks.some((b) => {
    if (b.type === 'divider') return true;
    if (b.type === 'image') return Boolean((b.url || '').trim());
    if (b.type === 'gallery') return Array.isArray(b.images) && b.images.length > 0;
    if (b.type === 'comparison') return Boolean(b.beforeUrl && b.afterUrl);
    if (b.type === 'video') return Boolean((b.videoUrl || b.url || '').trim());
    if (b.type === 'table') return Array.isArray(b.headers) && b.headers.length > 0;
    if (b.type === 'list') return Array.isArray(b.items) && b.items.length > 0;
    if (b.type === 'accordion' || b.type === 'tabs') {
      return Array.isArray(b.sections) && b.sections.length > 0;
    }
    if (b.type === 'code') return Boolean(b.code);
    if (b.type === 'cta') return Boolean((b.title || b.text || b.buttonLabel || '').trim());
    if (b.type === 'file_download') return Boolean((b.url || '').trim());
    return Boolean((b.text || b.title || '').trim());
  });
}

export function resolveArticleBlocks(
  markdown: string,
  blocks?: BlogBlock[],
  editorMode?: 'visual' | 'markdown'
): BlogBlock[] {
  if (editorMode === 'markdown' && (markdown || '').trim()) {
    return markdownToBlocks(markdown || '');
  }
  if (hasMeaningfulBlocks(blocks)) {
    return blocks!;
  }
  return markdownToBlocks(markdown || '');
}

export function extractArticleHeadings(
  markdown: string,
  blocks?: BlogBlock[],
  editorMode?: 'visual' | 'markdown'
): TocHeading[] {
  const sourceBlocks = resolveArticleBlocks(markdown, blocks, editorMode);
  const headings: TocHeading[] = [];
  const seen = new Map<string, number>();

  for (const blk of sourceBlocks) {
    if (blk.type === 'heading' && blk.text) {
      const lvl = blk.level || 2;
      if (lvl <= 3) {
        const plainText = blk.text.replace(/[*_`~]/g, '').replace(/<\/?u>/gi, '').trim();
        const baseId = slugifyHeading(plainText) || 'section';
        const count = seen.get(baseId) || 0;
        seen.set(baseId, count + 1);
        const id = count === 0 ? baseId : `${baseId}-${count}`;
        headings.push({ id, text: plainText, level: lvl as 1 | 2 | 3 });
      }
    }
  }
  return headings;
}

export function renderInlineNodes(
  text: string,
  keyPrefix: string,
  depth = 0
): React.ReactNode[] {
  if (!text) return [];
  if (depth > 4) return [text];

  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\[\^[^\]]+\]|<u>[\s\S]+?<\/u>|\*\*\*[^\n]+?\*\*\*|\*\*[^\n]+?\*\*|~~[^\n]+?~~|(?<!\S)\*(?!\s)[^\n*]+?(?<!\s)\*(?!\*))/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-blue-700 dark:text-sky-300 font-mono text-[0.875em] break-words"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('![')) {
      const imgMatch = token.match(/^!\[([^\]]*)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"([^"]*)")?\)$/);
      const safeSrc = imgMatch ? sanitizeSafeArticleUrl(imgMatch[2] || imgMatch[3]) : null;
      if (safeSrc) {
        nodes.push(
          <ResilientInlineImg
            key={k}
            src={safeSrc}
            alt={imgMatch?.[1] || imgMatch?.[4] || 'Inline visual'}
            caption={imgMatch?.[4]}
          />
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('[^') && token.endsWith(']')) {
      const fnId = token.slice(2, -1);
      nodes.push(
        <a
          key={k}
          href={`#fn-${slugifyHeading(fnId)}`}
          id={`fnref-${slugifyHeading(fnId)}`}
          className="ml-0.5 text-[11px] font-mono font-semibold text-blue-600 dark:text-sky-400 align-super hover:underline"
        >
          [{fnId}]
        </a>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"([^"]*)")?\)$/);
      if (linkMatch) {
        const safeHref = sanitizeSafeArticleUrl(linkMatch[2] || linkMatch[3]);
        if (safeHref) {
          const isExternal = safeHref.startsWith('http');
          nodes.push(
            <a
              key={k}
              href={safeHref}
              title={linkMatch[4] || undefined}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="text-blue-600 dark:text-sky-400 underline underline-offset-4 decoration-blue-500/40 hover:decoration-blue-500 font-medium break-words"
            >
              {renderInlineNodes(linkMatch[1], k, depth + 1)}
            </a>
          );
        } else {
          nodes.push(...renderInlineNodes(linkMatch[1], k, depth + 1));
        }
      } else {
        nodes.push(token);
      }
    } else if (token.toLowerCase().startsWith('<u>') && token.toLowerCase().endsWith('</u>')) {
      nodes.push(
        <span key={k} className="underline underline-offset-4 decoration-slate-400 dark:decoration-slate-500">
          {renderInlineNodes(token.slice(3, -4), k, depth + 1)}
        </span>
      );
    } else if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      nodes.push(
        <strong key={k} className="font-semibold italic text-slate-950 dark:text-white">
          {renderInlineNodes(token.slice(3, -3), k, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={k} className="font-semibold text-slate-950 dark:text-white">
          {renderInlineNodes(token.slice(2, -2), k, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={k} className="italic">
          {renderInlineNodes(token.slice(1, -1), k, depth + 1)}
        </em>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      nodes.push(
        <del key={k} className="line-through text-slate-400 dark:text-slate-500">
          {renderInlineNodes(token.slice(2, -2), k, depth + 1)}
        </del>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const ResilientInlineImg: React.FC<{
  src: string;
  alt: string;
  caption?: string;
}> = ({ src, alt, caption }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-500 my-1">
        <ImageOff size={14} />
        <span>Image unavailable ({alt})</span>
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      title={caption || alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="inline-block max-h-96 rounded-xl border border-slate-200 dark:border-white/10 my-2"
    />
  );
};

const ArticleBlockImage: React.FC<{
  src: string;
  alt: string;
  focalPoint?: string;
  ratioCls: string;
  onOpen: () => void;
}> = ({ src, alt, focalPoint, ratioCls, onOpen }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b] p-6 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
        <ImageOff size={20} className="text-slate-400" />
        <span>External image could not be loaded: {alt}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group block w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#18181b] cursor-zoom-in ${ratioCls}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={{ objectPosition: focalPoint || '50% 50%' }}
        className={`w-full ${ratioCls ? 'h-full object-cover' : 'h-auto max-h-[640px] object-cover'} transition-transform duration-300 group-hover:scale-[1.01]`}
      />
    </button>
  );
};

const alignClass = (align?: 'left' | 'center' | 'right' | 'justify') =>
  align === 'center'
    ? 'text-center'
    : align === 'right'
    ? 'text-right'
    : align === 'justify'
    ? 'text-justify [hyphens:auto]'
    : 'text-left';

const aspectClass = (ratio?: BlogBlock['aspectRatio']) => {
  if (ratio === '16/9') return 'aspect-video';
  if (ratio === '4/3') return 'aspect-[4/3]';
  if (ratio === '1/1') return 'aspect-square';
  if (ratio === '3/2') return 'aspect-[3/2]';
  return '';
};

export const MarkdownArticleRenderer: React.FC<{
  content?: string;
  blocks?: BlogBlock[];
  editorMode?: 'visual' | 'markdown';
  justifyParagraphs?: boolean;
  articleContext?: Omit<DynamicCalloutContext, 'blockText'>;
}> = ({ content = '', blocks, editorMode, justifyParagraphs = false, articleContext }) => {
  const [lightboxState, setLightboxState] = useState<{
    items: LightboxImageItem[];
    index: number;
  } | null>(null);

  const resolvedBlocks = useMemo(
    () => resolveArticleBlocks(content, blocks, editorMode),
    [blocks, content, editorMode]
  );

  const headingSeen = new Map<string, number>();
  const footnotes: BlogBlock[] = [];
  const rendered: React.ReactNode[] = [];

  resolvedBlocks.forEach((blk, idx) => {
    const k = blk.id || `blk-${idx}`;

    if (blk.type === 'footnote') {
      footnotes.push(blk);
      return;
    }

    if (blk.type === 'heading') {
      const level = blk.level || 2;
      const rawText = blk.text || '';
      const plainText = rawText.replace(/[*_`~]/g, '').replace(/<\/?u>/gi, '').trim();
      const baseId = slugifyHeading(plainText) || 'section';
      const count = headingSeen.get(baseId) || 0;
      headingSeen.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;

      const sizeClass =
        level === 1
          ? 'text-2xl sm:text-3xl font-bold mt-10 mb-4'
          : level === 2
          ? 'text-xl sm:text-2xl font-bold mt-9 mb-3.5'
          : level === 3
          ? 'text-lg sm:text-xl font-bold mt-7 mb-2.5'
          : level === 4
          ? 'text-base sm:text-lg font-bold mt-6 mb-2'
          : 'text-sm sm:text-base font-bold uppercase tracking-wide mt-5 mb-2';

      const Tag = (`h${Math.max(1, Math.min(6, level))}` as unknown) as React.ElementType;
      rendered.push(
        <Tag
          id={id}
          key={k}
          className={`group scroll-mt-24 text-slate-950 dark:text-white tracking-tight ${sizeClass} ${alignClass(
            blk.align
          )}`}
        >
          <a href={`#${id}`} className="inline-flex items-baseline gap-2 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
            <span>{renderInlineNodes(rawText, k)}</span>
            <Link2 size={14} className="opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
          </a>
        </Tag>
      );
      return;
    }

    if (blk.type === 'paragraph') {
      const effectiveAlign =
        justifyParagraphs && (!blk.align || blk.align === 'left') ? 'justify' : blk.align;
      rendered.push(
        <p
          key={k}
          className={`my-4 text-slate-700 dark:text-slate-300 leading-[1.82] whitespace-pre-line ${alignClass(
            effectiveAlign
          )}`}
        >
          {renderInlineNodes(blk.text || '', k)}
        </p>
      );
      return;
    }

    if (blk.type === 'list') {
      const items = Array.isArray(blk.items) ? blk.items : [];
      if (blk.listStyle === 'checklist') {
        rendered.push(
          <ul key={k} className="my-5 space-y-2.5">
            {items.map((raw, i) => {
              const isNested = raw.startsWith('  ');
              const clean = raw.trim();
              const checked = /^\[[xX]\]\s/.test(clean);
              const label = clean.replace(/^\[[ xX]\]\s*/, '');
              return (
                <li
                  key={`${k}-${i}`}
                  className={`flex items-start gap-2.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 ${
                    isNested ? 'ml-6' : ''
                  }`}
                >
                  {checked ? (
                    <CheckSquare size={17} className="mt-1 shrink-0 text-blue-600 dark:text-sky-400" />
                  ) : (
                    <Square size={17} className="mt-1 shrink-0 text-slate-400 dark:text-slate-500" />
                  )}
                  <span className={checked ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                    {renderInlineNodes(label, `${k}-${i}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        );
      } else if (blk.listStyle === 'ordered') {
        rendered.push(
          <ol
            key={k}
            className="my-5 pl-6 space-y-2 list-decimal text-slate-700 dark:text-slate-300 text-[16px] leading-[1.75]"
          >
            {items.map((raw, i) => {
              const isNested = raw.startsWith('  ');
              return (
                <li key={`${k}-${i}`} className={isNested ? 'ml-5 list-[lower-alpha]' : ''}>
                  {renderInlineNodes(raw.trim(), `${k}-${i}`)}
                </li>
              );
            })}
          </ol>
        );
      } else {
        rendered.push(
          <ul
            key={k}
            className="my-5 pl-6 space-y-2 list-disc text-slate-700 dark:text-slate-300 text-[16px] leading-[1.75]"
          >
            {items.map((raw, i) => {
              const isNested = raw.startsWith('  ');
              return (
                <li key={`${k}-${i}`} className={isNested ? 'ml-5 list-[circle]' : ''}>
                  {renderInlineNodes(raw.trim(), `${k}-${i}`)}
                </li>
              );
            })}
          </ul>
        );
      }
      return;
    }

    if (blk.type === 'blockquote') {
      rendered.push(
        <figure
          key={k}
          className="my-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.025] p-6"
        >
          <Quote size={18} className="text-blue-600/70 dark:text-sky-400/70 mb-2.5" />
          <blockquote className="font-serif italic text-lg sm:text-xl text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
            {renderInlineNodes(blk.text || '', k)}
          </blockquote>
          {blk.citation && (
            <figcaption className="mt-3 text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              — {blk.citation}
            </figcaption>
          )}
        </figure>
      );
      return;
    }

    if (blk.type === 'callout') {
      const variant = blk.variant || 'info';
      const useDynamic = !blk.title || isGenericCalloutTitle(variant, blk.title);
      const dynamicTitle = resolveDynamicCalloutLabel(variant, {
        ...articleContext,
        blockText: blk.text,
      });
      rendered.push(
        <BlogCalloutBox
          key={k}
          variant={variant}
          title={useDynamic ? dynamicTitle : blk.title}
          fallbackLabel={dynamicTitle}
        >
          <div className="whitespace-pre-line">{renderInlineNodes(blk.text || '', k)}</div>
        </BlogCalloutBox>
      );
      return;
    }

    if (blk.type === 'code') {
      rendered.push(
        <BlogCodeBlock
          key={k}
          code={blk.code || ''}
          language={blk.language || 'text'}
          filename={blk.filename}
        />
      );
      return;
    }

    if (blk.type === 'table') {
      const headers = Array.isArray(blk.headers) ? blk.headers : [];
      const rows = Array.isArray(blk.rows) ? blk.rows : [];
      rendered.push(
        <div
          key={k}
          className="my-7 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-white/[0.04] border-b border-slate-200 dark:border-white/10">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {renderInlineNodes(h, `${k}-h-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {renderInlineNodes(row[ci] || '', `${k}-r-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      return;
    }

    if (blk.type === 'divider') {
      rendered.push(<hr key={k} className="my-9 border-slate-200 dark:border-white/10" />);
      return;
    }

    if (blk.type === 'image') {
      const safeSrc = sanitizeSafeArticleUrl(blk.url);
      if (!safeSrc) return;
      const widthCls =
        blk.width === 'full'
          ? 'w-full'
          : blk.width === 'wide'
          ? 'sm:-mx-6 lg:-mx-10'
          : 'max-w-full';
      const ratioCls = aspectClass(blk.aspectRatio);
      const lbItem: LightboxImageItem = {
        url: safeSrc,
        alt: blk.alt,
        caption: blk.caption,
        credit: blk.credit,
      };
      rendered.push(
        <figure key={k} className={`my-8 space-y-2.5 ${widthCls} ${alignClass(blk.align)}`}>
          <ArticleBlockImage
            src={safeSrc}
            alt={blk.alt || blk.caption || 'Article visual'}
            focalPoint={blk.focalPoint}
            ratioCls={ratioCls}
            onOpen={() => setLightboxState({ items: [lbItem], index: 0 })}
          />
          {(blk.caption || blk.credit) && (
            <figcaption className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1">
              <span>{blk.caption}</span>
              {blk.credit && <span className="font-mono text-[11px] opacity-80">Credit: {blk.credit}</span>}
            </figcaption>
          )}
        </figure>
      );
      return;
    }

    if (blk.type === 'gallery') {
      rendered.push(
        <BlogGalleryBlock
          key={k}
          images={blk.images || []}
          layout={blk.galleryLayout || 'grid'}
          columns={blk.columns || 2}
          caption={blk.caption}
          onOpenLightbox={(items, index) => setLightboxState({ items, index })}
        />
      );
      return;
    }

    if (blk.type === 'video') {
      rendered.push(
        <BlogVideoEmbed key={k} url={blk.videoUrl || blk.url || ''} caption={blk.caption} />
      );
      return;
    }

    if (blk.type === 'comparison') {
      rendered.push(
        <BeforeAfterComparison
          key={k}
          beforeUrl={blk.beforeUrl || ''}
          afterUrl={blk.afterUrl || ''}
          beforeLabel={blk.beforeLabel}
          afterLabel={blk.afterLabel}
          caption={blk.caption}
        />
      );
      return;
    }

    if (blk.type === 'cta') {
      rendered.push(
        <BlogCtaBlock
          key={k}
          title={blk.title}
          text={blk.text}
          buttonLabel={blk.buttonLabel || 'Learn More'}
          buttonUrl={blk.buttonUrl || '/contact'}
          ctaStyle={blk.ctaStyle}
        />
      );
      return;
    }

    if (blk.type === 'accordion') {
      rendered.push(
        <BlogAccordionBlock
          key={k}
          sections={blk.sections || []}
          renderInline={(txt, p) => renderInlineNodes(txt, p)}
        />
      );
      return;
    }

    if (blk.type === 'tabs') {
      rendered.push(
        <BlogTabsBlock
          key={k}
          sections={blk.sections || []}
          renderInline={(txt: string, p: string) => renderInlineNodes(txt, p)}
        />
      );
      return;
    }

    if (blk.type === 'file_download') {
      rendered.push(
        <BlogDownloadBlock
          key={k}
          title={blk.title || 'Download Resource'}
          url={blk.url || ''}
          fileSize={blk.fileSize}
          description={blk.fileDescription}
        />
      );
    }
  });

  return (
    <div className="space-y-1 min-w-0 break-words">
      {rendered}

      {footnotes.length > 0 && (
        <section
          aria-label="Footnotes"
          className="mt-10 pt-6 border-t border-slate-200 dark:border-white/10 space-y-2.5"
        >
          <h4 className="text-xs font-mono uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            Notes &amp; References
          </h4>
          <ol className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            {footnotes.map((fn, i) => {
              const fid = fn.footnoteId || String(i + 1);
              return (
                <li
                  key={fn.id || `fn-${i}`}
                  id={`fn-${slugifyHeading(fid)}`}
                  className="flex items-start gap-2.5"
                >
                  <span className="font-mono text-xs text-blue-600 dark:text-sky-400 font-semibold mt-0.5">
                    [{fid}]
                  </span>
                  <span className="flex-1">
                    {renderInlineNodes(fn.text || '', `fn-${i}`)}{' '}
                    <a
                      href={`#fnref-${slugifyHeading(fid)}`}
                      className="text-xs font-mono text-slate-400 hover:text-blue-600 dark:hover:text-sky-400"
                      aria-label="Back to reference"
                    >
                      ↩
                    </a>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {lightboxState && (
        <BlogLightbox
          images={lightboxState.items}
          initialIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
};
