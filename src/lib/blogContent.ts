import type {
  BlogBlock,
  BlogCalloutVariant,
  BlogCategory,
  BlogDisplayOptions,
  BlogGalleryImage,
  BlogPost,
} from '../types/database';

export const DEFAULT_BLOG_DISPLAY_OPTIONS: Required<BlogDisplayOptions> = {
  show_read_time: true,
  show_published_date: true,
  show_publish_time: false,
  show_updated_date: true,
  show_author: true,
  show_author_bio: true,
  show_views: true,
  show_toc: true,
  show_tags: true,
  show_share: true,
  show_bookmark: true,
  show_excerpt: true,
  show_cover_image: true,
  show_related: true,
};

export function resolveBlogDisplayOptions(
  post?: Pick<BlogPost, 'display_options'> | null
): Required<BlogDisplayOptions> {
  const raw = post?.display_options;
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BLOG_DISPLAY_OPTIONS };
  }
  return {
    show_read_time: raw.show_read_time !== false,
    show_published_date: raw.show_published_date !== false,
    show_publish_time: raw.show_publish_time === true,
    show_updated_date: raw.show_updated_date !== false,
    show_author: raw.show_author !== false,
    show_author_bio: raw.show_author_bio !== false,
    show_views: raw.show_views !== false,
    show_toc: raw.show_toc !== false,
    show_tags: raw.show_tags !== false,
    show_share: raw.show_share !== false,
    show_bookmark: raw.show_bookmark !== false,
    show_excerpt: raw.show_excerpt !== false,
    show_cover_image: raw.show_cover_image !== false,
    show_related: raw.show_related !== false,
  };
}

