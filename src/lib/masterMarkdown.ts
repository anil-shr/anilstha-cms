import type { BlogDisplayOptions, BlogPost, BlogPostStatus } from '../types/database';
import {
  DEFAULT_BLOG_DISPLAY_OPTIONS,
  calculateBlogMetrics,
  markdownToBlocks,
  resolveBlogDisplayOptions,
  slugifyBlogText,
} from './blogContent';

export interface ParsedMasterMarkdownResult {
  postPatch: Partial<BlogPost>;
  warnings: string[];
  parsedFrontmatterKeys: string[];
}

function unquoteYamlValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n');
  }
  return trimmed;
}

function parseYamlArrayInline(raw: string): string[] {
  const inner = raw.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!inner) return [];
  const items: string[] = [];
  let buf = '';
  let quote: string | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if ((ch === '"' || ch === "'") && inner[i - 1] !== '\\') {
      if (quote === ch) quote = null;
      else if (!quote) quote = ch;
      continue;
    }
    if (ch === ',' && !quote) {
      const val = unquoteYamlValue(buf);
      if (val) items.push(val);
      buf = '';
      continue;
    }
    buf += ch;
  }
  const last = unquoteYamlValue(buf);
  if (last) items.push(last);
  return items;
}

function parseBooleanValue(val: string): boolean | undefined {
  const lower = val.trim().toLowerCase();
  if (['true', 'yes', '1', 'on'].includes(lower)) return true;
  if (['false', 'no', '0', 'off'].includes(lower)) return false;
  return undefined;
}

/**
 * Parses a Master Markdown document containing YAML frontmatter (metadata, tags,
 * cover/OG image links, SEO fields, display toggles) and rich structured body markdown.
 */
