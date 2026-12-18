import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../context/DataContext';
import { Link, useRouter } from '../../lib/router';
import { SITE_DOMAIN, updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { getSiteCopy } from '../../lib/siteDefaults';
import { playClick } from '../../lib/soundEffects';
import {
  cleanTextForSpeech,
  formatBlogPublishDateTime,
  isBlogPostPubliclyLive,
  resolveBlogDisplayOptions,
  slugifyBlogText,
} from '../../lib/blogContent';
import {
  MarkdownArticleRenderer,
  extractArticleHeadings,
  resolveArticleBlocks,
  slugifyHeading,
} from '../../components/public/MarkdownArticleRenderer';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { BlogLightbox } from '../../components/public/BlogInteractiveBlocks';
import type { BlogBlock, BlogPost } from '../../types/database';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  List,
  MessageSquare,
  Send,
  Share2,
  User,
  Volume2,
  Pause,
  Square,
  AlignJustify,
  ArrowUp,
  Type,
  Contrast,
  SkipBack,
  SkipForward,
  ListChecks,
  Play,
} from 'lucide-react';

interface ReaderPrefs {
  fontScale: 0 | 1 | 2 | 3; // 15px, 17px, 19px, 21px
  fontMode: 'sans' | 'serif' | 'dyslexic';
  justifyText: boolean;
  surface: 'default' | 'sepia' | 'contrast';
  ttsVoiceURI: string;
  ttsRate: number;
  ttsPitch: number;
}

const DEFAULT_READER_PREFS: ReaderPrefs = {
  fontScale: 1,
  fontMode: 'sans',
  justifyText: false,
  surface: 'default',
  ttsVoiceURI: '',
  ttsRate: 1,
  ttsPitch: 1,
};

const READER_FONT_SIZES = ['text-[15px]', 'text-[17px]', 'text-[19px]', 'text-[21px]'] as const;

const TTS_SPEED_OPTIONS = [
  { value: 0.75, label: '0.75x' },
  { value: 0.9, label: '0.9x' },
  { value: 1, label: '1.0x' },
  { value: 1.15, label: '1.15x' },
  { value: 1.25, label: '1.25x' },
  { value: 1.5, label: '1.5x' },
] as const;

const TTS_PITCH_OPTIONS = [
  { value: 0.85, label: 'Deep Tone' },
  { value: 0.94, label: 'Warm Low' },
  { value: 1, label: 'Natural Tone' },
  { value: 1.12, label: 'Bright Tone' },
  { value: 1.22, label: 'Crisp High' },
] as const;

interface SpeechSection {
  id: string;
  title: string;
  text: string;
  wordCount: number;
}

interface SpeechQueueChunk {
  sectionId: string;
  sectionTitle: string;
  text: string;
}

function blockToSpeechText(block: BlogBlock): string {
  switch (block.type) {
    case 'paragraph':
      return cleanTextForSpeech(block.text);
    case 'list':
      return Array.isArray(block.items)
        ? block.items.map((it) => cleanTextForSpeech(it.replace(/^\[[ xX]\]\s*/, ''))).filter(Boolean).join('. ')
        : '';
    case 'blockquote': {
      const q = cleanTextForSpeech(block.text);
      const cite = cleanTextForSpeech(block.citation);
      return q ? (cite ? `${q}. Quote by ${cite}` : q) : '';
    }
    case 'callout': {
      const head = cleanTextForSpeech(block.title);
      const body = cleanTextForSpeech(block.text);
      return [head, body].filter(Boolean).join('. ');
    }
    case 'table': {
      const headers = Array.isArray(block.headers) ? block.headers.map((h) => cleanTextForSpeech(h)) : [];
      const rows = Array.isArray(block.rows)
        ? block.rows
            .map((r) =>
              r
                .map((cell, ci) => {
                  const val = cleanTextForSpeech(cell);
                  if (!val) return '';
                  return headers[ci] ? `${headers[ci]}: ${val}` : val;
                })
                .filter(Boolean)
                .join(', ')
            )
            .filter(Boolean)
        : [];
      return rows.join('. ');
    }
    case 'accordion':
    case 'tabs':
      return Array.isArray(block.sections)
        ? block.sections
            .map((s) => `${cleanTextForSpeech(s.title)}. ${cleanTextForSpeech(s.body)}`)
            .filter(Boolean)
            .join('. ')
        : '';
    case 'cta':
      return [cleanTextForSpeech(block.title), cleanTextForSpeech(block.text)].filter(Boolean).join('. ');
    case 'image':
      return cleanTextForSpeech(block.caption);
    default:
      return '';
  }
}

function extractSpeakableSections(post: BlogPost): SpeechSection[] {
  const blocks = resolveArticleBlocks(post.content || '', post.content_blocks, post.editor_mode);
  const sections: SpeechSection[] = [];
  const headingSeen = new Map<string, number>();

  let currentId = '__intro__';
  let currentTitle = 'Introduction & Overview';
  const headerIntro = [cleanTextForSpeech(post.title), cleanTextForSpeech(post.subtitle), cleanTextForSpeech(post.excerpt)]
    .filter(Boolean)
    .join('. ');
  let currentPieces: string[] = headerIntro ? [headerIntro] : [];

  const flushSection = () => {
    const joined = currentPieces.filter(Boolean).join('. ').replace(/\.\s*\./g, '.').replace(/\s+/g, ' ').trim();
    if (joined) {
      sections.push({
        id: currentId,
        title: currentTitle,
        text: joined,
        wordCount: joined.split(/\s+/).filter(Boolean).length,
      });
    }
  };

  for (const blk of blocks) {
    if (blk.type === 'heading' && blk.text && (blk.level || 2) <= 3) {
      flushSection();
      const plainHeading = cleanTextForSpeech(blk.text);
      const baseId = slugifyHeading(plainHeading) || 'section';
      const count = headingSeen.get(baseId) || 0;
      headingSeen.set(baseId, count + 1);
      currentId = count === 0 ? baseId : `${baseId}-${count}`;
      currentTitle = plainHeading || `Section ${sections.length + 1}`;
      currentPieces = [plainHeading];
      continue;
    }

    const spoken = blockToSpeechText(blk);
    if (spoken) {
      currentPieces.push(spoken);
    }
  }

  flushSection();

  if (sections.length === 0) {
    const fallbackText = cleanTextForSpeech(post.content || `${post.title}. ${post.excerpt || ''}`);
    if (fallbackText) {
      sections.push({
        id: '__intro__',
        title: post.title || 'Full Article',
        text: fallbackText,
        wordCount: fallbackText.split(/\s+/).filter(Boolean).length,
      });
    }
  }

  return sections;
}