export function formatBlogPublishDateTime(
  dateStr?: string | null,
  includeTime = false
): string {
  if (!dateStr) return 'Draft';
  const parsed = new Date(dateStr);
  if (!Number.isFinite(parsed.getTime())) return 'Draft';
  const datePart = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (!includeTime) return datePart;
  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

export interface DynamicCalloutContext {
  category?: string;
  title?: string;
  tags?: string[];
  blockText?: string;
}

const GENERIC_CALLOUT_TITLES = new Set([
  'tip',
  'pro tip',
  'design tip',
  'studio tip',
  'note',
  'studio note',
  'info',
  'key insight',
  'warning',
  'watch out',
  'caution',
  'important',
]);

export function isGenericCalloutTitle(_variant: BlogCalloutVariant, title?: string | null): boolean {
  const normalized = (title || '')
    .trim()
    .replace(/[:\-–—]+$/, '')
    .trim()
    .toLowerCase();
  if (!normalized) return true;
  return GENERIC_CALLOUT_TITLES.has(normalized);
}

function matchTipDomainLabel(text: string): string | null {
  if (!text) return null;
  if (/\b(contrast|wcag|luminance|legib|color blindness|readab)\b/i.test(text)) {
    return 'Contrast Tip';
  }
  if (/\b(accessibility|a11y|screen reader|aria|keyboard|dyslex|focus ring|tabindex)\b/i.test(text)) {
    return 'Accessibility Tip';
  }
  if (/\b(typography|typeface|kerning|leading|tracking|serif|line-height|font pairing|font)\b/i.test(text)) {
    return 'Typography Tip';
  }
  if (/\b(windows|lan|network|ethernet|smb|wifi|wi-fi|router|ipconfig|printer|pc|linux|mac|server|terminal|cmd|powershell|code|api|css|html|react|typescript|git|database|sql|hardware|software|troubleshoot|file sharing|mapped drive|browser|cache)\b/i.test(text)) {
    return 'Tech Tip';
  }
  if (/\b(converter|bikram sambat|gregorian|date|calendar|calculator|utility|tool|shortcut)\b/i.test(text)) {
    return 'Tool Tip';
  }
  if (/\b(print|cmyk|packaging|dieline|bleed|pre-press|prepress|dpi|offset|paper stock)\b/i.test(text)) {
    return 'Print Tip';
  }
  if (/\b(ui\/ux|ux|ui|figma|wireframe|prototype|interface|usability|onboarding|navigation|user flow)\b/i.test(text)) {
    return 'UX Tip';
  }
  if (/\b(color|palette|hue|saturation|rgb|hex|swatch|tint|shade|gradient)\b/i.test(text)) {
    return 'Color Tip';
  }
  if (/\b(layout|grid|spacing|margin|padding|alignment|hierarchy|whitespace|responsive)\b/i.test(text)) {
    return 'Layout Tip';
  }
  if (/\b(brand|branding|logo|identity|monogram|iconography)\b/i.test(text)) {
    return 'Branding Tip';
  }
  if (/\b(seo|meta|sitemap|canonical|open graph|search engine|schema)\b/i.test(text)) {
    return 'SEO Tip';
  }
  if (/\b(workflow|export|layer|vector|svg|png|webp|asset|backup|version)\b/i.test(text)) {
    return 'Workflow Tip';
  }
  if (/\b(graphic design|design|illustration)\b/i.test(text)) {
    return 'Design Tip';
  }
  return null;
}

export function resolveDynamicCalloutLabel(
  variant: BlogCalloutVariant,
  context?: DynamicCalloutContext
): string {
  const tipText = (context?.blockText || '').toLowerCase();
  const postTopic = [
    context?.title || '',
    context?.category || '',
    ...(Array.isArray(context?.tags) ? context!.tags : []),
  ]
    .join(' ')
    .toLowerCase();
  const combined = `${tipText} ${postTopic}`.trim();

  switch (variant) {
    case 'note': {
      if (/\b(code|api|css|html|windows|network|terminal|command)\b/i.test(tipText)) return 'Tech Note';
      if (/\b(print|cmyk|bleed|dpi|paper)\b/i.test(tipText)) return 'Print Note';
      if (/\b(contrast|accessibility|a11y|typography|layout|color)\b/i.test(tipText)) return 'Design Note';
      return 'Studio Note';
    }
    case 'info': {
      if (/\b(code|api|windows|network|browser|cache)\b/i.test(tipText)) return 'Technical Insight';
      if (/\b(ux|ui|usability|research|user|accessibility)\b/i.test(tipText)) return 'UX Insight';
      return 'Key Insight';
    }
    case 'warning': {
      if (/\b(print|cmyk|bleed|dpi)\b/i.test(tipText)) return 'Print Caution';
      if (/\b(contrast|accessibility|readab)\b/i.test(tipText)) return 'Contrast Warning';
      if (/\b(windows|network|command|delete|overwrite|firewall)\b/i.test(tipText)) return 'System Caution';
      return 'Watch Out';
    }
    case 'important': {
      if (/\b(backup|save|verify|before|credential|password|security)\b/i.test(combined)) {
        return 'Critical Step';
      }
      return 'Important';
    }
    case 'tip':
    default: {
      // Inspect specific callout body first so different tips in one post adapt individually
      const fromBlock = matchTipDomainLabel(tipText);
      if (fromBlock) return fromBlock;

      const fromPost = matchTipDomainLabel(postTopic);
      if (fromPost) return fromPost;

      const rawCat = (context?.category || '').trim();
      if (
        rawCat &&
        !/^(tips\s*&\s*tricks|news\s*&\s*updates|tutorials|general|design process)$/i.test(rawCat)
      ) {
        const firstWord = rawCat.split(/\s+/)[0].replace(/[^a-zA-Z0-9-]/g, '');
        if (firstWord.length >= 2 && firstWord.length <= 14) {
          return `${firstWord} Tip`;
        }
      }
      return 'Pro Tip';
    }
  }
}

export function cleanTextForSpeech(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[\^[^\]]+\]/g, '')
    .replace(/<\/?u>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, ' Code snippet. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const DEFAULT_BLOG_CATEGORIES: BlogCategory[] = [
  {
    id: 'cat-tips-tricks',
    name: 'Tips & Tricks',
    slug: 'tips-tricks',
    description: 'Practical design shortcuts, software workflows, and studio tips.',
    color: '#2563eb',
    sort_order: 1,
  },
  {
    id: 'cat-news-updates',
    name: 'News & Updates',
    slug: 'news-updates',
    description: 'Announcements, studio releases, and creative industry highlights.',
    color: '#0ea5e9',
    sort_order: 2,
  },
  {
    id: 'cat-design-process',
    name: 'Design Process',
    slug: 'design-process',
    description: 'Behind-the-scenes breakdowns of research, wireframing, and systems.',
    color: '#6366f1',
    sort_order: 3,
  },
  {
    id: 'cat-ui-ux',
    name: 'UI/UX',
    slug: 'ui-ux',
    description: 'Interface architecture, usability principles, and design systems.',
    color: '#0284c7',
    sort_order: 4,
  },
  {
    id: 'cat-branding',
    name: 'Branding',
    slug: 'branding',
    description: 'Visual identity craft, typography pairing, and brand guidelines.',
    color: '#1d4ed8',
    sort_order: 5,
  },
  {
    id: 'cat-print-packaging',
    name: 'Print & Packaging',
    slug: 'print-packaging',
    description: 'CMYK pre-press checklists, dielines, and print production guides.',
    color: '#059669',
    sort_order: 6,
  },
  {
    id: 'cat-tutorials',
    name: 'Tutorials',
    slug: 'tutorials',
    description: 'Step-by-step walkthroughs for designers and front-end builders.',
    color: '#7c3aed',
    sort_order: 7,
  },
];

