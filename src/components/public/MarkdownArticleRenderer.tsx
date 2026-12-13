import React, { useState } from 'react';
import { Lightbulb, Info, AlertTriangle, Sparkles, Copy, Check } from 'lucide-react';

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugifyHeading(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function sanitizeSafeArticleUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

export function extractArticleHeadings(markdown: string): TocHeading[] {
  const lines = (markdown || '').split('\n');
  const headings: TocHeading[] = [];
  let inCode = false;
  const seen = new Map<string, number>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length === 2 ? 2 : 3;
      const text = match[2].replace(/[*_`]/g, '').trim();
      const baseId = slugifyHeading(text) || 'section';
      const count = seen.get(baseId) || 0;
      seen.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;
      headings.push({ id, text, level });
    }
  }
  return headings;
}

function renderInlineNodes(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-slate-950 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-blue-700 dark:text-sky-300 font-mono text-[0.875em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const safeHref = sanitizeSafeArticleUrl(linkMatch[2]);
        if (safeHref) {
          const isExternal = safeHref.startsWith('http');
          nodes.push(
            <a
              key={k}
              href={safeHref}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="text-blue-600 dark:text-sky-400 underline underline-offset-4 decoration-blue-500/40 hover:decoration-blue-500 font-medium"
            >
              {linkMatch[1]}
            </a>
          );
        } else {
          nodes.push(linkMatch[1]);
        }
      } else {
        nodes.push(token);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-6 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-950 text-slate-100 shadow-sm">
      <div className="px-4 py-2 bg-slate-900 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span className="uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownArticleRenderer: React.FC<{ content: string }> = ({ content }) => {
  const lines = (content || '').split('\n');
  const elements: React.ReactNode[] = [];
  const headingSeen = new Map<string, number>();

  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(<CodeBlock key={`b-${blockIdx++}`} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Horizontal Rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      elements.push(
        <hr key={`b-${blockIdx++}`} className="my-8 border-slate-200 dark:border-white/10" />
      );
      i++;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2];
      const plainText = rawText.replace(/[*_`]/g, '').trim();
      const baseId = slugifyHeading(plainText) || 'section';
      const count = headingSeen.get(baseId) || 0;
      headingSeen.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;
      const k = `b-${blockIdx++}`;

      if (level === 1) {
        elements.push(
          <h2 id={id} key={k} className="scroll-mt-24 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mt-8 mb-3">
            {renderInlineNodes(rawText, k)}
          </h2>
        );
      } else if (level === 2) {
        elements.push(
          <h2 id={id} key={k} className="scroll-mt-24 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-8 mb-3">
            {renderInlineNodes(rawText, k)}
          </h2>
        );
      } else if (level === 3) {
        elements.push(
          <h3 id={id} key={k} className="scroll-mt-24 text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-6 mb-2.5">
            {renderInlineNodes(rawText, k)}
          </h3>
        );
      } else {
        elements.push(
          <h4 id={id} key={k} className="scroll-mt-24 text-base font-bold text-slate-900 dark:text-white mt-5 mb-2">
            {renderInlineNodes(rawText, k)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Standalone image ![alt](src)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const safeSrc = sanitizeSafeArticleUrl(imgMatch[2]);
      if (safeSrc) {
        elements.push(
          <figure key={`b-${blockIdx++}`} className="my-6 space-y-2">
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/30">
              <img
                src={safeSrc}
                alt={imgMatch[1] || 'Article illustration'}
                className="w-full h-auto max-h-[540px] object-cover"
                loading="lazy"
              />
            </div>
            {imgMatch[1] && (
              <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
                {imgMatch[1]}
              </figcaption>
            )}
          </figure>
        );
      }
      i++;
      continue;
    }

    // Blockquote & GitHub-style Callouts (> [!TIP], > [!NOTE], > [!WARNING], > [!IMPORTANT])
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const firstLine = quoteLines[0] || '';
      const calloutMatch = firstLine.match(/^\[!(TIP|NOTE|WARNING|IMPORTANT)\]\s*(.*)$/i);
      const k = `b-${blockIdx++}`;

      if (calloutMatch) {
        const variant = calloutMatch[1].toUpperCase();
        const rest = [calloutMatch[2], ...quoteLines.slice(1)].filter(Boolean).join(' ');
        const styleMap: Record<string, { box: string; title: string; icon: React.ReactNode }> = {
          TIP: {
            box: 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/50 text-emerald-950 dark:text-emerald-100',
            title: 'Pro Tip',
            icon: <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
          },
          NOTE: {
            box: 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700/50 text-blue-950 dark:text-blue-100',
            title: 'Studio Note',
            icon: <Info className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />,
          },
          WARNING: {
            box: 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/50 text-amber-950 dark:text-amber-100',
            title: 'Watch Out',
            icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
          },
          IMPORTANT: {
            box: 'bg-violet-50/80 dark:bg-violet-950/30 border-violet-300 dark:border-violet-700/50 text-violet-950 dark:text-violet-100',
            title: 'Key Takeaway',
            icon: <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />,
          },
        };
        const cfg = styleMap[variant] || styleMap.NOTE;
        elements.push(
          <div key={k} className={`my-6 p-4 rounded-xl border ${cfg.box} space-y-1.5`}>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              {cfg.icon}
              <span>{cfg.title}</span>
            </div>
            <p className="text-sm leading-relaxed">{renderInlineNodes(rest, k)}</p>
          </div>
        );
      } else {
        elements.push(
          <blockquote
            key={k}
            className="my-6 pl-4 border-l-2 border-blue-500 dark:border-sky-400 text-slate-700 dark:text-slate-300 italic text-base leading-relaxed"
          >
            {renderInlineNodes(quoteLines.join(' '), k)}
          </blockquote>
        );
      }
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      const k = `b-${blockIdx++}`;
      elements.push(
        <ul key={k} className="my-4 pl-5 space-y-2 list-disc text-slate-700 dark:text-slate-300 text-[15px] sm:text-base leading-relaxed">
          {items.map((item, idx) => (
            <li key={`${k}-${idx}`}>{renderInlineNodes(item, `${k}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      const k = `b-${blockIdx++}`;
      elements.push(
        <ol key={k} className="my-4 pl-5 space-y-2 list-decimal text-slate-700 dark:text-slate-300 text-[15px] sm:text-base leading-relaxed">
          {items.map((item, idx) => (
            <li key={`${k}-${idx}`}>{renderInlineNodes(item, `${k}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph (collect contiguous lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)]+\)$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const k = `b-${blockIdx++}`;
    elements.push(
      <p key={k} className="my-4 text-slate-700 dark:text-slate-300 text-[15px] sm:text-base leading-[1.75]">
        {renderInlineNodes(paraLines.join(' '), k)}
      </p>
    );
  }

  return <div className="space-y-1">{elements}</div>;
};