export function parseMasterMarkdown(rawInput: string): ParsedMasterMarkdownResult {
  const warnings: string[] = [];
  const parsedFrontmatterKeys: string[] = [];
  const normalized = (rawInput || '').replace(/\r\n/g, '\n').trim();

  // Strip outer ```markdown ... ``` wrapper if user pasted straight from an AI chat bubble
  let clean = normalized;
  const outerFenceMatch = clean.match(/^```(?:markdown|md|yaml)?\n([\s\S]*?)\n```$/i);
  if (outerFenceMatch) {
    clean = outerFenceMatch[1].trim();
  }

  let frontmatterBlock = '';
  let bodyMarkdown = clean;

  if (clean.startsWith('---\n')) {
    const closingIdx = clean.indexOf('\n---', 4);
    if (closingIdx !== -1) {
      frontmatterBlock = clean.slice(4, closingIdx).trim();
      bodyMarkdown = clean.slice(closingIdx + 4).replace(/^\n+/, '').trim();
    } else {
      warnings.push('Frontmatter opening "---" was found without a closing "---". Body parsed as markdown.');
    }
  }

  const meta: Record<string, string | string[]> = {};
  const displayOptions: Partial<BlogDisplayOptions> = {};
  let activeNestedSection: '' | 'display_options' = '';
  let activeListKey = '';

  if (frontmatterBlock) {
    const lines = frontmatterBlock.split('\n');
    for (const rawLine of lines) {
      if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;

      // Indented list item (e.g. "  - Typography")
      const listItemMatch = rawLine.match(/^\s+-\s+(.+)$/);
      if (listItemMatch && activeListKey) {
        const val = unquoteYamlValue(listItemMatch[1]);
        const prev = meta[activeListKey];
        if (Array.isArray(prev)) prev.push(val);
        else meta[activeListKey] = [val];
        continue;
      }

      // Indented nested key under display_options:
      const nestedMatch = rawLine.match(/^\s{2,}([a-zA-Z0-9_]+):\s*(.*)$/);
      if (nestedMatch && activeNestedSection === 'display_options') {
        const subKey = nestedMatch[1].trim() as keyof BlogDisplayOptions;
        const subVal = parseBooleanValue(nestedMatch[2]);
        if (subVal !== undefined && subKey in DEFAULT_BLOG_DISPLAY_OPTIONS) {
          displayOptions[subKey] = subVal;
          parsedFrontmatterKeys.push(`display_options.${subKey}`);
        }
        continue;
      }

      // Top-level key: value
      const kvMatch = rawLine.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (!kvMatch) continue;
      const key = kvMatch[1].trim().toLowerCase().replace(/-/g, '_');
      const rawVal = kvMatch[2].trim();

      activeNestedSection = '';
      activeListKey = '';

      if (key === 'display_options' && !rawVal) {
        activeNestedSection = 'display_options';
        continue;
      }
      if (!rawVal) {
        activeListKey = key;
        meta[key] = [];
        parsedFrontmatterKeys.push(key);
        continue;
      }
      if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
        meta[key] = parseYamlArrayInline(rawVal);
      } else {
        meta[key] = unquoteYamlValue(rawVal);
      }
      parsedFrontmatterKeys.push(key);
    }
  }

  const str = (k: string, ...aliases: string[]): string | undefined => {
    for (const candidate of [k, ...aliases]) {
      const val = meta[candidate];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return undefined;
  };

  const rawTags = meta.tags || meta.keywords || meta.topics;
  const tags: string[] = Array.isArray(rawTags)
    ? rawTags.map((t) => t.trim()).filter(Boolean)
    : typeof rawTags === 'string'
    ? rawTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  // Fallback title from first H1 in body if frontmatter omitted title
  let title = str('title', 'headline');
  if (!title) {
    const h1Match = bodyMarkdown.match(/^#\s+(.+)$/m);
    if (h1Match) {
      title = h1Match[1].trim();
      // Remove duplicate leading H1 from body if we promoted it to the article title
      bodyMarkdown = bodyMarkdown.replace(h1Match[0], '').trim();
    }
  }

  // Fallback excerpt from first paragraph if missing
  let excerpt = str('excerpt', 'summary', 'description');
  if (!excerpt) {
    const firstPara = bodyMarkdown
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith('#') && !p.startsWith('![') && !p.startsWith('>') && !p.startsWith('```'));
    if (firstPara) {
      excerpt = firstPara.replace(/[*_`~]/g, '').slice(0, 175).trim();
    }
  }

  // Fallback cover image from first markdown image if missing
  let coverImageUrl = str('cover_image_url', 'cover_image', 'cover', 'image', 'featured_image', 'thumbnail');
  let altText = str('alt_text', 'cover_alt', 'image_alt');
  if (!coverImageUrl) {
    const imgMatch = bodyMarkdown.match(/!\[([^\]]*)\]\((https?:\/\/[^\s")]+)(?:\s+"([^"]*)")?\)/i);
    if (imgMatch) {
      coverImageUrl = imgMatch[2];
      if (!altText && imgMatch[1]) altText = imgMatch[1].trim();
    }
  }

  const category = str('category', 'section') || 'Tips & Tricks';
  const rawStatus = (str('status') || '').toLowerCase();
  const status: BlogPostStatus =
    rawStatus === 'published' || rawStatus === 'draft' || rawStatus === 'scheduled' || rawStatus === 'archived'
      ? rawStatus
      : 'draft';

  const featured = parseBooleanValue(str('featured') || '') ?? false;
  const commentsEnabled = parseBooleanValue(str('comments_enabled', 'comments') || '') ?? true;
  const parsedReadingTime = Number(str('reading_time', 'read_time') || 0);

  const blocks = markdownToBlocks(bodyMarkdown);
  const metrics = calculateBlogMetrics(bodyMarkdown, blocks, 'markdown');

  const postPatch: Partial<BlogPost> = {
    title: title || '',
    subtitle: str('subtitle', 'subhead', 'tagline') || '',
    slug: str('slug') ? slugifyBlogText(str('slug')!) : title ? slugifyBlogText(title) : '',
    excerpt: excerpt || '',
    content: bodyMarkdown,
    content_blocks: blocks,
    editor_mode: 'markdown',
    category,
    category_slug: slugifyBlogText(category, 'general'),
    tags,
    cover_image_url: coverImageUrl || '',
    cover_image_caption: str('cover_image_caption', 'cover_caption') || '',
    cover_image_credit: str('cover_image_credit', 'cover_credit') || '',
    alt_text: altText || '',
    author_name: str('author_name', 'author') || 'Anil Shrestha',
    author_bio: str('author_bio') || '',
    author_avatar_url: str('author_avatar_url', 'author_avatar') || '',
    seo_title: str('seo_title', 'meta_title') || title || '',
    seo_description: str('seo_description', 'meta_description') || excerpt || '',
    canonical_url: str('canonical_url', 'canonical') || '',
    og_image_url: str('og_image_url', 'og_image') || coverImageUrl || '',
    social_title: str('social_title') || '',
    social_description: str('social_description') || '',
    status,
    published: status === 'published',
    featured,
    comments_enabled: commentsEnabled,
    reading_time: parsedReadingTime > 0 ? Math.round(parsedReadingTime) : metrics.readingTime,
    word_count: metrics.wordCount,
    published_at: str('published_at', 'date') || undefined,
    scheduled_at: str('scheduled_at') || undefined,
    display_options:
      Object.keys(displayOptions).length > 0
        ? { ...DEFAULT_BLOG_DISPLAY_OPTIONS, ...displayOptions }
        : undefined,
  };

  if (!postPatch.title) {
    warnings.push('No title was found in frontmatter or H1 heading.');
  }
  if (!bodyMarkdown) {
    warnings.push('Markdown body is empty.');
  }

  return { postPatch, warnings, parsedFrontmatterKeys };
}

/**
 * Exports any BlogPost into a clean, reusable Master Markdown string with full YAML frontmatter.
 */
export function exportMasterMarkdown(post: Partial<BlogPost>): string {
  const opts = resolveBlogDisplayOptions(post);
  const esc = (v?: string) => JSON.stringify(String(v || '').trim());
  const tagsList = (post.tags || []).map((t) => JSON.stringify(t)).join(', ');

  const frontmatter = [
    '---',
    `title: ${esc(post.title)}`,
    `subtitle: ${esc(post.subtitle)}`,
    `slug: ${esc(post.slug)}`,
    `excerpt: ${esc(post.excerpt)}`,
    `category: ${esc(post.category || 'Tips & Tricks')}`,
    `tags: [${tagsList}]`,
    `status: ${esc(post.status || (post.published ? 'published' : 'draft'))}`,
    `featured: ${post.featured ? 'true' : 'false'}`,
    `author_name: ${esc(post.author_name || 'Anil Shrestha')}`,
    `author_bio: ${esc(post.author_bio)}`,
    `reading_time: ${post.reading_time || 4}`,
    `cover_image_url: ${esc(post.cover_image_url)}`,
    `cover_image_caption: ${esc(post.cover_image_caption)}`,
    `cover_image_credit: ${esc(post.cover_image_credit)}`,
    `alt_text: ${esc(post.alt_text)}`,
    `seo_title: ${esc(post.seo_title || post.title)}`,
    `seo_description: ${esc(post.seo_description || post.excerpt)}`,
    `canonical_url: ${esc(post.canonical_url)}`,
    `og_image_url: ${esc(post.og_image_url || post.cover_image_url)}`,
    `comments_enabled: ${post.comments_enabled !== false ? 'true' : 'false'}`,
    ...(post.published_at ? [`published_at: ${esc(post.published_at)}`] : []),
    'display_options:',
    `  show_read_time: ${opts.show_read_time}`,
    `  show_published_date: ${opts.show_published_date}`,
    `  show_publish_time: ${opts.show_publish_time}`,
    `  show_updated_date: ${opts.show_updated_date}`,
    `  show_author: ${opts.show_author}`,
    `  show_author_bio: ${opts.show_author_bio}`,
    `  show_views: ${opts.show_views}`,
    `  show_toc: ${opts.show_toc}`,
    `  show_tags: ${opts.show_tags}`,
    `  show_share: ${opts.show_share}`,
    `  show_bookmark: ${opts.show_bookmark}`,
    `  show_excerpt: ${opts.show_excerpt}`,
    `  show_cover_image: ${opts.show_cover_image}`,
    `  show_related: ${opts.show_related}`,
    '---',
  ].join('\n');

  return `${frontmatter}\n\n${(post.content || '').trim()}\n`;
}

export interface MasterPromptInputs {
  topic: string;
  category?: string;
  audience?: string;
  coverImageUrl?: string;
  inlineImageUrls?: string;
  tone?: string;
  wordCount?: string;
}

/**
 * Generates a copy-paste-ready AI Master Prompt tailored to this blog CMS's exact
 * YAML frontmatter, rich markdown blocks, dynamic callouts, and embedded image links.
 */
export function buildBlogMasterPrompt(inputs: MasterPromptInputs): string {
  const topic = inputs.topic.trim() || '[INSERT YOUR ARTICLE TOPIC HERE]';
  const category = inputs.category?.trim() || 'Tips & Tricks';
  const audience = inputs.audience?.trim() || 'designers, founders, developers, and curious readers';
  const tone = inputs.tone?.trim() || 'practical, clear, editorial, and human (zero fluff)';
  const wordCount = inputs.wordCount?.trim() || '1,000–1,400 words';
  const coverUrl = inputs.coverImageUrl?.trim() || 'https://YOUR-DIRECT-IMAGE-URL.com/cover.jpg';
  const inlineImgs = inputs.inlineImageUrls?.trim()
    ? inputs.inlineImageUrls
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((u, idx) => `  - Image ${idx + 1}: ${u}`)
        .join('\n')
    : '  - Insert real direct HTTPS image links where visually helpful using: ![Descriptive alt text](https://direct-image-url.com/photo.jpg "Optional concise caption")';

  return `You are a senior editorial writer and technical content strategist preparing a publish-ready article for Anil Shrestha's portfolio CMS.

Return ONE complete Master Markdown document enclosed cleanly inside a single markdown code block — with NO intro text or commentary outside the code block.

=== ARTICLE BRIEF ===
- Topic: ${topic}
- Category: ${category}
- Target audience: ${audience}
- Tone & voice: ${tone}
- Target length: ${wordCount}
- Cover image URL: ${coverUrl}
- Embedded inline image URLs to weave naturally into relevant sections:
${inlineImgs}

=== REQUIRED MASTER FRONTMATTER (KEEP EXACT KEYS) ===
Start the document with this exact YAML frontmatter block between --- lines:

---
title: "Compelling, natural title (45–65 chars)"
subtitle: "Crisp one-sentence value proposition"
slug: "lowercase-hyphenated-seo-slug"
excerpt: "2 concise sentences summarizing key takeaways (120–160 chars)"
category: "${category}"
tags: ["Tag One", "Tag Two", "Tag Three", "Tag Four", "Tag Five"]
status: "draft"
featured: false
author_name: "Anil Shrestha"
author_bio: "Multidisciplinary Graphic Designer & UI/UX Specialist crafting brand systems, digital interfaces, and print precision."
reading_time: 5
cover_image_url: "${coverUrl}"
cover_image_caption: "Short caption describing the hero visual"
cover_image_credit: "Photo / Illustration credit if applicable"
alt_text: "Accessible descriptive alt text for the cover image"
seo_title: "Search-optimized title (<= 60 chars)"
seo_description: "Meta description with clear reader benefit (140–155 chars)"
canonical_url: ""
og_image_url: "${coverUrl}"
comments_enabled: true
display_options:
  show_read_time: true
  show_published_date: true
  show_publish_time: false
  show_updated_date: true
  show_author: true
  show_author_bio: true
  show_views: true
  show_toc: true
  show_tags: true
  show_share: true
  show_bookmark: true
  show_excerpt: true
  show_cover_image: true
  show_related: true
---

=== STRICT MARKDOWN STRUCTURE & FORMATTING RULES ===
1. Do NOT repeat the article title as an H1 inside the body — the CMS renders the frontmatter title as H1.
2. Open with a short 2–3 sentence hook paragraph (no heading above it) so the Audio Reader plays a clean Intro section.
3. Organize the body with clear H2 (##) and H3 (###) headings so the Table of Contents and Audio Section Selector work smoothly.
4. Keep paragraphs scannable (2–4 sentences each). Mix bullet lists, numbered steps, and checklists (- [x] / - [ ]).
5. Embed images cleanly on their own line with descriptive alt text AND an optional caption in quotes:
   ![Descriptive alt text](https://direct-image-url.com/image.jpg "Concise image caption")
   Link helpful resources inline using standard markdown: [Resource Name](https://example.com).
6. Use dynamic callouts WITHOUT hardcoding generic titles like "Design Tip" — use descriptive contextual titles matching the specific content, OR leave the title blank so the CMS detects it automatically:
   > [!TIP] Specific Actionable Title
   > Practical insight tailored to this exact topic.

   > [!NOTE] Context Note
   > Helpful clarification or background detail.

   > [!WARNING] Watch Out For This
   > Common mistake and how to avoid it.

   > [!IMPORTANT] Must-Do Step
   > Essential checklist item or prerequisite.
7. Include at least ONE clean comparison/reference Markdown table (| Column | Column |).
8. Include a fenced code block (if relevant to tech/CSS/workflow) with language tag.
9. Include a memorable blockquote (> "Quote text" — Attribution) if it adds editorial value.
10. Close with a crisp "## Key Takeaways" checklist and a "## Final Thoughts" short wrap-up.`;
}