export function slugifyBlogText(raw: string, fallbackPrefix = 'post'): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/(^-|-$)/g, '');
  return clean || `${fallbackPrefix}-${Date.now().toString(36)}`;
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
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  return rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /(href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi,
      '$1="#"'
    )
    .trim();
}

export function isBlogPostPubliclyLive(post?: Partial<BlogPost> | null): boolean {
  if (!post || post.deleted_at) return false;
  const rawStatus = post.status || (post.published === false ? 'draft' : 'published');
  if (rawStatus === 'draft' || rawStatus === 'archived') return false;
  if (rawStatus === 'scheduled') {
    if (!post.scheduled_at) return false;
    const scheduledTime = new Date(post.scheduled_at).getTime();
    return Number.isFinite(scheduledTime) && scheduledTime <= Date.now();
  }
  return post.published !== false;
}

export function createBlogBlockId(prefix = 'blk'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function extractPlainTextFromBlocks(blocks?: BlogBlock[]): string {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';
  return blocks
    .map((block) => {
      const parts: string[] = [];
      if (block.text) parts.push(block.text);
      if (block.title) parts.push(block.title);
      if (block.caption) parts.push(block.caption);
      if (block.citation) parts.push(block.citation);
      if (block.buttonLabel) parts.push(block.buttonLabel);
      if (block.fileDescription) parts.push(block.fileDescription);
      if (Array.isArray(block.items)) parts.push(block.items.join(' '));
      if (Array.isArray(block.headers)) parts.push(block.headers.join(' '));
      if (Array.isArray(block.rows)) {
        for (const row of block.rows) parts.push(row.join(' '));
      }
      if (Array.isArray(block.sections)) {
        for (const sec of block.sections) {
          parts.push(sec.title || '', sec.body || '');
        }
      }
      return parts.filter(Boolean).join(' ');
    })
    .join(' ');
}

export function calculateBlogMetrics(
  markdownContent: string,
  blocks?: BlogBlock[],
  editorMode?: 'visual' | 'markdown'
): { wordCount: number; charCount: number; readingTime: number } {
  const useMarkdownSource =
    editorMode === 'markdown'
      ? Boolean((markdownContent || '').trim())
      : !(Array.isArray(blocks) && blocks.length > 0);
  const source = useMarkdownSource
    ? markdownContent || ''
    : Array.isArray(blocks) && blocks.length > 0
    ? extractPlainTextFromBlocks(blocks)
    : markdownContent || '';
  const stripped = source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/:::[\s\S]*?:::/g, ' ')
    .replace(/[#>*_`~\[\]()|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const wordCount = stripped ? stripped.split(' ').filter(Boolean).length : 0;
  const charCount = stripped.length;
  const readingTime = Math.max(1, Math.min(120, Math.round(wordCount / 200) || 1));
  return { wordCount, charCount, readingTime };
}

function encodeAttr(val?: string | number | null): string {
  return String(val ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, ' ');
}

function parseDirectiveAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z0-9_]+)="((?:\\"|[^"])*)"|([a-zA-Z0-9_]+)=([^\s]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    if (match[1]) {
      attrs[match[1]] = match[2].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    } else if (match[3]) {
      attrs[match[3]] = match[4];
    }
  }
  return attrs;
}