const splitIntoSpeechChunks = (text: string, maxLen = 155): string[] => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const sentences = normalized.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = '';

  const pushWrapped = (segment: string) => {
    const subClauses = segment.split(/(?<=[,;:])\s+/);
    let line = '';
    for (const clause of subClauses) {
      if (clause.length > maxLen) {
        if (line.trim()) {
          chunks.push(line.trim());
          line = '';
        }
        const words = clause.split(' ');
        for (const word of words) {
          if ((line + ' ' + word).trim().length > maxLen && line) {
            chunks.push(line.trim());
            line = word;
          } else {
            line = line ? `${line} ${word}` : word;
          }
        }
        continue;
      }
      if ((line + ' ' + clause).trim().length > maxLen && line) {
        chunks.push(line.trim());
        line = clause;
      } else {
        line = line ? `${line} ${clause}` : clause;
      }
    }
    if (line.trim()) chunks.push(line.trim());
  };

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = '';
      }
      pushWrapped(sentence);
      continue;
    }
    if ((current + ' ' + sentence).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
};

const formatFullDate = (raw?: string, includeTime = false): string => {
  if (!raw) return 'Recently published';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Recently published';
  if (includeTime) {
    return formatBlogPublishDateTime(raw, true);
  }
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const BlogPostDetailPage: React.FC = () => {
  const { search, params, navigate } = useRouter();
  const {
    profile,
    blogPosts,
    blogComments,
    bookmarkedPostIds,
    toggleBlogBookmark,
    trackBlogPostView,
    ensureBlogPostHydrated,
    submitBlogComment,
    siteSettings,
    cookieConsent,
    isAdmin,
    isLoading,
  } = useData();
  const siteCopy = getSiteCopy(siteSettings);

  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [coverLightboxOpen, setCoverLightboxOpen] = useState(false);

  // Accessibility & Reading Comfort State
  const [readerPrefs, setReaderPrefs] = useState<ReaderPrefs>(() => {
    try {
      const saved = localStorage.getItem('as_blog_reader_prefs');
      if (saved) return { ...DEFAULT_READER_PREFS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_READER_PREFS;
  });
  const [ttsStatus, setTtsStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ttsProgress, setTtsProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [selectedSpeechIds, setSelectedSpeechIds] = useState<string[]>([]);
  const [sectionsPanelOpen, setSectionsPanelOpen] = useState(false);
  const [currentSpeechSection, setCurrentSpeechSection] = useState<{ id: string; title: string } | null>(null);
  const [a11yAnnouncement, setA11yAnnouncement] = useState('');
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Comment Form State
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentEmail, setCommentEmail] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentHp, setCommentHp] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const trackedViewSlugRef = useRef<string>('');
  const hydratedAttemptRef = useRef<Set<string>>(new Set());
  const ttsSessionRef = useRef<number>(0);
  const ttsQueueRef = useRef<SpeechQueueChunk[]>([]);
  const ttsChunkIndexRef = useRef<number>(0);
  const ttsPausedRef = useRef<boolean>(false);
  const ttsDirtyWhilePausedRef = useRef<boolean>(false);
  const ttsKeepAliveTimerRef = useRef<number | null>(null);
  const ttsWatchdogTimerRef = useRef<number | null>(null);
  const ttsNextChunkTimerRef = useRef<number | null>(null);

  const clearTtsTimers = () => {
    if (ttsKeepAliveTimerRef.current !== null) {
      window.clearInterval(ttsKeepAliveTimerRef.current);
      ttsKeepAliveTimerRef.current = null;
    }
    if (ttsWatchdogTimerRef.current !== null) {
      window.clearTimeout(ttsWatchdogTimerRef.current);
      ttsWatchdogTimerRef.current = null;
    }
    if (ttsNextChunkTimerRef.current !== null) {
      window.clearTimeout(ttsNextChunkTimerRef.current);
      ttsNextChunkTimerRef.current = null;
    }
  };

  const slug = (params.slug || '').trim().toLowerCase();
  const isPreviewMode = useMemo(() => {
    const sp = new URLSearchParams(search || '');
    return isAdmin && sp.get('preview') === '1';
  }, [search, isAdmin]);

  useEffect(() => {
    setMobileTocOpen(false);
    setActiveHeadingId('');
    setSectionsPanelOpen(false);
    setCurrentSpeechSection(null);
    ttsSessionRef.current += 1;
    ttsQueueRef.current = [];
    ttsChunkIndexRef.current = 0;
    ttsPausedRef.current = false;
    ttsDirtyWhilePausedRef.current = false;
    clearTtsTimers();
    setTtsProgress({ current: 0, total: 0 });
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsStatus('idle');
  }, [slug]);

  useEffect(() => {
    try {
      localStorage.setItem('as_blog_reader_prefs', JSON.stringify(readerPrefs));
    } catch {}
  }, [readerPrefs]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    const refreshVoices = () => {
      const raw = synth.getVoices() || [];
      const seen = new Set<string>();
      const unique = raw.filter((v) => {
        if (!v.voiceURI || seen.has(v.voiceURI)) return false;
        seen.add(v.voiceURI);
        return true;
      });
      unique.sort((a, b) => {
        const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
        const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        const aNatural = /(natural|neural|google|microsoft|samantha|daniel|aria|jenny)/i.test(a.name) ? 0 : 1;
        const bNatural = /(natural|neural|google|microsoft|samantha|daniel|aria|jenny)/i.test(b.name) ? 0 : 1;
        if (aNatural !== bNatural) return aNatural - bNatural;
        return a.name.localeCompare(b.name);
      });
      setAvailableVoices(unique);
    };

    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      ttsSessionRef.current += 1;
      clearTtsTimers();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const livePosts = useMemo(
    () =>
      (blogPosts || [])
        .filter((p) => isBlogPostPubliclyLive(p))
        .sort((a, b) => {
          const da = new Date(a.published_at || a.created_at || 0).getTime();
          const db = new Date(b.published_at || b.created_at || 0).getTime();
          if (da !== db) return db - da;
          return (a.sort_order ?? 0) - (b.sort_order ?? 0);
        }),
    [blogPosts]
  );

  // Match active post by slug or admin preview
  const post: BlogPost | null = useMemo(() => {
    const pool = isPreviewMode ? blogPosts || [] : livePosts;
    return pool.find((p) => (p.slug || '').toLowerCase() === slug) || null;
  }, [blogPosts, livePosts, slug, isPreviewMode]);

  // Automatic redirect when a slug was renamed and exists in previous_slugs
  useEffect(() => {
    if (post || !slug) return;
    const pool = isPreviewMode ? blogPosts || [] : livePosts;
    const matchedByOldSlug = pool.find((p) =>
      (p.previous_slugs || []).some((oldS) => oldS.toLowerCase() === slug)
    );
    if (matchedByOldSlug) {
      navigate(`/blog/${matchedByOldSlug.slug}${isPreviewMode ? '?preview=1' : ''}`);
    }
  }, [post, slug, blogPosts, livePosts, isPreviewMode, navigate]);

  // Track view count once per live article view
  useEffect(() => {
    if (!post || !isBlogPostPubliclyLive(post)) return;
    if (trackedViewSlugRef.current === post.id) return;
    trackedViewSlugRef.current = post.id;
    trackBlogPostView(post.id);
  }, [post, trackBlogPostView]);

  // Self-heal if cached/partial post lacks markdown & content_blocks or post not yet in memory
  useEffect(() => {
    if (!slug) return;
    const hasBody =
      Boolean((post?.content || '').trim()) ||
      (Array.isArray(post?.content_blocks) && post.content_blocks.length > 0);
    if (post && hasBody) return;
    if (!post && isLoading) return;
    const attemptKey = post?.id || slug;
    if (hydratedAttemptRef.current.has(attemptKey)) return;
    hydratedAttemptRef.current.add(attemptKey);
    void ensureBlogPostHydrated({ id: post?.id, slug: post?.slug || slug });
  }, [post, slug, isLoading, ensureBlogPostHydrated]);

  const headings = useMemo(
    () => (post ? extractArticleHeadings(post.content, post.content_blocks, post.editor_mode) : []),
    [post]
  );

  const speechSections = useMemo(
    () => (post ? extractSpeakableSections(post) : []),
    [post]
  );

  useEffect(() => {
    if (speechSections.length === 0) {
      setSelectedSpeechIds([]);
      return;
    }
    setSelectedSpeechIds(speechSections.map((s) => s.id));
  }, [post?.id, speechSections.length]);

  // Active TOC Heading Highlight via IntersectionObserver
  useEffect(() => {
    if (headings.length < 2 || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHeadingId(entry.target.id);
          }
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0.1 }
    );
    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [headings]);

  // Previous / Next neighbor posts
  const { prevPost, nextPost } = useMemo(() => {
    if (!post) return { prevPost: null, nextPost: null };
    const idx = livePosts.findIndex((p) => p.id === post.id);
    if (idx === -1) return { prevPost: null, nextPost: null };
    return {
      nextPost: idx > 0 ? livePosts[idx - 1] : null,
      prevPost: idx < livePosts.length - 1 ? livePosts[idx + 1] : null,
    };
  }, [post, livePosts]);

  // Related articles scored by category match + overlapping tags
  const relatedPosts = useMemo(() => {
    if (!post) return [];
    const postTags = new Set((post.tags || []).map((t) => t.toLowerCase()));
    return livePosts
      .filter((p) => p.id !== post.id)
      .map((candidate) => {
        let score = 0;
        if (candidate.category === post.category) score += 3;
        for (const t of candidate.tags || []) {
          if (postTags.has(t.toLowerCase())) score += 2;
        }
        return { candidate, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => entry.candidate);
  }, [post, livePosts]);

  const approvedComments = useMemo(() => {
    if (!post) return [];
    return (blogComments || [])
      .filter((c) => c.post_id === post.id && c.approved)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [blogComments, post]);

  useEffect(() => {
    if (!post) return;
    const canonicalUrl = post.canonical_url || `${SITE_DOMAIN}/blog/${post.slug}`;
    updateSEO({
      title: post.seo_title || `${post.title} — Anil Shrestha Blog`,
      description: post.seo_description || post.excerpt,
      canonicalUrl,
      ogType: 'article',
      ogImage: post.og_image_url || post.cover_image_url || undefined,
      noindex: !isBlogPostPubliclyLive(post),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          alternativeHeadline: post.subtitle || undefined,
          description: post.excerpt,
          image: post.cover_image_url || undefined,
          author: {
            '@type': 'Person',
            name: post.author_name || 'Anil Shrestha',
            url: `${SITE_DOMAIN}/blog/author/${slugifyBlogText(post.author_slug || post.author_name || 'anil-shrestha', 'author')}`,
          },
          datePublished: post.published_at || post.created_at,
          dateModified: post.updated_at || post.published_at || post.created_at,
          wordCount: post.word_count || undefined,
          mainEntityOfPage: canonicalUrl,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_DOMAIN },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_DOMAIN}/blog` },
            {
              '@type': 'ListItem',
              position: 3,
              name: post.category,
              item: `${SITE_DOMAIN}/blog/category/${post.category_slug || slugifyBlogText(post.category)}`,
            },
            { '@type': 'ListItem', position: 4, name: post.title, item: canonicalUrl },
          ],
        },
      ],
    });
    trackEvent('page_view', { page_path: `/blog/${post.slug}` }, cookieConsent.analytics);
  }, [post, cookieConsent.analytics]);

  const handleCopyShare = async () => {
    playClick();
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.share && post) {
      try {
        await navigator.share({
          title: post.social_title || post.title,
          text: post.social_description || post.excerpt,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    if (url) {
      await navigator.clipboard?.writeText(url).catch(() => {});
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleCopyDirectUrl = async () => {
    playClick();
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (url) {
      await navigator.clipboard?.writeText(url).catch(() => {});
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    if (!commentAuthor.trim() || !commentBody.trim()) {
      setCommentFeedback({ type: 'error', message: 'Please enter your name and comment.' });
      return;
    }
    setCommentSubmitting(true);
    setCommentFeedback(null);
    try {
      const res = await submitBlogComment({
        post_id: post.id,
        author_name: commentAuthor.trim(),
        author_email: commentEmail.trim() || undefined,
        body: commentBody.trim(),
        _hp: commentHp,
      });
      if (res.success) {
        setCommentAuthor('');
        setCommentEmail('');
        setCommentBody('');
        setCommentHp('');
        setCommentFeedback({
          type: 'success',
          message: 'Thank you! Your comment has been submitted for moderation.',
        });
      } else {
        setCommentFeedback({ type: 'error', message: res.error || 'Could not submit comment.' });
      }
    } finally {
      setCommentSubmitting(false);
    }
  };

  if (isLoading && !post) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6 text-left">
        <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{siteCopy.empty_loading_text}</p>
        <div className="h-10 w-3/4 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
        <div className="aspect-[16/9] rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-[70vh] py-16 px-4 sm:px-6 lg:px-8 max-w-2xl mx-auto flex items-center justify-center text-center">
        <SpotlightCard className="p-8 sm:p-10 space-y-4 w-full">
          <BookOpen className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">Article Not Found</h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            This post may be an unpublished draft, scheduled for later, or moved to another address.
          </p>
          <Link
            to="/blog"
            onClick={() => playClick()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Blog</span>
          </Link>
        </SpotlightCard>
      </div>
    );
  }

  const displayOpts = resolveBlogDisplayOptions(post);
  const authorSlug = slugifyBlogText(post.author_slug || post.author_name || 'anil-shrestha', 'author');
  const categorySlug = post.category_slug || slugifyBlogText(post.category || 'general', 'general');
  const publishedDateStr = formatFullDate(post.published_at || post.created_at, displayOpts.show_publish_time);
  const updatedDateStr = post.updated_at ? formatFullDate(post.updated_at, false) : null;
  const showUpdated = Boolean(
    displayOpts.show_updated_date &&
      updatedDateStr &&
      updatedDateStr !== formatFullDate(post.published_at || post.created_at, false)
  );
  const shareUrl = typeof window !== 'undefined' ? window.location.href : `${SITE_DOMAIN}/blog/${post.slug}`;
  const shareTitle = encodeURIComponent(post.social_title || post.title);
  const encodedShareUrl = encodeURIComponent(shareUrl);
  const isSaved = bookmarkedPostIds.includes(post.id);
  const showTocBlock = displayOpts.show_toc && headings.length > 1;
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const buildSpeechQueue = (sectionIdsToUse: string[]): SpeechQueueChunk[] => {
    const picked = new Set(sectionIdsToUse);
    const queue: SpeechQueueChunk[] = [];
    for (const sec of speechSections) {
      if (!picked.has(sec.id)) continue;
      const chunks = splitIntoSpeechChunks(sec.text, 155);
      for (const c of chunks) {
        queue.push({
          sectionId: sec.id,
          sectionTitle: sec.title,
          text: c,
        });
      }
    }
    return queue;
  };

  const ensureKeepAliveRunning = (sessionId: number) => {
    if (ttsKeepAliveTimerRef.current !== null) return;
    const isMobileBrowser =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobileBrowser) return;

    ttsKeepAliveTimerRef.current = window.setInterval(() => {
      if (ttsSessionRef.current !== sessionId || ttsPausedRef.current) return;
      const synth = window.speechSynthesis;
      if (synth.speaking && !synth.paused) {
        try {
          synth.pause();
          synth.resume();
        } catch {}
      }
    }, 9000);
  };

  const speakChunkAt = (
    index: number,
    sessionId: number,
    overrides?: Partial<Pick<ReaderPrefs, 'ttsRate' | 'ttsPitch' | 'ttsVoiceURI'>>
  ) => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;
    const queue = ttsQueueRef.current;

    if (ttsWatchdogTimerRef.current !== null) {
      window.clearTimeout(ttsWatchdogTimerRef.current);
      ttsWatchdogTimerRef.current = null;
    }
    if (ttsNextChunkTimerRef.current !== null) {
      window.clearTimeout(ttsNextChunkTimerRef.current);
      ttsNextChunkTimerRef.current = null;
    }

    if (index >= queue.length) {
      if (ttsSessionRef.current === sessionId) {
        clearTtsTimers();
        ttsPausedRef.current = false;
        ttsChunkIndexRef.current = 0;
        setTtsStatus('idle');
        setCurrentSpeechSection(null);
        setTtsProgress({ current: 0, total: queue.length });
        setA11yAnnouncement('Finished reading selected sections.');
      }
      return;
    }

    const item = queue[index];
    ttsChunkIndexRef.current = index;
    setTtsProgress({ current: index + 1, total: queue.length });
    setCurrentSpeechSection({ id: item.sectionId, title: item.sectionTitle });

    const effectiveRate = overrides?.ttsRate ?? readerPrefs.ttsRate;
    const effectivePitch = overrides?.ttsPitch ?? readerPrefs.ttsPitch;
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.rate = effectiveRate;
    utterance.pitch = effectivePitch;

    const desiredVoiceURI = overrides?.ttsVoiceURI ?? readerPrefs.ttsVoiceURI;
    if (desiredVoiceURI) {
      const voicePool = availableVoices.length > 0 ? availableVoices : synth.getVoices();
      const matchedVoice = voicePool.find((v) => v.voiceURI === desiredVoiceURI);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang;
      }
    }

    let settled = false;
    const scheduleNext = (delayMs = 45) => {
      if (settled || ttsSessionRef.current !== sessionId) return;
      settled = true;
      if (ttsWatchdogTimerRef.current !== null) {
        window.clearTimeout(ttsWatchdogTimerRef.current);
        ttsWatchdogTimerRef.current = null;
      }
      ttsNextChunkTimerRef.current = window.setTimeout(() => {
        if (ttsSessionRef.current !== sessionId) return;
        speakChunkAt(index + 1, sessionId, overrides);
      }, delayMs);
    };

    utterance.onend = () => scheduleNext(45);
    utterance.onerror = (ev) => {
      if (ttsSessionRef.current !== sessionId) return;
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      scheduleNext(80);
    };

    const watchdogDelay = Math.max(
      9500,
      Math.min(28000, Math.round((item.text.length / Math.max(0.65, effectiveRate)) * 125))
    );
    const armWatchdog = (ms: number) => {
      ttsWatchdogTimerRef.current = window.setTimeout(() => {
        if (settled || ttsSessionRef.current !== sessionId) return;
        if (ttsPausedRef.current) {
          armWatchdog(4000);
          return;
        }
        if (!synth.speaking && !synth.pending) {
          scheduleNext(40);
        } else {
          armWatchdog(3500);
        }
      }, ms);
    };
    armWatchdog(watchdogDelay);

    ensureKeepAliveRunning(sessionId);
    synth.speak(utterance);
  };

  const startQueuePlayback = (queue: SpeechQueueChunk[], startIndex = 0, announcement = 'Reading selected sections aloud.') => {
    if (!speechSupported || queue.length === 0) return;
    const synth = window.speechSynthesis;
    clearTtsTimers();
    const sessionId = ++ttsSessionRef.current;
    synth.cancel();
    ttsQueueRef.current = queue;
    ttsChunkIndexRef.current = startIndex;
    ttsPausedRef.current = false;
    ttsDirtyWhilePausedRef.current = false;
    setTtsStatus('playing');
    setA11yAnnouncement(announcement);
    window.setTimeout(() => {
      if (ttsSessionRef.current === sessionId) {
        speakChunkAt(startIndex, sessionId);
      }
    }, 50);
  };

  const handleToggleTts = () => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;
    if (ttsStatus === 'playing') {
      ttsPausedRef.current = true;
      synth.pause();
      setTtsStatus('paused');
      setA11yAnnouncement('Article audio paused.');
      return;
    }
    if (ttsStatus === 'paused') {
      ttsPausedRef.current = false;
      if (ttsDirtyWhilePausedRef.current && ttsQueueRef.current.length > 0) {
        ttsDirtyWhilePausedRef.current = false;
        const sessionId = ++ttsSessionRef.current;
        synth.cancel();
        setTtsStatus('playing');
        window.setTimeout(() => {
          if (ttsSessionRef.current === sessionId) {
            speakChunkAt(ttsChunkIndexRef.current, sessionId);
          }
        }, 50);
        setA11yAnnouncement('Article audio resumed with updated settings.');
        return;
      }
      synth.resume();
      setTtsStatus('playing');
      setA11yAnnouncement('Article audio resumed.');
      return;
    }

    const activeIds =
      selectedSpeechIds.length > 0 ? selectedSpeechIds : speechSections.map((s) => s.id);
    if (selectedSpeechIds.length === 0) {
      setSelectedSpeechIds(activeIds);
    }
    const queue = buildSpeechQueue(activeIds);
    if (queue.length === 0) return;
    startQueuePlayback(queue, 0, 'Reading selected sections aloud.');
  };

  const handlePlayFromSection = (sectionId: string) => {
    if (!speechSupported) return;
    let nextIds = selectedSpeechIds;
    if (!nextIds.includes(sectionId)) {
      const pickedSet = new Set([...nextIds, sectionId]);
      nextIds = speechSections.filter((s) => pickedSet.has(s.id)).map((s) => s.id);
      setSelectedSpeechIds(nextIds);
    }
    const queue = buildSpeechQueue(nextIds);
    const startIdx = queue.findIndex((q) => q.sectionId === sectionId);
    if (queue.length === 0) return;
    const targetSec = speechSections.find((s) => s.id === sectionId);
    startQueuePlayback(
      queue,
      startIdx >= 0 ? startIdx : 0,
      `Playing from ${targetSec?.title || 'selected section'}.`
    );
  };

  const handleSkipSection = (delta: -1 | 1) => {
    if (!speechSupported || ttsQueueRef.current.length === 0) return;
    const queue = ttsQueueRef.current;
    const currentId = currentSpeechSection?.id || queue[ttsChunkIndexRef.current]?.sectionId;
    const orderedIds = Array.from(new Set(queue.map((q) => q.sectionId)));
    const curSecPos = orderedIds.indexOf(currentId || '');
    const targetSecPos = Math.max(0, Math.min(orderedIds.length - 1, curSecPos + delta));
    const targetSecId = orderedIds[targetSecPos];
    const targetIdx = queue.findIndex((q) => q.sectionId === targetSecId);
    if (targetIdx >= 0) {
      startQueuePlayback(queue, targetIdx, `Skipped to ${queue[targetIdx].sectionTitle}.`);
    }
  };

  const handleToggleSpeechSection = (sectionId: string) => {
    setSelectedSpeechIds((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(sectionId)) {
        nextSet.delete(sectionId);
      } else {
        nextSet.add(sectionId);
      }
      return speechSections.filter((s) => nextSet.has(s.id)).map((s) => s.id);
    });
  };

  const updateTtsOption = (
    patch: Partial<Pick<ReaderPrefs, 'ttsRate' | 'ttsPitch' | 'ttsVoiceURI'>>,
    announcement: string
  ) => {
    const nextPrefs = {
      ttsRate: patch.ttsRate ?? readerPrefs.ttsRate,
      ttsPitch: patch.ttsPitch ?? readerPrefs.ttsPitch,
      ttsVoiceURI: patch.ttsVoiceURI ?? readerPrefs.ttsVoiceURI,
    };
    setReaderPrefs((p) => ({ ...p, ...patch }));
    setA11yAnnouncement(announcement);

    if (!speechSupported) return;
    if (ttsStatus === 'playing' && ttsQueueRef.current.length > 0) {
      clearTtsTimers();
      const sessionId = ++ttsSessionRef.current;
      window.speechSynthesis.cancel();
      window.setTimeout(() => {
        if (ttsSessionRef.current === sessionId) {
          speakChunkAt(ttsChunkIndexRef.current, sessionId, nextPrefs);
        }
      }, 50);
    } else if (ttsStatus === 'paused') {
      ttsDirtyWhilePausedRef.current = true;
    }
  };

  const handleStopTts = () => {
    if (!speechSupported) return;
    ttsSessionRef.current += 1;
    clearTtsTimers();
    ttsPausedRef.current = false;
    ttsChunkIndexRef.current = 0;
    ttsDirtyWhilePausedRef.current = false;
    window.speechSynthesis.cancel();
    setTtsStatus('idle');
    setCurrentSpeechSection(null);
    setTtsProgress({ current: 0, total: 0 });
    setA11yAnnouncement('Stopped article audio.');
  };

  const readerSurfaceClass =
    readerPrefs.surface === 'sepia'
      ? 'reader-surface-sepia bg-[#faf3e3] text-[#241c13] border-[#e2d3b5]'
      : readerPrefs.surface === 'contrast'
      ? 'reader-surface-contrast bg-white dark:bg-black text-black dark:text-white border-black dark:border-zinc-200'
      : 'bg-white dark:bg-[#18181b] border-zinc-200/90 dark:border-white/10';

  const readerFontClass =
    readerPrefs.fontMode === 'serif'
      ? 'font-serif'
      : readerPrefs.fontMode === 'dyslexic'
      ? 'tracking-[0.025em] [word-spacing:0.08em]'
      : '';

  return (
    <article
      className="min-h-screen py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto text-left text-zinc-950 dark:text-zinc-100 min-w-0"
    >
      <a
        href="#article-main-body"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to article content
      </a>
      <span className="sr-only" aria-live="polite">
        {a11yAnnouncement}
      </span>

      {/* Admin Draft/Scheduled Preview Banner */}
      {isPreviewMode && !isBlogPostPubliclyLive(post) && (
        <div className="mb-6 p-3.5 rounded-xl border border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <span className="font-semibold">
            Admin Preview Mode — This article ({post.status || 'draft'}) is currently hidden from public visitors.
          </span>
          <Link
            to={`/admin/blog/${post.id}`}
            className="font-bold underline hover:text-blue-600 dark:hover:text-sky-400"
          >
            Back to Editor
          </Link>
        </div>
      )}

      {/* Breadcrumb & Share Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
          <Link
            to="/blog"
            onClick={() => playClick()}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 font-sans font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Blog</span>
          </Link>
          <span>/</span>
          <Link
            to={`/blog/category/${categorySlug}`}
            className="hover:text-blue-600 dark:hover:text-sky-400 font-semibold"
          >
            {post.category}
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {displayOpts.show_bookmark && (
            <button
              type="button"
              onClick={() => toggleBlogBookmark(post.id)}
              className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500/40 text-blue-600 dark:text-sky-400'
                  : 'bg-white dark:bg-[#18181b] border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:border-blue-500/40'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          )}

          {displayOpts.show_share && (
            <button
              type="button"
              onClick={handleCopyShare}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                  <span>Share</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Article Header */}
      <header className="max-w-3xl space-y-4 mb-8 sm:mb-10">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-zinc-500 dark:text-zinc-400">
          <Link
            to={`/blog/category/${categorySlug}`}
            className="font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 hover:underline"
          >
            {post.category}
          </Link>
          {displayOpts.show_published_date && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {publishedDateStr}
              </span>
            </>
          )}
          {showUpdated && (
            <>
              <span>·</span>
              <span>Updated {updatedDateStr}</span>
            </>
          )}
          {displayOpts.show_read_time && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {post.reading_time || 3} min read
              </span>
            </>
          )}
          {displayOpts.show_views && typeof post.views_count === 'number' && post.views_count > 0 && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Eye className="w-3.5 h-3.5" />
                {post.views_count} views
              </span>
            </>
          )}
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-[1.15]">
          {post.title}
        </h1>

        {displayOpts.show_excerpt && post.subtitle && (
          <p className="text-lg sm:text-xl font-medium text-zinc-700 dark:text-zinc-200 leading-snug">
            {post.subtitle}
          </p>
        )}

        {displayOpts.show_excerpt && post.excerpt && (
          <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">{post.excerpt}</p>
        )}

        {displayOpts.show_author && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={`/blog/author/${authorSlug}`}
              className="inline-flex items-center gap-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
            >
              {post.author_avatar_url || profile.profile_image_url ? (
                <img
                  src={post.author_avatar_url || profile.profile_image_url}
                  alt={post.author_name || 'Anil Shrestha'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-zinc-200 dark:border-white/15"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-blue-600/10 text-blue-600 dark:text-sky-400 flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </span>
              )}
              <span>By {post.author_name || 'Anil Shrestha'}</span>
            </Link>
          </div>
        )}
      </header>

      {/* Featured Cover Image with Focal Point & Lightbox */}
      {displayOpts.show_cover_image && post.cover_image_url && (
        <figure className="mb-8 sm:mb-12 space-y-2">
          <div
            onClick={() => setCoverLightboxOpen(true)}
            className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 aspect-[16/9] max-h-[540px] w-full cursor-zoom-in group"
          >
            <img
              src={post.cover_image_url}
              alt={post.alt_text || post.title}
              referrerPolicy="no-referrer"
              style={{ objectPosition: post.cover_focal_point || '50% 50%' }}
              className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-500"
            />
          </div>
          {(post.cover_image_caption || post.cover_image_credit) && (
            <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 px-1">
              <span>{post.cover_image_caption}</span>
              {post.cover_image_credit && (
                <span className="font-mono text-[11px]">{post.cover_image_credit}</span>
              )}
            </figcaption>
          )}
        </figure>
      )}

      {/* Main Content + Table of Contents Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Mobile Collapsible TOC */}
        {showTocBlock && (
          <div className="lg:hidden rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                playClick();
                setMobileTocOpen((prev) => !prev);
              }}
              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 cursor-pointer"
              aria-expanded={mobileTocOpen}
            >
              <span className="inline-flex items-center gap-2">
                <List className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                In This Article ({headings.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileTocOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileTocOpen && (
              <nav className="px-4 pb-4 pt-1 border-t border-zinc-100 dark:border-white/10 space-y-1.5">
                {headings.map((h) => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    onClick={() => setMobileTocOpen(false)}
                    className={`block py-1.5 text-xs hover:text-blue-600 dark:hover:text-sky-400 transition-colors ${
                      h.level === 3
                        ? 'pl-4 text-zinc-500 dark:text-zinc-400'
                        : 'font-semibold text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            )}
          </div>
        )}

        {/* Article Body Column */}
        <div className={showTocBlock ? 'lg:col-span-8 min-w-0 space-y-5' : 'lg:col-span-10 lg:col-start-2 min-w-0 space-y-5'}>
          {/* Accessibility & Reading Comfort Toolbar */}
          <div
            role="region"
            aria-label="Reading accessibility controls"
            className="rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {speechSupported && (
                  <div className="flex flex-wrap items-center gap-1.5 pr-2 mr-1 border-r border-zinc-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        handleToggleTts();
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        ttsStatus === 'playing'
                          ? 'bg-blue-600 text-white'
                          : 'bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-200'
                      }`}
                      aria-label={ttsStatus === 'playing' ? 'Pause audio reading' : 'Listen to article'}
                    >
                      {ttsStatus === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{ttsStatus === 'playing' ? 'Pause' : ttsStatus === 'paused' ? 'Resume' : 'Listen'}</span>
                    </button>

                    {ttsStatus !== 'idle' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSkipSection(-1)}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center cursor-pointer"
                          title="Previous section"
                          aria-label="Previous audio section"
                        >
                          <SkipBack className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSkipSection(1)}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center cursor-pointer"
                          title="Next section"
                          aria-label="Next audio section"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleStopTts}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                          aria-label="Stop reading aloud"
                          title="Stop audio"
                        >
                          <Square className="w-3 h-3 fill-current" />
                        </button>
                      </>
                    )}

                    {speechSections.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={sectionsPanelOpen}
                        onClick={() => {
                          playClick();
                          setSectionsPanelOpen((o) => !o);
                        }}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                          sectionsPanelOpen || selectedSpeechIds.length < speechSections.length
                            ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-200 dark:border-sky-500/30 text-blue-700 dark:text-sky-300'
                            : 'bg-zinc-100 dark:bg-white/5 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/10'
                        }`}
                        title="Choose which article sections to hear"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        <span className="tabular-nums">
                          Sections ({selectedSpeechIds.length}/{speechSections.length})
                        </span>
                      </button>
                    )}

                    <select
                      aria-label="Reading voice"
                      title="Choose reading voice"
                      value={readerPrefs.ttsVoiceURI}
                      onChange={(e) => {
                        const val = e.target.value;
                        const picked = availableVoices.find((v) => v.voiceURI === val);
                        updateTtsOption(
                          { ttsVoiceURI: val },
                          picked ? `Voice changed to ${picked.name}.` : 'Switched to default voice.'
                        );
                      }}
                      className="min-h-[34px] max-w-[160px] px-2 py-1 rounded-lg bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate cursor-pointer"
                    >
                      <option value="">Default Voice</option>
                      {availableVoices.map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>
                          {voice.name} ({voice.lang})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Voice tone"
                      title="Choose vocal tone"
                      value={readerPrefs.ttsPitch}
                      onChange={(e) => {
                        const pitchVal = Number(e.target.value);
                        const label = TTS_PITCH_OPTIONS.find((o) => o.value === pitchVal)?.label || 'Natural Tone';
                        updateTtsOption({ ttsPitch: pitchVal }, `Voice tone set to ${label}.`);
                      }}
                      className="min-h-[34px] px-1.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      {TTS_PITCH_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Audio playback speed"
                      title="Playback speed"
                      value={readerPrefs.ttsRate}
                      onChange={(e) => {
                        const nextRate = Number(e.target.value);
                        updateTtsOption({ ttsRate: nextRate }, `Playback speed set to ${nextRate}x.`);
                      }}
                      className="min-h-[34px] px-1.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      {TTS_SPEED_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Font Size Stepper */}
                <div className="inline-flex items-center gap-1 pr-2 mr-1 border-r border-zinc-200 dark:border-white/10">
                  <button
                    type="button"
                    disabled={readerPrefs.fontScale === 0}
                    onClick={() => {
                      setReaderPrefs((p) => ({
                        ...p,
                        fontScale: Math.max(0, p.fontScale - 1) as 0 | 1 | 2 | 3,
                      }));
                      setA11yAnnouncement('Decreased reading text size.');
                    }}
                    className="min-h-[34px] min-w-[34px] px-2 rounded-lg bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 font-bold disabled:opacity-35 cursor-pointer"
                    aria-label="Decrease text size"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    disabled={readerPrefs.fontScale === 3}
                    onClick={() => {
                      setReaderPrefs((p) => ({
                        ...p,
                        fontScale: Math.min(3, p.fontScale + 1) as 0 | 1 | 2 | 3,
                      }));
                      setA11yAnnouncement('Increased reading text size.');
                    }}
                    className="min-h-[34px] min-w-[34px] px-2 rounded-lg bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 font-bold disabled:opacity-35 cursor-pointer"
                    aria-label="Increase text size"
                  >
                    A+
                  </button>
                </div>

                {/* Font / Dyslexia Friendly Spacing */}
                <button
                  type="button"
                  onClick={() => {
                    const order: ReaderPrefs['fontMode'][] = ['sans', 'serif', 'dyslexic'];
                    const next = order[(order.indexOf(readerPrefs.fontMode) + 1) % order.length];
                    setReaderPrefs((p) => ({ ...p, fontMode: next }));
                    setA11yAnnouncement(`Switched reading font to ${next}.`);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                    readerPrefs.fontMode !== 'sans'
                      ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-200 dark:border-sky-500/30 text-blue-700 dark:text-sky-300'
                      : 'bg-zinc-100 dark:bg-white/5 border-transparent text-zinc-700 dark:text-zinc-300'
                  }`}
                  title="Cycle typeface: Clean Sans, Editorial Serif, or Dyslexia-Friendly Spacing"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>
                    {readerPrefs.fontMode === 'serif'
                      ? 'Serif'
                      : readerPrefs.fontMode === 'dyslexic'
                      ? 'Wide Spacing'
                      : 'Sans'}
                  </span>
                </button>

                {/* Justify Text Toggle */}
                <button
                  type="button"
                  aria-pressed={readerPrefs.justifyText}
                  onClick={() => {
                    setReaderPrefs((p) => ({ ...p, justifyText: !p.justifyText }));
                    setA11yAnnouncement(
                      !readerPrefs.justifyText ? 'Justified paragraph alignment enabled.' : 'Default paragraph alignment restored.'
                    );
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                    readerPrefs.justifyText
                      ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-200 dark:border-sky-500/30 text-blue-700 dark:text-sky-300'
                      : 'bg-zinc-100 dark:bg-white/5 border-transparent text-zinc-700 dark:text-zinc-300'
                  }`}
                  title="Toggle paragraph justify alignment"
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                  <span>Justify</span>
                </button>
              </div>

              {/* Explicit 3-Mode Reading Contrast & Paper Surface Picker */}
              <div
                className="inline-flex items-center rounded-lg bg-zinc-100 dark:bg-white/5 p-0.5 border border-zinc-200 dark:border-white/10"
                role="group"
                aria-label="Reading contrast surface"
              >
                {([
                  { key: 'default', label: 'Default' },
                  { key: 'sepia', label: 'Warm' },
                  { key: 'contrast', label: 'High Contrast' },
                ] as const).map((mode) => {
                  const active = readerPrefs.surface === mode.key;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setReaderPrefs((p) => ({ ...p, surface: mode.key }));
                        setA11yAnnouncement(`Switched reading surface to ${mode.label}.`);
                      }}
                      className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        active
                          ? mode.key === 'sepia'
                            ? 'bg-[#faf3e3] text-[#2c2015] border border-[#d6c29b] shadow-xs'
                            : mode.key === 'contrast'
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-xs'
                            : 'bg-white dark:bg-[#27272a] text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {mode.key === 'contrast' && <Contrast className="w-3 h-3" />}
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Speech Progress Bar */}
            {speechSupported && ttsStatus !== 'idle' && ttsProgress.total > 0 && (
              <div className="pt-2 border-t border-zinc-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-block w-2 h-2 rounded-full bg-blue-600 dark:bg-sky-400 animate-pulse shrink-0" />
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                    {ttsStatus === 'paused' ? 'Paused: ' : 'Speaking: '}
                    {currentSpeechSection?.title || 'Article'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-24 h-1.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 dark:bg-sky-400 transition-all duration-200"
                      style={{
                        width: `${Math.min(100, Math.round((ttsProgress.current / ttsProgress.total) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {ttsProgress.current}/{ttsProgress.total}
                  </span>
                </div>
              </div>
            )}

            {/* Expandable Section Picker for Speech Playback */}
            {speechSupported && sectionsPanelOpen && speechSections.length > 0 && (
              <div
                role="region"
                aria-label="Select sections to listen"
                className="pt-2.5 border-t border-zinc-200/80 dark:border-white/10 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-zinc-600 dark:text-zinc-400">
                    Choose Sections to Listen ({selectedSpeechIds.length} of {speechSections.length} selected)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedSpeechIds(speechSections.map((s) => s.id))}
                      className="px-2 py-1 rounded bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSpeechIds([])}
                      className="px-2 py-1 rounded bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={selectedSpeechIds.length === 0}
                      onClick={() => {
                        const queue = buildSpeechQueue(selectedSpeechIds);
                        startQueuePlayback(queue, 0, 'Playing selected article sections.');
                      }}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Play Selected</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {speechSections.map((sec, idx) => {
                    const checked = selectedSpeechIds.includes(sec.id);
                    const isActiveSpeaking =
                      ttsStatus !== 'idle' && currentSpeechSection?.id === sec.id;
                    return (
                      <div
                        key={sec.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                          isActiveSpeaking
                            ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-300 dark:border-sky-500/40'
                            : checked
                            ? 'bg-zinc-50 dark:bg-white/[0.03] border-zinc-200 dark:border-white/10'
                            : 'bg-transparent border-zinc-200/60 dark:border-white/5 opacity-70'
                        }`}
                      >
                        <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleSpeechSection(sec.id)}
                            className="w-4 h-4 rounded accent-blue-600 shrink-0 cursor-pointer"
                          />
                          <span className="font-mono text-[10px] text-zinc-400 tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {sec.title}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handlePlayFromSection(sec.id)}
                          title={`Play from "${sec.title}"`}
                          aria-label={`Play from ${sec.title}`}
                          className="min-h-[28px] px-2 py-1 rounded text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:bg-blue-100/70 dark:hover:bg-sky-500/20 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span className="hidden sm:inline">Play</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            id="article-main-body"
            className={`border rounded-2xl p-5 sm:p-8 lg:p-10 shadow-xs min-w-0 transition-colors ${readerSurfaceClass} ${readerFontClass} ${READER_FONT_SIZES[readerPrefs.fontScale]}`}
          >
            <MarkdownArticleRenderer
              content={post.content}
              blocks={post.content_blocks}
              editorMode={post.editor_mode}
              justifyParagraphs={readerPrefs.justifyText}
              articleContext={{
                title: post.title,
                category: post.category,
                tags: post.tags,
              }}
            />

            {/* Clickable Tags + Social Share Row */}
            {((displayOpts.show_tags && post.tags && post.tags.length > 0) || displayOpts.show_share) && (
              <div className="mt-10 pt-6 border-t border-zinc-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {displayOpts.show_tags && post.tags && post.tags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="uppercase tracking-wider text-zinc-400 mr-1">Tags:</span>
                    {post.tags.map((tag) => (
                      <Link
                        key={tag}
                        to={`/blog/tag/${slugifyBlogText(tag, 'tag')}`}
                        onClick={() => playClick()}
                        className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/10 hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div />
                )}

                {displayOpts.show_share && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <a
                      href={`https://twitter.com/intent/tweet?text=${shareTitle}&url=${encodedShareUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 font-semibold text-zinc-600 dark:text-zinc-300"
                    >
                      X
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedShareUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 font-semibold text-zinc-600 dark:text-zinc-300"
                    >
                      LinkedIn
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodedShareUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 font-semibold text-zinc-600 dark:text-zinc-300"
                    >
                      Facebook
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyDirectUrl}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 font-semibold text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Author Bio Box */}
          {displayOpts.show_author_bio && (
            <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 p-6 flex flex-col sm:flex-row sm:items-center gap-5">
              {post.author_avatar_url || profile.profile_image_url ? (
                <img
                  src={post.author_avatar_url || profile.profile_image_url}
                  alt={post.author_name || 'Anil Shrestha'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-zinc-200 dark:border-white/15 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-blue-600/10 text-blue-600 dark:text-sky-400 flex items-center justify-center font-bold text-lg shrink-0">
                  {(post.author_name || 'AS').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="space-y-1.5 flex-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-sky-400 font-semibold">
                  Written by
                </p>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  {post.author_name || 'Anil Shrestha'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {post.author_bio ||
                    profile.short_bio ||
                    'Multidisciplinary graphic designer and UI/UX specialist crafting clean visual identities and interfaces.'}
                </p>
                <Link
                  to={`/blog/author/${authorSlug}`}
                  onClick={() => playClick()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline pt-1"
                >
                  <span>All articles by {post.author_name || 'Anil Shrestha'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Previous / Next Article Navigation */}
          {displayOpts.show_related && (prevPost || nextPost) && (
            <nav
              aria-label="Previous and Next articles"
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {prevPost ? (
                <Link
                  to={`/blog/${prevPost.slug}`}
                  onClick={() => playClick()}
                  className="p-4 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 transition-colors space-y-1 group"
                >
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1">
                    <ArrowLeft className="w-3 h-3" />
                    Previous Article
                  </span>
                  <p className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 line-clamp-1">
                    {prevPost.title}
                  </p>
                </Link>
              ) : (
                <div />
              )}

              {nextPost && (
                <Link
                  to={`/blog/${nextPost.slug}`}
                  onClick={() => playClick()}
                  className="p-4 rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 hover:border-blue-500/40 transition-colors space-y-1 sm:text-right group"
                >
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1">
                    Next Article
                    <ArrowRight className="w-3 h-3" />
                  </span>
                  <p className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 line-clamp-1">
                    {nextPost.title}
                  </p>
                </Link>
              )}
            </nav>
          )}

          {/* Reader Comments Section */}
          {post.comments_enabled !== false && (
            <section className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-white/10 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Reader Discussion ({approvedComments.length})</span>
                </h2>
              </div>

              {approvedComments.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Be the first to share a note or question on this article.
                </p>
              ) : (
                <div className="space-y-4">
                  {approvedComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-zinc-900 dark:text-white">{c.author_name}</span>
                        <span className="font-mono text-[11px] text-zinc-400">
                          {formatFullDate(c.created_at)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                        {c.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCommentSubmit} className="space-y-3 pt-4 border-t border-zinc-100 dark:border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Leave a Comment
                </h3>
                {commentFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                      commentFeedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {commentFeedback.type === 'success' ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{commentFeedback.message}</span>
                  </div>
                )}

                {/* Honeypot */}
                <input
                  type="text"
                  value={commentHp}
                  onChange={(e) => setCommentHp(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    placeholder="Your Name *"
                    className="px-3.5 py-2.5 text-xs bg-zinc-50 dark:bg-[#121214] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={commentEmail}
                    onChange={(e) => setCommentEmail(e.target.value)}
                    placeholder="Email (optional, never published)"
                    className="px-3.5 py-2.5 text-xs bg-zinc-50 dark:bg-[#121214] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share feedback or ask a question about this guide..."
                  className="w-full px-3.5 py-2.5 text-xs bg-zinc-50 dark:bg-[#121214] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={commentSubmitting}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{commentSubmitting ? 'Submitting...' : 'Post Comment'}</span>
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>

        {/* Desktop Sticky TOC Sidebar */}
        {showTocBlock && (
          <aside className="hidden lg:block lg:col-span-4 sticky top-24">
            <div className="rounded-2xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/10 pb-3">
                <List className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Table of Contents</span>
              </div>
              <nav className="space-y-1.5" aria-label="Article sections">
                {headings.map((h) => {
                  const isActive = activeHeadingId === h.id;
                  return (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      className={`block py-1 text-xs leading-snug transition-colors ${
                        h.level === 3 ? 'pl-3.5' : 'font-semibold'
                      } ${
                        isActive
                          ? 'text-blue-600 dark:text-sky-400'
                          : h.level === 3
                          ? 'text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-sky-400'
                          : 'text-zinc-700 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-sky-400'
                      }`}
                    >
                      {h.text}
                    </a>
                  );
                })}
              </nav>
            </div>
          </aside>
        )}
      </div>

      {/* Related Articles */}
      {displayOpts.show_related && relatedPosts.length > 0 && (
        <section className="mt-14 sm:mt-16 pt-10 border-t border-zinc-200 dark:border-white/10 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
                Continue Reading
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white mt-1">
                Related Articles
              </h2>
            </div>
            <Link
              to="/blog"
              onClick={() => playClick()}
              className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>All Posts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {relatedPosts.map((rel) => {
              const relOpts = resolveBlogDisplayOptions(rel);
              return (
                <SpotlightCard key={rel.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      <span className="text-blue-600 dark:text-sky-400 font-semibold uppercase">
                        {rel.category}
                      </span>
                      {relOpts.show_read_time && (
                        <span className="tabular-nums">{rel.reading_time || 3} min</span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white leading-snug">
                      <Link
                        to={`/blog/${rel.slug}`}
                        onClick={() => playClick()}
                        className="hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                      >
                        {rel.title}
                      </Link>
                    </h3>
                    {relOpts.show_excerpt && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{rel.excerpt}</p>
                    )}
                  </div>
                  <Link
                    to={`/blog/${rel.slug}`}
                    onClick={() => playClick()}
                    className="text-xs font-bold text-blue-600 dark:text-sky-400 inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Read Article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      )}

      {/* Cover Image Lightbox */}
      {coverLightboxOpen && post.cover_image_url && (
        <BlogLightbox
          images={[
            {
              url: post.cover_image_url,
              alt: post.alt_text || post.title,
              caption: post.cover_image_caption,
              credit: post.cover_image_credit,
            },
          ]}
          initialIndex={0}
          onClose={() => setCoverLightboxOpen(false)}
        />
      )}

      {/* Floating Back to Top Button for Long Reads */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top of article"
          className="fixed bottom-5 right-5 z-40 min-h-[44px] px-3.5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-lg border border-zinc-700 dark:border-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </article>
  );
};