export function blocksToMarkdown(blocks: BlogBlock[]): string {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading': {
          const lvl = Math.max(1, Math.min(6, block.level || 2));
          const prefix = '#'.repeat(lvl);
          const alignComment = block.align && block.align !== 'left' ? ` <!-- align:${block.align} -->` : '';
          return `${prefix} ${block.text || ''}${alignComment}`;
        }
        case 'paragraph': {
          const alignComment = block.align && block.align !== 'left' ? `<!-- align:${block.align} -->\n` : '';
          return `${alignComment}${block.text || ''}`;
        }
        case 'list': {
          const style = block.listStyle || 'unordered';
          const items = Array.isArray(block.items) ? block.items : [];
          return items
            .map((item, idx) => {
              const trimmed = String(item || '');
              if (style === 'ordered') return `${idx + 1}. ${trimmed}`;
              if (style === 'checklist') {
                if (/^\[[xX ]\]\s/.test(trimmed)) return `- ${trimmed}`;
                return `- [ ] ${trimmed}`;
              }
              return `- ${trimmed}`;
            })
            .join('\n');
        }
        case 'blockquote': {
          const lines = (block.text || '')
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n');
          return block.citation ? `${lines}\n> — ${block.citation}` : lines;
        }
        case 'callout': {
          const variant = (block.variant || 'tip').toUpperCase();
          const titlePart = block.title ? ` ${block.title}` : '';
          const bodyLines = (block.text || '')
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n');
          return `> [!${variant}]${titlePart}\n${bodyLines}`;
        }
        case 'code': {
          const lang = block.language || 'text';
          const fileMeta = block.filename ? ` filename="${encodeAttr(block.filename)}"` : '';
          return `\`\`\`${lang}${fileMeta}\n${block.code || ''}\n\`\`\``;
        }
        case 'table': {
          const headers = Array.isArray(block.headers) && block.headers.length > 0 ? block.headers : ['Column 1', 'Column 2'];
          const rows = Array.isArray(block.rows) ? block.rows : [];
          const headLine = `| ${headers.join(' | ')} |`;
          const sepLine = `| ${headers.map(() => '---').join(' | ')} |`;
          const rowLines = rows.map((r) => `| ${headers.map((_, i) => r[i] ?? '').join(' | ')} |`);
          return [headLine, sepLine, ...rowLines].join('\n');
        }
        case 'divider':
          return '---';
        case 'image': {
          const hasExtended =
            block.caption ||
            block.credit ||
            (block.width && block.width !== 'standard') ||
            (block.aspectRatio && block.aspectRatio !== 'auto') ||
            (block.focalPoint && block.focalPoint !== '50% 50%') ||
            (block.align && block.align !== 'left');
          if (!hasExtended) {
            return `![${block.alt || ''}](${block.url || ''})`;
          }
          const attrs = [
            `url="${encodeAttr(block.url)}"`,
            block.alt ? `alt="${encodeAttr(block.alt)}"` : '',
            block.caption ? `caption="${encodeAttr(block.caption)}"` : '',
            block.credit ? `credit="${encodeAttr(block.credit)}"` : '',
            block.width ? `width="${block.width}"` : '',
            block.aspectRatio ? `aspectRatio="${block.aspectRatio}"` : '',
            block.focalPoint ? `focalPoint="${encodeAttr(block.focalPoint)}"` : '',
            block.align ? `align="${block.align}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `:::image ${attrs}\n:::`;
        }
        case 'gallery': {
          const layout = block.galleryLayout || 'grid';
          const cols = block.columns || 2;
          const imgs = Array.isArray(block.images) ? block.images : [];
          const lines = imgs.map((img) => {
            const attrs = [
              `url="${encodeAttr(img.url)}"`,
              img.alt ? `alt="${encodeAttr(img.alt)}"` : '',
              img.caption ? `caption="${encodeAttr(img.caption)}"` : '',
              img.credit ? `credit="${encodeAttr(img.credit)}"` : '',
              img.focalPoint ? `focalPoint="${encodeAttr(img.focalPoint)}"` : '',
            ]
              .filter(Boolean)
              .join(' ');
            return `- ${attrs}`;
          });
          const cap = block.caption ? ` caption="${encodeAttr(block.caption)}"` : '';
          return `:::gallery layout="${layout}" columns="${cols}"${cap}\n${lines.join('\n')}\n:::`;
        }
        case 'video': {
          const attrs = [
            `url="${encodeAttr(block.videoUrl || block.url)}"`,
            block.caption ? `caption="${encodeAttr(block.caption)}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `:::video ${attrs}\n:::`;
        }
        case 'comparison': {
          const attrs = [
            `before="${encodeAttr(block.beforeUrl)}"`,
            `after="${encodeAttr(block.afterUrl)}"`,
            block.beforeLabel ? `beforeLabel="${encodeAttr(block.beforeLabel)}"` : '',
            block.afterLabel ? `afterLabel="${encodeAttr(block.afterLabel)}"` : '',
            block.caption ? `caption="${encodeAttr(block.caption)}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `:::compare ${attrs}\n:::`;
        }
        case 'cta': {
          const attrs = [
            `label="${encodeAttr(block.buttonLabel || 'Learn More')}"`,
            `url="${encodeAttr(block.buttonUrl || '/contact')}"`,
            `style="${block.ctaStyle || 'primary'}"`,
            block.title ? `title="${encodeAttr(block.title)}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `:::cta ${attrs}\n${block.text || ''}\n:::`;
        }
        case 'accordion':
        case 'tabs': {
          const tag = block.type === 'accordion' ? 'accordion' : 'tabs';
          const secs = Array.isArray(block.sections) ? block.sections : [];
          const body = secs.map((s) => `#### ${s.title}\n${s.body}`).join('\n\n');
          return `:::${tag}\n${body}\n:::`;
        }
        case 'file_download': {
          const attrs = [
            `title="${encodeAttr(block.title || 'Download Resource')}"`,
            `url="${encodeAttr(block.url)}"`,
            block.fileSize ? `size="${encodeAttr(block.fileSize)}"` : '',
            block.fileDescription ? `description="${encodeAttr(block.fileDescription)}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `:::download ${attrs}\n:::`;
        }
        case 'footnote': {
          const fid = block.footnoteId || '1';
          return `[^${fid}]: ${block.text || ''}`;
        }
        default:
          return block.text || '';
      }
    })
    .filter((s) => s !== undefined && s !== null)
    .join('\n\n');
}

const KNOWN_DIRECTIVE_KINDS = new Set([
  'image',
  'gallery',
  'video',
  'compare',
  'cta',
  'accordion',
  'tabs',
  'download',
  'callout',
  'tip',
  'note',
  'warning',
  'info',
  'important',
]);

const STANDALONE_IMG_REGEX = /^!\[([^\]]*)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"([^"]*)")?\)$/;
const HEADING_LINE_REGEX = /^(#{1,6})\s+(.+?)(?:\s+<!--\s*align:(left|center|right|justify)\s*-->)?$/;
const ALIGN_HINT_REGEX = /^<!--\s*align:(left|center|right|justify)\s*-->$/;
const DIVIDER_LINE_REGEX = /^(-{3,}|\*{3,}|_{3,})$/;
const FOOTNOTE_LINE_REGEX = /^\[\^([^\]]+)\]:\s*(.+)$/;
const LIST_LINE_REGEX = /^(\s*)([-*+]|\d+\.)\s+/;
const TABLE_SEP_REGEX = /^\|?[\s:-]+\|[\s|:-]*$/;

function findClosingFence(lines: string[], startIdx: number, matcher: (trimmed: string) => boolean): number {
  for (let k = startIdx; k < lines.length; k++) {
    if (matcher(lines[k].trim())) return k;
  }
  return -1;
}

function isBlockStarterAt(lines: string[], idx: number): boolean {
  const raw = lines[idx];
  const t = raw.trim();
  if (!t) return true;
  if (HEADING_LINE_REGEX.test(t)) return true;
  if (ALIGN_HINT_REGEX.test(t)) return true;
  if (DIVIDER_LINE_REGEX.test(t)) return true;
  if (FOOTNOTE_LINE_REGEX.test(t)) return true;
  if (STANDALONE_IMG_REGEX.test(t)) return true;
  if (LIST_LINE_REGEX.test(raw)) return true;
  if (t.startsWith('>')) return true;
  if (t.startsWith('|') && idx + 1 < lines.length && TABLE_SEP_REGEX.test(lines[idx + 1].trim())) {
    return true;
  }
  if (t.startsWith('```') && findClosingFence(lines, idx + 1, (s) => s.startsWith('```')) !== -1) {
    return true;
  }
  if (t.startsWith(':::')) {
    const header = t.slice(3).trim();
    const spaceIdx = header.indexOf(' ');
    const kind = (spaceIdx >= 0 ? header.slice(0, spaceIdx) : header).toLowerCase();
    if (KNOWN_DIRECTIVE_KINDS.has(kind) && findClosingFence(lines, idx + 1, (s) => s === ':::') !== -1) {
      return true;
    }
  }
  return false;
}

export function markdownToBlocks(markdown: string): BlogBlock[] {
  if (!markdown || !markdown.trim()) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlogBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Custom directive blocks :::type ... ::: (only consume when properly closed)
    if (trimmed.startsWith(':::')) {
      const header = trimmed.slice(3).trim();
      const spaceIdx = header.indexOf(' ');
      const kind = (spaceIdx >= 0 ? header.slice(0, spaceIdx) : header).toLowerCase();
      const closingIdx = KNOWN_DIRECTIVE_KINDS.has(kind)
        ? findClosingFence(lines, i + 1, (s) => s === ':::')
        : -1;

      if (closingIdx !== -1) {
        const attrStr = spaceIdx >= 0 ? header.slice(spaceIdx + 1) : '';
        const attrs = parseDirectiveAttrs(attrStr);
        const innerLines = lines.slice(i + 1, closingIdx);
        i = closingIdx + 1;

        if (kind === 'image') {
          blocks.push({
            id: createBlogBlockId('img'),
            type: 'image',
            url: attrs.url || '',
            alt: attrs.alt || '',
            caption: attrs.caption || '',
            credit: attrs.credit || '',
            width: (attrs.width as any) || 'standard',
            aspectRatio: (attrs.aspectRatio as any) || 'auto',
            focalPoint: attrs.focalPoint || '50% 50%',
            align: (attrs.align as any) || 'left',
          });
        } else if (kind === 'gallery') {
          const images: BlogGalleryImage[] = innerLines
            .map((l) => l.trim())
            .filter((l) => l.startsWith('-'))
            .map((l) => {
              const p = parseDirectiveAttrs(l.replace(/^-+\s*/, ''));
              return {
                url: p.url || '',
                alt: p.alt || '',
                caption: p.caption || '',
                credit: p.credit || '',
                focalPoint: p.focalPoint || '50% 50%',
              };
            })
            .filter((img) => img.url);
          blocks.push({
            id: createBlogBlockId('gal'),
            type: 'gallery',
            galleryLayout: attrs.layout === 'masonry' ? 'masonry' : 'grid',
            columns: attrs.columns === '3' ? 3 : 2,
            caption: attrs.caption || '',
            images,
          });
        } else if (kind === 'video') {
          blocks.push({
            id: createBlogBlockId('vid'),
            type: 'video',
            videoUrl: attrs.url || '',
            caption: attrs.caption || '',
          });
        } else if (kind === 'compare') {
          blocks.push({
            id: createBlogBlockId('cmp'),
            type: 'comparison',
            beforeUrl: attrs.before || '',
            afterUrl: attrs.after || '',
            beforeLabel: attrs.beforeLabel || 'Before',
            afterLabel: attrs.afterLabel || 'After',
            caption: attrs.caption || '',
          });
        } else if (kind === 'cta') {
          blocks.push({
            id: createBlogBlockId('cta'),
            type: 'cta',
            title: attrs.title || '',
            buttonLabel: attrs.label || 'Get Started',
            buttonUrl: attrs.url || '/contact',
            ctaStyle: attrs.style === 'outline' ? 'outline' : 'primary',
            text: innerLines.join('\n').trim(),
          });
        } else if (kind === 'accordion' || kind === 'tabs') {
          const sections: { title: string; body: string }[] = [];
          let curTitle = '';
          let curBody: string[] = [];
          for (const l of innerLines) {
            if (l.trim().startsWith('#### ')) {
              if (curTitle) sections.push({ title: curTitle, body: curBody.join('\n').trim() });
              curTitle = l.trim().slice(5).trim();
              curBody = [];
            } else {
              curBody.push(l);
            }
          }
          if (curTitle) sections.push({ title: curTitle, body: curBody.join('\n').trim() });
          blocks.push({
            id: createBlogBlockId(kind === 'accordion' ? 'acc' : 'tab'),
            type: kind === 'accordion' ? 'accordion' : 'tabs',
            sections: sections.length > 0 ? sections : [{ title: 'Item 1', body: innerLines.join('\n').trim() }],
          });
        } else if (kind === 'download') {
          blocks.push({
            id: createBlogBlockId('dl'),
            type: 'file_download',
            title: attrs.title || 'Download File',
            url: attrs.url || '',
            fileSize: attrs.size || '',
            fileDescription: attrs.description || '',
          });
        } else if (
          kind === 'callout' ||
          kind === 'tip' ||
          kind === 'note' ||
          kind === 'warning' ||
          kind === 'info' ||
          kind === 'important'
        ) {
          const variant = (kind === 'callout' ? attrs.variant || 'info' : kind) as BlogCalloutVariant;
          const plainTitle =
            attrs.title || (attrStr && !attrStr.includes('=') ? attrStr.trim() : '');
          blocks.push({
            id: createBlogBlockId('cal'),
            type: 'callout',
            variant,
            title: plainTitle,
            text: innerLines.join('\n').trim(),
          });
        }
        continue;
      }
    }

    // 2. Code blocks ```lang (only consume as fenced block when closed)
    if (trimmed.startsWith('```')) {
      const closingFenceIdx = findClosingFence(lines, i + 1, (s) => s.startsWith('```'));
      if (closingFenceIdx !== -1) {
        const meta = trimmed.slice(3).trim();
        const langMatch = meta.match(/^([^\s]+)/);
        const language = langMatch ? langMatch[1] : 'text';
        const attrs = parseDirectiveAttrs(meta);
        const codeLines = lines.slice(i + 1, closingFenceIdx);
        i = closingFenceIdx + 1;
        blocks.push({
          id: createBlogBlockId('code'),
          type: 'code',
          language,
          filename: attrs.filename || '',
          code: codeLines.join('\n'),
        });
        continue;
      }
    }

    // 3. Divider
    if (DIVIDER_LINE_REGEX.test(trimmed)) {
      blocks.push({ id: createBlogBlockId('div'), type: 'divider' });
      i++;
      continue;
    }

    // 4. Footnote [^id]: text
    const fnMatch = trimmed.match(FOOTNOTE_LINE_REGEX);
    if (fnMatch) {
      blocks.push({
        id: createBlogBlockId('fn'),
        type: 'footnote',
        footnoteId: fnMatch[1],
        text: fnMatch[2],
      });
      i++;
      continue;
    }

    // 5. Headings H1-H6
    const hMatch = trimmed.match(HEADING_LINE_REGEX);
    if (hMatch) {
      const headingText = hMatch[2].replace(/\s+#+\s*$/, '').trim();
      blocks.push({
        id: createBlogBlockId('hd'),
        type: 'heading',
        level: hMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        text: headingText,
        align: (hMatch[3] as any) || 'left',
      });
      i++;
      continue;
    }

    // 6. Standalone Markdown image (supports optional caption title)
    const imgMatch = trimmed.match(STANDALONE_IMG_REGEX);
    if (imgMatch) {
      blocks.push({
        id: createBlogBlockId('img'),
        type: 'image',
        alt: imgMatch[1],
        url: imgMatch[2] || imgMatch[3] || '',
        caption: imgMatch[4] || '',
        width: 'standard',
        aspectRatio: 'auto',
        focalPoint: '50% 50%',
      });
      i++;
      continue;
    }

    // 7. Blockquote or GitHub Callout > [!TIP]
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const firstLine = quoteLines[0] || '';
      const calloutMatch = firstLine.match(/^\[!(TIP|NOTE|WARNING|CAUTION|INFO|IMPORTANT)\]\s*(.*)$/i);
      if (calloutMatch) {
        const rawVar = calloutMatch[1].toLowerCase();
        const normalizedVariant = (rawVar === 'caution' ? 'warning' : rawVar) as BlogCalloutVariant;
        const inlineHeader = calloutMatch[2]?.trim() || '';
        const bodyLines = quoteLines.slice(1);
        let parsedTitle = inlineHeader;
        let parsedBody = bodyLines.join('\n').trim();

        // If author wrote a single-line callout (e.g. `> [!TIP] Always check bleed.`), treat it as the body text
        if (!parsedBody && inlineHeader) {
          parsedTitle = '';
          parsedBody = inlineHeader;
        }

        // If author started the tip body with `**Custom Heading:** rest of message`, promote the bold label as dynamic heading
        if (!parsedTitle && parsedBody) {
          const boldPrefixMatch = parsedBody.match(
            /^(?:\*\*([^*:\n]{2,42}):\*\*|\*\*([^*:\n]{2,42})\*\*:)\s+([\s\S]+)$/
          );
          if (boldPrefixMatch) {
            parsedTitle = (boldPrefixMatch[1] || boldPrefixMatch[2] || '').trim();
            parsedBody = boldPrefixMatch[3].trim();
          }
        }

        blocks.push({
          id: createBlogBlockId('cal'),
          type: 'callout',
          variant: normalizedVariant,
          title: parsedTitle,
          text: parsedBody,
        });
      } else {
        let citation = '';
        const last = quoteLines[quoteLines.length - 1] || '';
        if (last.startsWith('— ') || last.startsWith('-- ')) {
          citation = last.replace(/^(—|--)\s*/, '').trim();
          quoteLines.pop();
        }
        blocks.push({
          id: createBlogBlockId('qt'),
          type: 'blockquote',
          text: quoteLines.join('\n').trim(),
          citation,
        });
      }
      continue;
    }

    // 8. GFM Table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_REGEX.test(lines[i + 1].trim())
    ) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split(/(?<!\\)\|/)
          .map((c) => c.replace(/\\\|/g, '|').trim());
      const headers = parseRow(lines[i]);
      i += 2; // skip header & divider row
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push({
        id: createBlogBlockId('tbl'),
        type: 'table',
        headers,
        rows,
      });
      continue;
    }

    // 9. Lists (checklist, unordered, ordered)
    if (LIST_LINE_REGEX.test(rawLine)) {
      const isOrdered = /^\s*\d+\.\s+/.test(rawLine);
      const isChecklist = /^\s*[-*+]\s+\[[ xX]\]\s+/.test(rawLine);
      const items: string[] = [];
      while (i < lines.length && LIST_LINE_REGEX.test(lines[i])) {
        const cur = lines[i];
        const indent = (cur.match(/^(\s*)/)?.[1].length || 0) >= 2 ? '  ' : '';
        const cleaned = cur.trim().replace(/^([-*+]|\d+\.)\s+/, '');
        items.push(`${indent}${cleaned}`);
        i++;
      }
      blocks.push({
        id: createBlogBlockId('lst'),
        type: 'list',
        listStyle: isChecklist ? 'checklist' : isOrdered ? 'ordered' : 'unordered',
        items,
      });
      continue;
    }

    // 10. Alignment hint + heading/paragraph (never drop non-empty lines)
    let align: 'left' | 'center' | 'right' | 'justify' = 'left';
    const alignHint = trimmed.match(ALIGN_HINT_REGEX);
    if (alignHint) {
      align = alignHint[1] as any;
      i++;
      if (i < lines.length) {
        const nextHeadingMatch = lines[i].trim().match(HEADING_LINE_REGEX);
        if (nextHeadingMatch) {
          blocks.push({
            id: createBlogBlockId('hd'),
            type: 'heading',
            level: nextHeadingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
            text: nextHeadingMatch[2].replace(/\s+#+\s*$/, '').trim(),
            align: (nextHeadingMatch[3] as any) || align,
          });
          i++;
          continue;
        }
      }
    }

    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim()) {
      if (paraLines.length > 0 && isBlockStarterAt(lines, i)) break;
      paraLines.push(lines[i]);
      i++;
      if (i < lines.length && isBlockStarterAt(lines, i)) break;
    }
    if (paraLines.length > 0) {
      blocks.push({
        id: createBlogBlockId('p'),
        type: 'paragraph',
        text: paraLines.join('\n'),
        align,
      });
    } else if (i < lines.length) {
      blocks.push({
        id: createBlogBlockId('p'),
        type: 'paragraph',
        text: lines[i],
        align,
      });
      i++;
    }
  }

  return blocks;
}

export interface CodeToken {
  text: string;
  kind: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'tag';
}

const KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'import',
  'from',
  'export',
  'default',
  'type',
  'interface',
  'async',
  'await',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'case',
  'try',
  'catch',
  'SELECT',
  'FROM',
  'WHERE',
  'CREATE',
  'TABLE',
  'INSERT',
  'INTO',
  'UPDATE',
  'DELETE',
  'true',
  'false',
  'null',
  'undefined',
]);

export function tokenizeCodeLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const regex =
    /(\/\/.*$|--.*$|#(?![0-9a-fA-F]{3,6}\b).*$|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`|<\/?[a-zA-Z0-9-]+|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_][a-zA-Z0-9_]*\b)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: line.slice(lastIdx, match.index), kind: 'plain' });
    }
    const word = match[0];
    let kind: CodeToken['kind'] = 'plain';
    if (word.startsWith('//') || word.startsWith('--') || word.startsWith('#')) {
      kind = 'comment';
    } else if (word.startsWith('"') || word.startsWith("'") || word.startsWith('`')) {
      kind = 'string';
    } else if (word.startsWith('<')) {
      kind = 'tag';
    } else if (/^\d/.test(word)) {
      kind = 'number';
    } else if (KEYWORDS.has(word) || KEYWORDS.has(word.toUpperCase())) {
      kind = 'keyword';
    }
    tokens.push({ text: word, kind });
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < line.length) {
    tokens.push({ text: line.slice(lastIdx), kind: 'plain' });
  }
  return tokens;
}
