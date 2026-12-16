import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Profile,
  Project,
  Service,
  Skill,
  Experience,
  SocialLink,
  SiteSettings,
  MediaItem,
  ContactMessage,
  AuthUser,
  CookiePreferences,
  ActivityLogEntry,
  DatabaseSnapshot,
  Testimonial,
  BlogPost,
  BlogCategory,
  BlogTag,
  BlogPostTag,
  BlogMediaItem,
  BlogRevision,
  BlogComment,
} from '../types/database';
import {
  getSupabaseClient,
  getSupabaseCredentials,
  saveSupabaseCredentials,
  testSupabaseConnection,
} from '../lib/supabase';
import { applySiteFavicon } from '../lib/seo';
import {
  DEFAULT_BLOG_CATEGORIES,
  calculateBlogMetrics,
  isBlogPostPubliclyLive,
  markdownToBlocks,
  sanitizeSvgMarkup,
  slugifyBlogText,
} from '../lib/blogContent';

interface DataContextType {
  profile: Profile;
  projects: Project[];
  services: Service[];
  skills: Skill[];
  experience: Experience[];
  socialLinks: SocialLink[];
  media: MediaItem[];
  siteSettings: SiteSettings;
  contactMessages: ContactMessage[];
  testimonials: Testimonial[];
  blogPosts: BlogPost[];
  blogCategories: BlogCategory[];
  blogTags: BlogTag[];
  blogPostTags: BlogPostTag[];
  blogMedia: BlogMediaItem[];
  blogRevisions: BlogRevision[];
  blogComments: BlogComment[];
  bookmarkedPostIds: string[];
  isLoading: boolean;
  isAuthChecking: boolean;
  isCloudConnected: boolean;
  lastSyncError: string | null;
  clearSyncError: () => void;
  authError: string | null;
  clearAuthError: () => void;
  user: AuthUser | null;
  isAdmin: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (profile: Profile) => Promise<boolean>;
  saveProject: (project: Project) => Promise<boolean>;
  deleteProject: (id: string) => Promise<boolean>;
  toggleProjectPublish: (id: string) => Promise<boolean>;
  toggleProjectFeature: (id: string) => Promise<boolean>;
  reorderProjects: (newOrder: Project[]) => Promise<boolean>;
  saveService: (service: Service) => Promise<boolean>;
  deleteService: (id: string) => Promise<boolean>;
  reorderServices: (newOrder: Service[]) => Promise<boolean>;
  saveSkill: (skill: Skill) => Promise<boolean>;
  deleteSkill: (id: string) => Promise<boolean>;
  reorderSkills: (newOrder: Skill[]) => Promise<boolean>;
  saveExperience: (exp: Experience) => Promise<boolean>;
  deleteExperience: (id: string) => Promise<boolean>;
  reorderExperience: (newOrder: Experience[]) => Promise<boolean>;
  saveSocialLinks: (links: SocialLink[]) => Promise<boolean>;
  reorderSocialLinks: (newOrder: SocialLink[]) => Promise<boolean>;
  saveTestimonial: (testi: Testimonial) => Promise<boolean>;
  deleteTestimonial: (id: string) => Promise<boolean>;
  toggleTestimonialPublish: (id: string) => Promise<boolean>;
  toggleTestimonialFeatured: (id: string) => Promise<boolean>;
  reorderTestimonials: (newOrder: Testimonial[]) => Promise<boolean>;
  saveBlogPost: (post: BlogPost, opts?: { createRevision?: boolean; revisionNote?: string }) => Promise<boolean>;
  duplicateBlogPost: (id: string) => Promise<BlogPost | null>;
  deleteBlogPost: (id: string, permanent?: boolean) => Promise<boolean>;
  restoreBlogPost: (id: string, status?: 'draft' | 'published') => Promise<boolean>;
  bulkBlogAction: (
    ids: string[],
    action: 'publish' | 'unpublish' | 'draft' | 'archive' | 'trash' | 'restore' | 'delete'
  ) => Promise<boolean>;
  toggleBlogPostPublish: (id: string) => Promise<boolean>;
  toggleBlogPostFeature: (id: string) => Promise<boolean>;
  reorderBlogPosts: (newOrder: BlogPost[]) => Promise<boolean>;
  saveBlogCategory: (category: BlogCategory) => Promise<boolean>;
  deleteBlogCategory: (id: string) => Promise<boolean>;
  saveBlogTag: (tag: BlogTag) => Promise<boolean>;
  deleteBlogTag: (id: string) => Promise<boolean>;
  uploadBlogMediaFile: (
    file: File,
    opts?: { folder?: string; caption?: string; credit?: string; alt_text?: string; focal_point?: string }
  ) => Promise<{ success: boolean; item?: BlogMediaItem; error?: string }>;
  saveBlogMediaItem: (item: BlogMediaItem) => Promise<boolean>;
  deleteBlogMediaItem: (id: string) => Promise<boolean>;
  restoreBlogRevision: (revisionId: string) => Promise<BlogPost | null>;
  submitBlogComment: (input: {
    post_id: string;
    author_name: string;
    author_email?: string;
    body: string;
    _hp?: string;
  }) => Promise<{ success: boolean; comment?: BlogComment; error?: string }>;
  moderateBlogComment: (id: string, approved: boolean) => Promise<boolean>;
  deleteBlogComment: (id: string) => Promise<boolean>;
  toggleBlogBookmark: (postId: string) => Promise<boolean>;
  trackBlogPostView: (postId: string) => Promise<void>;
  ensureBlogPostHydrated: (slugOrId: { id?: string; slug?: string }) => Promise<BlogPost | null>;
  addMediaItem: (item: MediaItem) => Promise<boolean>;
  deleteMediaItem: (id: string) => Promise<boolean>;
  uploadMediaFile: (file: File) => Promise<{ success: boolean; item?: MediaItem; error?: string }>;
  updateSiteSettings: (settings: SiteSettings) => Promise<boolean>;
  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'status' | 'created_at'>) => Promise<{ success: boolean; error?: string }>;
  updateMessageStatus: (id: string, status: ContactMessage['status']) => Promise<boolean>;
  deleteContactMessage: (id: string) => Promise<boolean>;
  cookieConsent: CookiePreferences;
  saveCookieConsent: (prefs: Partial<CookiePreferences>) => void;
  // Activity Logging & Accountability
  activityLogs: ActivityLogEntry[];
  addActivityLog: (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => void;
  clearActivityLogs: () => void;
  // Manual Database Snapshot Backup & Restore
  createDatabaseSnapshot: () => DatabaseSnapshot;
  restoreDatabaseSnapshot: (snapshot: DatabaseSnapshot) => Promise<{ success: boolean; message: string }>;
  // Supabase Global Sync methods
  refreshData: () => Promise<void>;
  pushAllToSupabase: () => Promise<{ success: boolean; message: string }>;
  pullFromSupabase: () => Promise<{ success: boolean; message: string }>;
  refreshInquiries: () => Promise<ContactMessage[]>;
  syncAllWithSupabase: () => Promise<{ success: boolean; message: string }>;
  configureSupabase: (url: string, key: string) => Promise<{ success: boolean; message: string }>;
  autoUpdateSupabaseSchema: (opts?: {
    accessToken?: string;
    dbUrl?: string;
    pushAfter?: boolean;
  }) => Promise<{
    success: boolean;
    message: string;
    method?: string;
    tables?: Record<string, { ok: boolean; count: number | null; error?: string }>;
    pushResult?: { success: boolean; message: string };
  }>;
}

const DataContext = createContext<DataContextType | null>(null);

const STORAGE_KEYS = {
  PROFILE: 'as_portfolio_profile',
  PROJECTS: 'as_portfolio_projects',
  SERVICES: 'as_portfolio_services',
  SKILLS: 'as_portfolio_skills',
  EXPERIENCE: 'as_portfolio_experience',
  SOCIAL: 'as_portfolio_social',
  MEDIA: 'as_portfolio_media',
  SETTINGS: 'as_portfolio_settings',
  MESSAGES: 'as_portfolio_messages',
  TESTIMONIALS: 'as_portfolio_testimonials',
  BLOG_POSTS: 'as_portfolio_blog_posts',
  BLOG_CATEGORIES: 'as_portfolio_blog_categories',
  BLOG_TAGS: 'as_portfolio_blog_tags',
  BLOG_MEDIA: 'as_portfolio_blog_media',
  BLOG_BOOKMARKS: 'as_portfolio_blog_bookmarks',
  BLOG_VISITOR_KEY: 'as_blog_visitor_key',
  AUTH: 'as_portfolio_auth_user',
  COOKIES: 'as_portfolio_cookie_consent',
  ACTIVITY_LOGS: 'as_portfolio_activity_logs',
};

const EMPTY_PROFILE: Profile = {
  id: 'profile-anil-shrestha',
  name: 'Anil Shrestha',
  profession: 'Graphic Designer & UI/UX Specialist',
  headline: '',
  short_bio: '',
  long_bio: '',
  location: 'Pokhara, Nepal',
  email: 'inquiry@anilshrestha11.com.np',
  availability: 'Available for Select Projects',
  profile_image_url: '',
  hero_heading: '',
  hero_description: '',
  primary_cta_label: 'Explore My Work',
  primary_cta_url: '/work',
  secondary_cta_label: 'View Services',
  secondary_cta_url: '/services',
  resume_url: '/resume',
};

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'settings-1',
  site_name: 'Anil Shrestha',
  logo_text: 'AS',
  contact_email: 'inquiry@anilshrestha11.com.np',
  allow_indexing: true,
  maintenance_mode: false,
  enable_gmail_inquiry: true,
  gmail_inquiry_email: 'inquiry@anilshrestha11.com.np',
  enable_whatsapp_inquiry: true,
  whatsapp_number: 'https://wa.me/anilstha.pkr',
  whatsapp_target: 'https://wa.me/anilstha.pkr',
};

const MOCK_ID_PREFIXES = ['log-seed-'];

function mergeDefinedFields<T extends Record<string, any>>(existing: T, incoming?: Partial<T> | null): T {
  if (!incoming || typeof incoming !== 'object') return existing;
  const next: Record<string, any> = { ...existing };
  for (const key of Object.keys(incoming)) {
    const val = (incoming as Record<string, any>)[key];
    if (val !== undefined) {
      next[key] = val;
    }
  }
  return next as T;
}

function hasBlogPostBody(post?: Partial<BlogPost> | null): boolean {
  if (!post) return false;
  if (typeof post.content === 'string' && post.content.trim().length > 0) return true;
  if (Array.isArray(post.content_blocks) && post.content_blocks.length > 0) return true;
  return false;
}

function normalizeProject(raw: any): Project {
  return {
    ...raw,
    shortDescription: raw?.shortDescription ?? raw?.short_description ?? '',
    fullDescription: raw?.fullDescription ?? raw?.full_description ?? '',
  };
}

function applyExtendedSettings(raw: any): Partial<SiteSettings> {
  if (!raw || typeof raw !== 'object') return {};
  const ext = raw.extended_settings && typeof raw.extended_settings === 'object' ? raw.extended_settings : {};
  return {
    ...ext,
    ...raw,
    page_meta: raw.page_meta ?? ext.page_meta ?? {},
    nav_items: raw.nav_items ?? ext.nav_items ?? undefined,
    home_sections: raw.home_sections ?? ext.home_sections ?? undefined,
    hero_tools: raw.hero_tools ?? ext.hero_tools ?? undefined,
    arcade_tools: raw.arcade_tools ?? ext.arcade_tools ?? undefined,
    site_copy: raw.site_copy ?? ext.site_copy ?? undefined,
  };
}

function buildDbSettingsPayload(sett: SiteSettings) {
  const extended = {
    ...(sett.extended_settings || {}),
    logo_url: sett.logo_url || null,
    logo_text: sett.logo_text || 'AS',
    fav_icon_url: sett.fav_icon_url || null,
    fav_name: sett.fav_name || null,
    theme_color: sett.theme_color || '#3b82f6',
    meta_title: sett.meta_title || null,
    meta_description: sett.meta_description || null,
    footer_text: sett.footer_text || null,
    contact_email: sett.contact_email || 'inquiry@anilshrestha11.com.np',
    enable_gmail_inquiry: sett.enable_gmail_inquiry !== false,
    gmail_inquiry_email: sett.gmail_inquiry_email || sett.contact_email || 'inquiry@anilshrestha11.com.np',
    enable_whatsapp_inquiry: sett.enable_whatsapp_inquiry !== false,
    whatsapp_number: sett.whatsapp_number || sett.whatsapp_target || 'https://wa.me/anilstha.pkr',
    whatsapp_target: sett.whatsapp_target || sett.whatsapp_number || 'https://wa.me/anilstha.pkr',
    page_meta: sett.page_meta || {},
    nav_items: sett.nav_items,
    home_sections: sett.home_sections,
    hero_tools: sett.hero_tools,
    arcade_tools: sett.arcade_tools,
    site_copy: sett.site_copy,
  };
  return {
    id: sett.id || 'settings-1',
    site_name: sett.site_name || 'Anil Shrestha',
    ga_id: sett.ga_id || null,
    google_site_verification: sett.google_site_verification || null,
    contact_email: sett.contact_email || 'inquiry@anilshrestha11.com.np',
    allow_indexing: sett.allow_indexing !== false,
    maintenance_mode: Boolean(sett.maintenance_mode),
    logo_url: sett.logo_url || null,
    logo_text: sett.logo_text || 'AS',
    fav_icon_url: sett.fav_icon_url || null,
    fav_name: sett.fav_name || null,
    theme_color: sett.theme_color || '#3b82f6',
    meta_title: sett.meta_title || null,
    meta_description: sett.meta_description || null,
    footer_text: sett.footer_text || null,
    enable_gmail_inquiry: sett.enable_gmail_inquiry !== false,
    gmail_inquiry_email: sett.gmail_inquiry_email || sett.contact_email || null,
    enable_whatsapp_inquiry: sett.enable_whatsapp_inquiry !== false,
    whatsapp_number: sett.whatsapp_number || sett.whatsapp_target || null,
    whatsapp_target: sett.whatsapp_target || sett.whatsapp_number || null,
    page_meta: sett.page_meta || {},
    extended_settings: extended,
    updated_at: new Date().toISOString(),
  };
}

function buildDbProjectPayload(p: Project) {
  const { shortDescription, fullDescription, ...rest } = p as any;
  return {
    ...rest,
    short_description: shortDescription ?? rest.short_description ?? null,
    full_description: fullDescription ?? rest.full_description ?? null,
  };
}

function readSafeArray<T extends { id?: string }>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Filter out legacy mock seed records so stale placeholder content never lingers
    return parsed.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        !MOCK_ID_PREFIXES.some((prefix) => typeof item.id === 'string' && item.id.startsWith(prefix))
    );
  } catch {
    return [];
  }
}

function readSafeObject<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    // Detect stale Unsplash URLs from old mockData in cached profile
    if (
      'profile_image_url' in parsed &&
      typeof parsed.profile_image_url === 'string' &&
      parsed.profile_image_url.includes('unsplash.com')
    ) {
      return { ...fallback, ...parsed, profile_image_url: '' };
    }
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

let inFlightRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>
): Promise<string | null> {
  if (inFlightRefreshPromise) return inFlightRefreshPromise;
  inFlightRefreshPromise = (async () => {
    try {
      const { data } = await client.auth.refreshSession();
      if (data?.session?.access_token) return data.session.access_token;
      const { data: fallbackData } = await client.auth.getSession();
      return fallbackData?.session?.access_token || null;
    } catch {
      return null;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();
  return inFlightRefreshPromise;
}

async function getAuthToken(forceRefresh = false): Promise<string | null> {
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    if (forceRefresh) {
      return await refreshAccessTokenSingleFlight(client);
    }
    const { data: { session } } = await client.auth.getSession();
    return session?.access_token || null;
  } catch {
    return null;
  }
}

async function ensureDirectSupabaseSession(
  client: ReturnType<typeof getSupabaseClient>
): Promise<{ ok: boolean; email?: string; reason?: string }> {
  if (!client) return { ok: false, reason: 'Supabase client is not configured.' };
  try {
    let { data: { session } } = await client.auth.getSession();
    const nowSec = Math.floor(Date.now() / 1000);
    if (!session || (typeof session.expires_at === 'number' && session.expires_at <= nowSec + 30)) {
      await refreshAccessTokenSingleFlight(client);
      const latest = await client.auth.getSession();
      if (latest.data?.session) {
        session = latest.data.session;
      }
    }
    if (!session?.access_token || !session.user) {
      return {
        ok: false,
        reason: 'Your Supabase admin session is missing or expired. Please sign out and sign back in at /admin/login.',
      };
    }
    return { ok: true, email: session.user.email || undefined };
  } catch {
    return {
      ok: false,
      reason: 'Could not verify your Supabase Auth session. Please sign in again at /admin/login.',
    };
  }
}

function formatClientDbError(err: any, email?: string): Error {
  const raw = String(err?.message || err || 'Database operation failed');
  const isRls =
    err?.code === '42501' ||
    /row-level security|permission denied|violates row-level/i.test(raw);
  if (isRls) {
    return new Error(
      `${raw} (Signed in as "${email || 'unknown'}". Copy & run the Master Migration SQL once in Supabase SQL Editor so public.is_admin() authorizes this account, AND set SUPABASE_SERVICE_ROLE_KEY + ADMIN_EMAIL in your host environment variables.)`
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

function pickLegacyBlogPostPayload(p: BlogPost) {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content: p.content,
    category: p.category,
    tags: p.tags || [],
    cover_image_url: p.cover_image_url || null,
    alt_text: p.alt_text || null,
    author_name: p.author_name || 'Anil Shrestha',
    reading_time: p.reading_time || 3,
    featured: Boolean(p.featured),
    published: p.status === 'published' || Boolean(p.published),
    published_at: p.published_at || null,
    sort_order: typeof p.sort_order === 'number' ? p.sort_order : 0,
    seo_title: p.seo_title || null,
    seo_description: p.seo_description || null,
    og_image_url: p.og_image_url || null,
    created_at: p.created_at || new Date().toISOString(),
    updated_at: p.updated_at || new Date().toISOString(),
  };
}

class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

function shouldFallbackToDirectClient(err: unknown): boolean {
  if (err instanceof ApiRequestError) {
    return err.status === 404 || err.status === 405 || err.status === 413 || err.status >= 500;
  }
  return true;
}

function inferUploadMimeType(file: File): string {
  const rawType = (file.type || '').toLowerCase().trim();
  const mimeAliasMap: Record<string, string> = {
    'image/jpg': 'image/jpeg',
    'image/pjpeg': 'image/jpeg',
    'image/x-png': 'image/png',
  };
  const mappedType = mimeAliasMap[rawType] || rawType;
  if (mappedType && mappedType !== 'application/octet-stream') return mappedType;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    pdf: 'application/pdf',
    heic: 'image/heic',
    heif: 'image/heif',
  };
  return map[ext] || 'image/jpeg';
}

async function apiPost(endpoint: string, body: any): Promise<any> {
  let token = await getAuthToken(false);
  const doPost = async (bearer: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (bearer) headers['Authorization'] = `Bearer ${bearer}`;
    return fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  };

  let res = await doPost(token);
  if (res.status === 401) {
    token = await getAuthToken(true);
    if (token) res = await doPost(token);
  }
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok) {
    const errData = contentType.includes('application/json') ? await res.json().catch(() => ({})) : {};
    throw new ApiRequestError(errData.error || `Request failed with status ${res.status}`, res.status);
  }
  if (!contentType.includes('application/json')) {
    throw new ApiRequestError(`API returned unexpected non-JSON response (${res.status})`, 502);
  }
  return await res.json();
}

async function apiFetch(endpoint: string, init?: RequestInit, explicitToken?: string | null): Promise<any> {
  let token = explicitToken || (await getAuthToken(false));
  const doFetch = async (bearer: string | null) => {
    const headers: Record<string, string> = {
      ...((init?.headers as Record<string, string>) || {}),
    };
    if (bearer && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${bearer}`;
    }
    return fetch(endpoint, {
      ...init,
      headers,
    });
  };

  let res = await doFetch(token);
  if (res.status === 401 && !explicitToken) {
    token = await getAuthToken(true);
    if (token) res = await doFetch(token);
  }
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok) {
    const errData = contentType.includes('application/json') ? await res.json().catch(() => ({})) : {};
    throw new ApiRequestError(errData.error || `Request failed with status ${res.status}`, res.status);
  }
  if (!contentType.includes('application/json')) {
    throw new ApiRequestError(`API returned unexpected non-JSON response (${res.status})`, 502);
  }
  return await res.json();
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<Profile>(() =>
    readSafeObject(STORAGE_KEYS.PROFILE, EMPTY_PROFILE)
  );

  const [projects, setProjects] = useState<Project[]>(() =>
    readSafeArray<Project>(STORAGE_KEYS.PROJECTS)
  );

  const [services, setServices] = useState<Service[]>(() =>
    readSafeArray<Service>(STORAGE_KEYS.SERVICES)
  );

  const [skills, setSkills] = useState<Skill[]>(() =>
    readSafeArray<Skill>(STORAGE_KEYS.SKILLS)
  );

  const [experience, setExperience] = useState<Experience[]>(() =>
    readSafeArray<Experience>(STORAGE_KEYS.EXPERIENCE)
  );

  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(() =>
    readSafeArray<SocialLink>(STORAGE_KEYS.SOCIAL)
  );

  const [media, setMedia] = useState<MediaItem[]>(() =>
    readSafeArray<MediaItem>(STORAGE_KEYS.MEDIA)
  );

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    readSafeObject(STORAGE_KEYS.SETTINGS, DEFAULT_SITE_SETTINGS)
  );

  const [contactMessages, setContactMessages] = useState<ContactMessage[]>(() =>
    readSafeArray<ContactMessage>(STORAGE_KEYS.MESSAGES)
  );

  const [testimonials, setTestimonials] = useState<Testimonial[]>(() =>
    readSafeArray<Testimonial>(STORAGE_KEYS.TESTIMONIALS)
  );

  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(() =>
    readSafeArray<BlogPost>(STORAGE_KEYS.BLOG_POSTS)
  );

  const [blogCategories, setBlogCategories] = useState<BlogCategory[]>(() => {
    const saved = readSafeArray<BlogCategory>(STORAGE_KEYS.BLOG_CATEGORIES);
    return saved.length > 0 ? saved : DEFAULT_BLOG_CATEGORIES;
  });

  const [blogTags, setBlogTags] = useState<BlogTag[]>(() =>
    readSafeArray<BlogTag>(STORAGE_KEYS.BLOG_TAGS)
  );

  const [blogPostTags, setBlogPostTags] = useState<BlogPostTag[]>([]);

  const [blogMedia, setBlogMedia] = useState<BlogMediaItem[]>(() =>
    readSafeArray<BlogMediaItem>(STORAGE_KEYS.BLOG_MEDIA)
  );

  const [blogRevisions, setBlogRevisions] = useState<BlogRevision[]>([]);
  const [blogComments, setBlogComments] = useState<BlogComment[]>([]);

  const [bookmarkedPostIds, setBookmarkedPostIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.BLOG_BOOKMARKS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [cookieConsent, setCookieConsent] = useState<CookiePreferences>(() =>
    readSafeObject<CookiePreferences>(STORAGE_KEYS.COOKIES, {
      necessary: true,
      analytics: false,
      preferences: false,
      marketing: false,
      hasConsented: false,
    })
  );

  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() =>
    readSafeArray<ActivityLogEntry>(STORAGE_KEYS.ACTIVITY_LOGS)
  );

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(true);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const isAdminRef = useRef<boolean>(user?.role === 'admin');
  const isLoggingInRef = useRef<boolean>(false);
  const authEpochRef = useRef<number>(0);
  const lastFocusSyncRef = useRef<number>(0);
  const hydratingPostsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    isAdminRef.current = user?.role === 'admin';
  }, [user]);

  const clearSyncError = () => setLastSyncError(null);
  const clearAuthError = () => setAuthError(null);

  // Sync to localStorage as offline cache
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
  }, [services]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SKILLS, JSON.stringify(skills));
  }, [skills]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPERIENCE, JSON.stringify(experience));
  }, [experience]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SOCIAL, JSON.stringify(socialLinks));
  }, [socialLinks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MEDIA, JSON.stringify(media));
  }, [media]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(siteSettings));
    applySiteFavicon(siteSettings.fav_icon_url, siteSettings.fav_name);
  }, [siteSettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(contactMessages));
  }, [contactMessages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TESTIMONIALS, JSON.stringify(testimonials));
  }, [testimonials]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BLOG_POSTS, JSON.stringify(blogPosts));
  }, [blogPosts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BLOG_CATEGORIES, JSON.stringify(blogCategories));
  }, [blogCategories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BLOG_TAGS, JSON.stringify(blogTags));
  }, [blogTags]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BLOG_MEDIA, JSON.stringify(blogMedia));
  }, [blogMedia]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BLOG_BOOKMARKS, JSON.stringify(bookmarkedPostIds));
  }, [bookmarkedPostIds]);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COOKIES, JSON.stringify(cookieConsent));
  }, [cookieConsent]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify(activityLogs));
  }, [activityLogs]);

  const notifyBlogBroadcast = () => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const ch = new BroadcastChannel('as_blog_sync');
        ch.postMessage({ type: 'refresh', ts: Date.now() });
        ch.close();
      } catch {}
    }
  };

  const applyApiPayload = (apiData: any) => {
    if (!apiData) return;
    if (apiData.profile) setProfile((prev) => ({ ...prev, ...apiData.profile }));
    if (Array.isArray(apiData.projects)) setProjects(apiData.projects.map(normalizeProject));
    if (Array.isArray(apiData.services)) setServices(apiData.services);
    if (Array.isArray(apiData.skills)) setSkills(apiData.skills);
    if (Array.isArray(apiData.experience)) setExperience(apiData.experience);
    if (Array.isArray(apiData.socialLinks)) setSocialLinks(apiData.socialLinks);
    if (Array.isArray(apiData.media)) setMedia(apiData.media);
    if (apiData.siteSettings) {
      setSiteSettings({
        ...DEFAULT_SITE_SETTINGS,
        ...applyExtendedSettings(apiData.siteSettings),
      });
    }
    if (Array.isArray(apiData.contactMessages)) setContactMessages(apiData.contactMessages);
    if (Array.isArray(apiData.testimonials)) setTestimonials(apiData.testimonials);
    if (Array.isArray(apiData.blogPosts)) {
      setBlogPosts((prev) =>
        (apiData.blogPosts as BlogPost[]).map((incoming) => {
          if (hasBlogPostBody(incoming)) return incoming;
          const existing = prev.find((b) => b.id === incoming.id);
          return existing && hasBlogPostBody(existing)
            ? {
                ...incoming,
                content: existing.content,
                content_blocks: existing.content_blocks,
              }
            : incoming;
        })
      );
    }
    if (Array.isArray(apiData.blogCategories) && apiData.blogCategories.length > 0) {
      setBlogCategories(apiData.blogCategories);
    }
    if (Array.isArray(apiData.blogTags)) setBlogTags(apiData.blogTags);
    if (Array.isArray(apiData.blogPostTags)) setBlogPostTags(apiData.blogPostTags);
    if (Array.isArray(apiData.blogMedia)) setBlogMedia(apiData.blogMedia);
    if (Array.isArray(apiData.blogRevisions)) setBlogRevisions(apiData.blogRevisions);
    if (Array.isArray(apiData.blogComments)) setBlogComments(apiData.blogComments);
  };

  const loadAdminBootstrap = async (explicitToken?: string | null): Promise<{
    ok: boolean;
    status?: number;
    error?: string;
  }> => {
    try {
      const adminData = await apiFetch('/api/admin/bootstrap', { cache: 'no-store' }, explicitToken);
      applyApiPayload(adminData);
      setIsCloudConnected(true);
      setLastSyncError(null);
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        status: err instanceof ApiRequestError ? err.status : undefined,
        error: err?.message,
      };
    }
  };

  const loadLiveState = async () => {
    setIsLoading(true);
    try {
      try {
        const res = await fetch('/api/data', { cache: 'no-store' });
        if (res.ok) {
          const apiData = await res.json();
          applyApiPayload(apiData);
          setIsCloudConnected(true);
          return;
        }
      } catch (err) {
        console.warn('[DataContext] /api/data initial load notice, trying direct client:', err);
      }

      const client = getSupabaseClient();
      if (client) {
        try {
          const [
            { data: profData },
            { data: projData },
            { data: srvData },
            { data: skData },
            { data: expData },
            { data: socData },
            { data: settsData },
            { data: mediaData },
            testiRes,
            blogRes,
            blogCatRes,
            blogTagRes,
            blogPostTagRes,
            blogMediaRes,
            blogCommentRes,
          ] = await Promise.all([
            client.from('profiles').select('*').limit(1).maybeSingle(),
            client.from('projects').select('*').eq('published', true).order('sort_order', { ascending: true }),
            client.from('services').select('*').eq('active', true).order('sort_order', { ascending: true }),
            client.from('skills').select('*').order('sort_order', { ascending: true }),
            client.from('experience').select('*').order('sort_order', { ascending: true }),
            client.from('social_links').select('*').eq('active', true).order('sort_order', { ascending: true }),
            client.from('site_settings').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
            client.from('media').select('*').order('created_at', { ascending: false }),
            client.from('testimonials').select('*').eq('published', true).order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
            client.from('blog_posts').select('*').order('sort_order', { ascending: true }).order('published_at', { ascending: false }).then((r) => r, () => ({ data: null })),
            client.from('blog_categories').select('*').order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
            client.from('blog_tags').select('*').order('name', { ascending: true }).then((r) => r, () => ({ data: null })),
            client.from('blog_post_tags').select('*').then((r) => r, () => ({ data: null })),
            client.from('blog_media').select('*').order('created_at', { ascending: false }).then((r) => r, () => ({ data: null })),
            client.from('blog_comments').select('*').eq('approved', true).order('created_at', { ascending: true }).then((r) => r, () => ({ data: null })),
          ]);

          if (profData) setProfile((prev) => ({ ...prev, ...profData }));
          if (Array.isArray(projData)) setProjects(projData.map(normalizeProject));
          if (Array.isArray(srvData)) setServices(srvData);
          if (Array.isArray(skData)) setSkills(skData);
          if (Array.isArray(expData)) setExperience(expData);
          if (Array.isArray(socData)) setSocialLinks(socData);
          if (Array.isArray(mediaData)) setMedia(mediaData);
          if (settsData) {
            setSiteSettings({
              ...DEFAULT_SITE_SETTINGS,
              ...applyExtendedSettings(settsData),
            });
          }
          const liveTesti = (testiRes as any)?.data;
          if (Array.isArray(liveTesti)) setTestimonials(liveTesti);
          const liveBlogs = (blogRes as any)?.data;
          if (Array.isArray(liveBlogs)) {
            setBlogPosts(isAdminRef.current ? liveBlogs : liveBlogs.filter(isBlogPostPubliclyLive));
          }
          const liveCats = (blogCatRes as any)?.data;
          if (Array.isArray(liveCats) && liveCats.length > 0) setBlogCategories(liveCats);
          const liveTags = (blogTagRes as any)?.data;
          if (Array.isArray(liveTags)) setBlogTags(liveTags);
          const livePostTags = (blogPostTagRes as any)?.data;
          if (Array.isArray(livePostTags)) setBlogPostTags(livePostTags);
          const liveBlogMedia = (blogMediaRes as any)?.data;
          if (Array.isArray(liveBlogMedia)) setBlogMedia(liveBlogMedia);
          const liveComments = (blogCommentRes as any)?.data;
          if (Array.isArray(liveComments)) setBlogComments(liveComments);
          setIsCloudConnected(true);
        } catch (directErr) {
          console.warn('[DataContext] Direct Supabase read notice:', directErr);
          setIsCloudConnected(false);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Load from Supabase (via backend /api/data) on mount, subscribe to Realtime, and revalidate on tab focus
  useEffect(() => {
    loadLiveState();

    const bySortOrder = <T extends { sort_order?: number }>(list: T[]) =>
      [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    // Setup Supabase Realtime channel for live public & admin synchronization
    const client = getSupabaseClient();
    let channel: any = null;
    if (client) {
      try {
        channel = client
          .channel('public_portfolio_changes')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'projects' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const normalized = normalizeProject(payload.new);
                if (!isAdminRef.current && normalized.published === false) return;
                setProjects((prev) =>
                  prev.some((p) => p.id === normalized.id) ? prev : bySortOrder([normalized, ...prev])
                );
              } else if (payload.eventType === 'UPDATE') {
                const rawIncoming = (payload.new || {}) as Record<string, any>;
                setProjects((prev) => {
                  const existing = prev.find((p) => p.id === rawIncoming.id);
                  const merged = existing
                    ? mergeDefinedFields(existing, normalizeProject(mergeDefinedFields(existing, rawIncoming)))
                    : normalizeProject(rawIncoming);
                  if (!isAdminRef.current && merged.published === false) {
                    return prev.filter((p) => p.id !== merged.id);
                  }
                  const next = existing
                    ? prev.map((p) => (p.id === merged.id ? merged : p))
                    : [merged, ...prev];
                  return bySortOrder(next);
                });
              } else if (payload.eventType === 'DELETE') {
                setProjects((prev) => prev.filter((p) => p.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'profiles' },
            (payload) => {
              if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
                setProfile((prev) => mergeDefinedFields(prev, payload.new as Partial<Profile>));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'services' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as Service;
                if (!isAdminRef.current && item.active === false) return;
                setServices((prev) =>
                  prev.some((s) => s.id === item.id) ? prev : bySortOrder([...prev, item])
                );
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as Service;
                setServices((prev) => {
                  if (!isAdminRef.current && item.active === false) {
                    return prev.filter((s) => s.id !== item.id);
                  }
                  const exists = prev.some((s) => s.id === item.id);
                  const next = exists ? prev.map((s) => (s.id === item.id ? item : s)) : [...prev, item];
                  return bySortOrder(next);
                });
              } else if (payload.eventType === 'DELETE') {
                setServices((prev) => prev.filter((s) => s.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'skills' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as Skill;
                setSkills((prev) =>
                  prev.some((s) => s.id === item.id) ? prev : bySortOrder([...prev, item])
                );
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as Skill;
                setSkills((prev) => bySortOrder(prev.map((s) => (s.id === item.id ? item : s))));
              } else if (payload.eventType === 'DELETE') {
                setSkills((prev) => prev.filter((s) => s.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'experience' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as Experience;
                setExperience((prev) =>
                  prev.some((e) => e.id === item.id) ? prev : bySortOrder([...prev, item])
                );
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as Experience;
                setExperience((prev) => bySortOrder(prev.map((e) => (e.id === item.id ? item : e))));
              } else if (payload.eventType === 'DELETE') {
                setExperience((prev) => prev.filter((e) => e.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'social_links' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as SocialLink;
                if (!isAdminRef.current && item.active === false) return;
                setSocialLinks((prev) =>
                  prev.some((s) => s.id === item.id) ? prev : bySortOrder([...prev, item])
                );
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as SocialLink;
                setSocialLinks((prev) => {
                  if (!isAdminRef.current && item.active === false) {
                    return prev.filter((s) => s.id !== item.id);
                  }
                  const exists = prev.some((s) => s.id === item.id);
                  const next = exists ? prev.map((s) => (s.id === item.id ? item : s)) : [...prev, item];
                  return bySortOrder(next);
                });
              } else if (payload.eventType === 'DELETE') {
                setSocialLinks((prev) => prev.filter((s) => s.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'media' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as MediaItem;
                setMedia((prev) => (prev.some((m) => m.id === item.id) ? prev : [item, ...prev]));
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as MediaItem;
                setMedia((prev) => prev.map((m) => (m.id === item.id ? item : m)));
              } else if (payload.eventType === 'DELETE') {
                setMedia((prev) => prev.filter((m) => m.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'contact_messages' },
            (payload) => {
              if (!isAdminRef.current) return;
              if (payload.eventType === 'INSERT') {
                setContactMessages((prev) => {
                  const exists = prev.some((m) => m.id === payload.new.id);
                  return exists ? prev : [payload.new as ContactMessage, ...prev];
                });
              } else if (payload.eventType === 'UPDATE') {
                setContactMessages((prev) =>
                  prev.map((m) => (m.id === payload.new.id ? (payload.new as ContactMessage) : m))
                );
              } else if (payload.eventType === 'DELETE') {
                setContactMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'testimonials' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as Testimonial;
                if (!isAdminRef.current && item.published === false) return;
                setTestimonials((prev) =>
                  prev.some((t) => t.id === item.id) ? prev : bySortOrder([...prev, item])
                );
              } else if (payload.eventType === 'UPDATE') {
                const item = payload.new as Testimonial;
                setTestimonials((prev) => {
                  if (!isAdminRef.current && item.published === false) {
                    return prev.filter((t) => t.id !== item.id);
                  }
                  const exists = prev.some((t) => t.id === item.id);
                  const next = exists ? prev.map((t) => (t.id === item.id ? item : t)) : [...prev, item];
                  return bySortOrder(next);
                });
              } else if (payload.eventType === 'DELETE') {
                setTestimonials((prev) => prev.filter((t) => t.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'site_settings' },
            (payload) => {
              if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
                const incoming = (payload.new || {}) as Record<string, any>;
                const hasExtended =
                  Object.prototype.hasOwnProperty.call(incoming, 'extended_settings') &&
                  incoming.extended_settings !== undefined;
                setSiteSettings((prev) => ({
                  ...DEFAULT_SITE_SETTINGS,
                  ...prev,
                  ...(hasExtended ? applyExtendedSettings(incoming) : mergeDefinedFields(prev, incoming)),
                }));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'blog_posts' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const item = payload.new as BlogPost;
                if (!isAdminRef.current && !isBlogPostPubliclyLive(item)) return;
                setBlogPosts((prev) =>
                  prev.some((b) => b.id === item.id) ? prev : bySortOrder([item, ...prev])
                );
                if (!hasBlogPostBody(item)) {
                  void ensureBlogPostHydrated({ id: item.id, slug: item.slug });
                }
              } else if (payload.eventType === 'UPDATE') {
                const incoming = (payload.new || {}) as Partial<BlogPost> & Record<string, any>;
                const hasContentField =
                  Object.prototype.hasOwnProperty.call(incoming, 'content') &&
                  incoming.content !== undefined;
                const hasBlocksField =
                  Object.prototype.hasOwnProperty.call(incoming, 'content_blocks') &&
                  incoming.content_blocks !== undefined;
                let needsHydration = false;
                let hydrateTarget: { id?: string; slug?: string } | null = null;

                setBlogPosts((prev) => {
                  const existing = prev.find((b) => b.id === incoming.id);
                  const merged = existing
                    ? mergeDefinedFields(existing, incoming)
                    : (incoming as BlogPost);
                  if (!isAdminRef.current && !isBlogPostPubliclyLive(merged)) {
                    return prev.filter((b) => b.id !== merged.id);
                  }
                  if (existing) {
                    const updatedTimestampChanged =
                      Boolean(incoming.updated_at) && incoming.updated_at !== existing.updated_at;
                    if ((!hasContentField || !hasBlocksField) && updatedTimestampChanged) {
                      needsHydration = true;
                      hydrateTarget = { id: existing.id, slug: merged.slug || existing.slug };
                    }
                  } else if (!hasBlogPostBody(merged)) {
                    needsHydration = true;
                    hydrateTarget = { id: merged.id, slug: merged.slug };
                  }
                  const next = existing
                    ? prev.map((b) => (b.id === merged.id ? merged : b))
                    : [merged, ...prev];
                  return bySortOrder(next);
                });

                if (needsHydration && hydrateTarget) {
                  void ensureBlogPostHydrated(hydrateTarget);
                }
              } else if (payload.eventType === 'DELETE') {
                setBlogPosts((prev) => prev.filter((b) => b.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'blog_categories' },
            (payload) => {
              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const item = payload.new as BlogCategory;
                setBlogCategories((prev) => {
                  const exists = prev.some((c) => c.id === item.id);
                  const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [...prev, item];
                  return bySortOrder(next);
                });
              } else if (payload.eventType === 'DELETE') {
                setBlogCategories((prev) => prev.filter((c) => c.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'blog_tags' },
            (payload) => {
              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const item = payload.new as BlogTag;
                setBlogTags((prev) =>
                  prev.some((t) => t.id === item.id)
                    ? prev.map((t) => (t.id === item.id ? item : t))
                    : [...prev, item]
                );
              } else if (payload.eventType === 'DELETE') {
                setBlogTags((prev) => prev.filter((t) => t.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'blog_media' },
            (payload) => {
              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const item = payload.new as BlogMediaItem;
                setBlogMedia((prev) =>
                  prev.some((m) => m.id === item.id)
                    ? prev.map((m) => (m.id === item.id ? item : m))
                    : [item, ...prev]
                );
              } else if (payload.eventType === 'DELETE') {
                setBlogMedia((prev) => prev.filter((m) => m.id !== payload.old.id));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'blog_comments' },
            (payload) => {
              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const item = payload.new as BlogComment;
                setBlogComments((prev) => {
                  if (!isAdminRef.current && item.approved === false) {
                    return prev.filter((c) => c.id !== item.id);
                  }
                  const exists = prev.some((c) => c.id === item.id);
                  return exists ? prev.map((c) => (c.id === item.id ? item : c)) : [...prev, item];
                });
              } else if (payload.eventType === 'DELETE') {
                setBlogComments((prev) => prev.filter((c) => c.id !== payload.old.id));
              }
            }
          )
          .subscribe();
      } catch (realtimeErr) {
        console.warn('Realtime channel subscription error:', realtimeErr);
      }
    }

    let broadcast: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        broadcast = new BroadcastChannel('as_blog_sync');
        broadcast.onmessage = () => {
          if (isAdminRef.current) {
            loadAdminBootstrap().catch(() => {});
          } else {
            fetch('/api/data', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((apiData) => {
                if (apiData) applyApiPayload(apiData);
              })
              .catch(() => {});
          }
        };
      } catch {}
    }

    const handleFocusRevalidate = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 25000) return;
      lastFocusSyncRef.current = now;
      if (isAdminRef.current) {
        loadAdminBootstrap().catch(() => {});
      } else {
        fetch('/api/data', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((apiData) => {
            if (apiData) applyApiPayload(apiData);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('focus', handleFocusRevalidate);
    document.addEventListener('visibilitychange', handleFocusRevalidate);

    return () => {
      if (channel && client) client.removeChannel(channel);
      if (broadcast) broadcast.close();
      window.removeEventListener('focus', handleFocusRevalidate);
      document.removeEventListener('visibilitychange', handleFocusRevalidate);
    };
  }, []);

  // Listen to cross-tab storage events
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === STORAGE_KEYS.PROFILE) setProfile(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.PROJECTS) setProjects(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.SERVICES) setServices(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.SKILLS) setSkills(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.EXPERIENCE) setExperience(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.SOCIAL) setSocialLinks(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.MEDIA) setMedia(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.SETTINGS) setSiteSettings(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.MESSAGES) setContactMessages(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.TESTIMONIALS) setTestimonials(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.BLOG_POSTS) setBlogPosts(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.AUTH) setUser(JSON.parse(e.newValue));
        if (e.key === STORAGE_KEYS.ACTIVITY_LOGS) setActivityLogs(JSON.parse(e.newValue));
      } catch (err) {
        console.error('Cross-tab sync error:', err);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Supabase Auth session listener & auto-verification
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setIsAuthChecking(false);
      return;
    }

    const startEpoch = authEpochRef.current;

    const clearStoredUser = () => {
      setUser(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.AUTH);
        localStorage.removeItem('as_admin_auth');
      } catch {}
    };

    // Verify existing session on initial load without blocking UI on network bootstrap
    client.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (isLoggingInRef.current || authEpochRef.current !== startEpoch) {
          return;
        }
        if (session?.user) {
          const authUser: AuthUser = {
            id: session.user.id,
            email: session.user.email || '',
            role: 'admin',
          };
          setUser(authUser);
          setAuthError(null);
          try {
            localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(authUser));
          } catch {}
          loadAdminBootstrap(session.access_token)
            .then((boot) => {
              if (!boot.ok && boot.status === 403 && !isLoggingInRef.current) {
                client.auth.signOut().catch(() => {});
                clearStoredUser();
                setAuthError(
                  `Access denied for "${session.user.email || 'this account'}": administrative permissions required.`
                );
              }
            })
            .catch(() => {});
        } else {
          clearStoredUser();
        }
      })
      .finally(() => {
        setIsAuthChecking(false);
      });

    // Listen to real-time auth events (token refresh, logout, session expiration)
    const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
      // While login() is running, let login() complete its admin authorization check first
      // so AdminLoginPage does not unmount prematurely on unverified accounts.
      if (isLoggingInRef.current) {
        return;
      }

      if (session?.user) {
        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email || '',
          role: 'admin',
        };
        setUser(authUser);
        setAuthError(null);
        setIsAuthChecking(false);
        try {
          localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(authUser));
        } catch {}

        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          loadAdminBootstrap(session.access_token)
            .then((boot) => {
              if (!boot.ok && boot.status === 403 && !isLoggingInRef.current) {
                client.auth.signOut().catch(() => {});
                clearStoredUser();
                setAuthError(
                  `Access denied for "${session.user.email || 'this account'}": administrative permissions required.`
                );
              }
            })
            .catch(() => {});
        }
      } else if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && authEpochRef.current === startEpoch)) {
        clearStoredUser();
        setIsAuthChecking(false);
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Actions
  const login = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const rawEmail = (email || '').trim();
    const normalizedEmail = rawEmail.toLowerCase();
    const trimmedPass = (pass || '').trim();

    if (!normalizedEmail || !trimmedPass) {
      return {
        success: false,
        error: 'Please enter both email and password.',
      };
    }

    if (!normalizedEmail.includes('@')) {
      return {
        success: false,
        error: 'Please enter your full admin email address (e.g. anya.24x7@gmail.com).',
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return {
        success: false,
        error: 'Authentication service is currently unavailable. Please verify connection.',
      };
    }

    isLoggingInRef.current = true;
    authEpochRef.current += 1;
    setAuthError(null);

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: normalizedEmail,
        password: trimmedPass,
      });

      if (error || !data?.user || !data?.session) {
        const msg = error?.message || 'Invalid email or password. Please verify your credentials.';
        return {
          success: false,
          error: /invalid login credentials/i.test(msg)
            ? 'Invalid email or password. Please verify your credentials.'
            : msg,
        };
      }

      const boot = await loadAdminBootstrap(data.session.access_token);
      if (!boot.ok && boot.status === 403) {
        await client.auth.signOut().catch(() => {});
        try {
          localStorage.removeItem(STORAGE_KEYS.AUTH);
          localStorage.removeItem('as_admin_auth');
        } catch {}
        setUser(null);
        const deniedMsg = `Access denied for "${data.user.email || normalizedEmail}": this account does not have administrative permissions.`;
        setAuthError(deniedMsg);
        return {
          success: false,
          error: deniedMsg,
        };
      }

      const authUser: AuthUser = {
        id: data.user.id,
        email: data.user.email || normalizedEmail,
        role: 'admin',
      };
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(authUser));
      } catch {}
      setIsAuthChecking(false);
      setAuthError(null);
      setUser(authUser);
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Invalid email or password. Please verify your credentials.',
      };
    } finally {
      isLoggingInRef.current = false;
    }
  };

  const logout = async () => {
    authEpochRef.current += 1;
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.auth.signOut();
      } catch {}
    }
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      localStorage.removeItem('as_admin_auth');
    } catch {}
    setAuthError(null);
    setUser(null);
  };

  const addActivityLog = (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: ActivityLogEntry = {
      ...entry,
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      user: entry.user || (user?.email ? 'Admin' : 'Admin'),
    };
    setActivityLogs((prev) => [newEntry, ...prev.slice(0, 99)]);
  };

  const clearActivityLogs = () => {
    setActivityLogs([]);
    localStorage.removeItem(STORAGE_KEYS.ACTIVITY_LOGS);
  };

  const createDatabaseSnapshot = (): DatabaseSnapshot => {
    const snapshot: DatabaseSnapshot = {
      version: '1.1',
      exportedAt: new Date().toISOString(),
      system: 'Anil Shrestha Portfolio CMS Engine',
      author: user?.email || profile.email || 'Admin',
      stats: {
        projectsCount: projects.length,
        servicesCount: services.length,
        skillsCount: skills.length,
        experienceCount: experience.length,
        socialLinksCount: socialLinks.length,
        mediaCount: media.length,
        testimonialsCount: testimonials.length,
        blogPostsCount: blogPosts.length,
      },
      data: {
        profile,
        projects,
        services,
        skills,
        experience,
        socialLinks,
        media,
        siteSettings,
        testimonials,
        blogPosts,
        activityLogs,
      },
    };

    addActivityLog({
      action: 'backup',
      entity: 'settings',
      title: 'Created Manual Database Snapshot Backup',
      details: `Generated snapshot with ${projects.length} projects, ${blogPosts.length} blog posts, ${services.length} services, ${testimonials.length} reviews`,
    });

    return snapshot;
  };

  const restoreDatabaseSnapshot = async (
    snapshot: DatabaseSnapshot
  ): Promise<{ success: boolean; message: string }> => {
    if (!snapshot || !snapshot.data) {
      return { success: false, message: 'Invalid snapshot format: data payload missing.' };
    }
    try {
      const { data } = snapshot;
      if (data.profile) setProfile(data.profile);
      if (Array.isArray(data.projects)) setProjects(data.projects);
      if (Array.isArray(data.services)) setServices(data.services);
      if (Array.isArray(data.skills)) setSkills(data.skills);
      if (Array.isArray(data.experience)) setExperience(data.experience);
      if (Array.isArray(data.socialLinks)) setSocialLinks(data.socialLinks);
      if (Array.isArray(data.media)) setMedia(data.media);
      if (data.siteSettings) setSiteSettings(data.siteSettings);
      if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials);
      if (Array.isArray(data.blogPosts)) setBlogPosts(data.blogPosts);
      if (Array.isArray(data.activityLogs)) {
        setActivityLogs(data.activityLogs);
      }

      addActivityLog({
        action: 'backup',
        entity: 'settings',
        title: 'Restored Portfolio State from Snapshot Backup',
        details: `Restored snapshot exported on ${snapshot.exportedAt || 'earlier timestamp'}`,
      });

      return { success: true, message: 'Portfolio state restored locally! Click "Push All Changes to Supabase" in Settings to publish to cloud.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to restore snapshot.' };
    }
  };

  const reportSyncFailure = (label: string, err: any) => {
    const msg = err?.message || String(err || 'Cloud synchronization error');
    setLastSyncError(`${label}: ${msg}`);
    setIsCloudConnected(false);
  };

  const updateProfile = async (newProfile: Profile): Promise<boolean> => {
    const prevProfile = { ...profile };
    const updated = { ...newProfile, updated_at: new Date().toISOString() };
    setProfile(updated);
    addActivityLog({
      action: 'update',
      entity: 'profile',
      title: 'Updated Profile Information',
      details: `${newProfile.name} • Headline: ${newProfile.headline.substring(0, 45)}...`,
    });
    try {
      const res = await apiPost('/api/admin/update-profile', updated);
      if (res?.profile) setProfile((prev) => ({ ...prev, ...res.profile }));
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setProfile(prevProfile);
            reportSyncFailure('Profile sync failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('profiles').upsert(updated, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setProfile(prevProfile);
          reportSyncFailure('Profile sync failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setProfile(prevProfile);
      reportSyncFailure('Profile sync failed', err);
      return false;
    }
  };

  const saveProject = async (project: Project): Promise<boolean> => {
    const prevProjects = [...projects];
    const isNew = !projects.some((p) => p.id === project.id || p.slug === project.slug);
    const updatedProj: Project = {
      ...project,
      updated_at: new Date().toISOString(),
      created_at: project.created_at || new Date().toISOString(),
    };

    if (isNew) {
      setProjects((prev) => [updatedProj, ...prev]);
    } else {
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id || p.slug === project.slug ? updatedProj : p))
      );
    }

    addActivityLog({
      action: isNew ? 'create' : 'update',
      entity: 'project',
      title: `${isNew ? 'Created' : 'Updated'} Project: ${project.title}`,
      details: `Category: ${project.category} (${project.year}) • Status: ${project.published ? 'Published' : 'Draft'}`,
    });

    try {
      const res = await apiPost('/api/admin/save-project', updatedProj);
      if (res?.project) {
        const savedProject = normalizeProject(res.project);
        setProjects((prev) =>
          prev.map((p) =>
            p.id === project.id || p.slug === project.slug ? { ...p, ...savedProject } : p
          )
        );
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setProjects(prevProjects);
            reportSyncFailure('Project sync failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client
            .from('projects')
            .upsert(buildDbProjectPayload(updatedProj), { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setProjects(prevProjects);
          reportSyncFailure('Project sync failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setProjects(prevProjects);
      reportSyncFailure('Project sync failed', err);
      return false;
    }
  };

  const deleteProject = async (id: string): Promise<boolean> => {
    const target = projects.find((p) => p.id === id);
    const prevList = [...projects];
    setProjects((prev) => prev.filter((p) => p.id !== id));
    addActivityLog({
      action: 'delete',
      entity: 'project',
      title: `Deleted Project: ${target?.title || id}`,
    });
    try {
      await apiPost('/api/admin/delete-project', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('projects').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setProjects(prevList);
          reportSyncFailure('Delete project failed', error);
          return false;
        }
      }
      setProjects(prevList);
      reportSyncFailure('Delete project failed', err);
      return false;
    }
  };

  const toggleProjectPublish = async (id: string): Promise<boolean> => {
    const target = projects.find((p) => p.id === id);
    if (!target) return false;
    const newPublished = !target.published;
    const updated = { ...target, published: newPublished, updated_at: new Date().toISOString() };
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    addActivityLog({
      action: 'publish',
      entity: 'project',
      title: `${newPublished ? 'Published' : 'Unpublished'} Project: ${target.title}`,
      details: `Visibility changed to ${newPublished ? 'Published (Live)' : 'Draft'}`,
    });
    try {
      await apiPost('/api/admin/toggle-project-publish', { id, published: newPublished });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('projects').update({ published: newPublished }).eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setProjects((prev) => prev.map((p) => (p.id === id ? target : p)));
          reportSyncFailure('Toggle publish failed', error);
          return false;
        }
      }
      setProjects((prev) => prev.map((p) => (p.id === id ? target : p)));
      reportSyncFailure('Toggle publish failed', err);
      return false;
    }
  };

  const reorderTableItems = async (
    table: 'projects' | 'services' | 'skills' | 'experience' | 'social_links' | 'testimonials' | 'blog_posts',
    items: { id: string; sort_order: number }[]
  ): Promise<boolean> => {
    try {
      await apiPost('/api/admin/reorder-items', { table, items });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            reportSyncFailure(`Reorder ${table} failed`, new Error(authCheck.reason));
            return false;
          }
          try {
            for (const it of items) {
              const { error } = await client.from(table).update({ sort_order: it.sort_order }).eq('id', it.id);
              if (error) throw error;
            }
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          } catch (dbErr) {
            reportSyncFailure(`Reorder ${table} failed`, formatClientDbError(dbErr, authCheck.email));
            return false;
          }
        }
      }
      reportSyncFailure(`Reorder ${table} failed`, err);
      return false;
    }
  };

  const toggleProjectFeature = async (id: string): Promise<boolean> => {
    const target = projects.find((p) => p.id === id);
    if (!target) return false;
    const newFeatured = !target.featured;
    const updated = { ...target, featured: newFeatured, updated_at: new Date().toISOString() };
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    addActivityLog({
      action: 'update',
      entity: 'project',
      title: `${newFeatured ? 'Marked Featured' : 'Removed from Featured'}: ${target.title}`,
    });
    try {
      await apiPost('/api/admin/toggle-project-feature', { id, featured: newFeatured });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('projects').update({ featured: newFeatured }).eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setProjects((prev) => prev.map((p) => (p.id === id ? target : p)));
          reportSyncFailure('Feature toggle failed', error);
          return false;
        }
      }
      setProjects((prev) => prev.map((p) => (p.id === id ? target : p)));
      reportSyncFailure('Feature toggle failed', err);
      return false;
    }
  };

  const reorderProjects = async (newOrder: Project[]): Promise<boolean> => {
    const prevProjects = [...projects];
    const ordered = newOrder.map((p, idx) => ({ ...p, sort_order: idx + 1 }));
    setProjects(ordered);
    addActivityLog({
      action: 'update',
      entity: 'project',
      title: 'Reordered Portfolio Projects',
      details: `${ordered.length} projects re-indexed`,
    });
    const ok = await reorderTableItems(
      'projects',
      ordered.map((p) => ({ id: p.id, sort_order: p.sort_order }))
    );
    if (!ok) setProjects(prevProjects);
    return ok;
  };

  const saveService = async (service: Service): Promise<boolean> => {
    const prevServices = [...services];
    const exists = services.some((s) => s.id === service.id);
    const updated = { ...service, updated_at: new Date().toISOString() };
    if (exists) {
      setServices((prev) => prev.map((s) => (s.id === service.id ? updated : s)));
    } else {
      setServices((prev) => [...prev, updated]);
    }
    addActivityLog({
      action: exists ? 'update' : 'create',
      entity: 'service',
      title: `${exists ? 'Updated' : 'Created'} Service: ${service.title}`,
      details: `${service.description.substring(0, 45)}...`,
    });
    try {
      const res = await apiPost('/api/admin/save-service', updated);
      if (res?.service) {
        setServices((prev) =>
          prev.map((s) => (s.id === service.id ? { ...s, ...res.service } : s))
        );
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setServices(prevServices);
            reportSyncFailure('Service save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('services').upsert(updated, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setServices(prevServices);
          reportSyncFailure('Service save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setServices(prevServices);
      reportSyncFailure('Service save failed', err);
      return false;
    }
  };

  const deleteService = async (id: string): Promise<boolean> => {
    const target = services.find((s) => s.id === id);
    const prevList = [...services];
    setServices((prev) => prev.filter((s) => s.id !== id));
    addActivityLog({
      action: 'delete',
      entity: 'service',
      title: `Deleted Service: ${target?.title || id}`,
    });
    try {
      await apiPost('/api/admin/delete-service', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('services').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setServices(prevList);
          reportSyncFailure('Delete service failed', error);
          return false;
        }
      }
      setServices(prevList);
      reportSyncFailure('Delete service failed', err);
      return false;
    }
  };

  const reorderServices = async (newOrder: Service[]): Promise<boolean> => {
    const prevServices = [...services];
    const ordered = newOrder.map((s, idx) => ({ ...s, sort_order: idx + 1 }));
    setServices(ordered);
    addActivityLog({
      action: 'update',
      entity: 'service',
      title: 'Reordered Services',
    });
    const ok = await reorderTableItems(
      'services',
      ordered.map((s) => ({ id: s.id, sort_order: s.sort_order }))
    );
    if (!ok) setServices(prevServices);
    return ok;
  };

  const saveSkill = async (skill: Skill): Promise<boolean> => {
    const prevSkills = [...skills];
    const exists = skills.some((s) => s.id === skill.id);
    if (exists) {
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? skill : s)));
    } else {
      setSkills((prev) => [...prev, skill]);
    }
    try {
      const res = await apiPost('/api/admin/save-skill', skill);
      if (res?.skill) {
        setSkills((prev) =>
          prev.map((s) => (s.id === skill.id ? { ...s, ...res.skill } : s))
        );
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setSkills(prevSkills);
            reportSyncFailure('Skill save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('skills').upsert(skill, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setSkills(prevSkills);
          reportSyncFailure('Skill save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setSkills(prevSkills);
      reportSyncFailure('Skill save failed', err);
      return false;
    }
  };

  const deleteSkill = async (id: string): Promise<boolean> => {
    const prevList = [...skills];
    setSkills((prev) => prev.filter((s) => s.id !== id));
    try {
      await apiPost('/api/admin/delete-skill', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('skills').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setSkills(prevList);
          reportSyncFailure('Delete skill failed', error);
          return false;
        }
      }
      setSkills(prevList);
      reportSyncFailure('Delete skill failed', err);
      return false;
    }
  };

  const reorderSkills = async (newOrder: Skill[]): Promise<boolean> => {
    const prevSkills = [...skills];
    const ordered = newOrder.map((s, idx) => ({ ...s, sort_order: idx + 1 }));
    setSkills(ordered);
    const ok = await reorderTableItems(
      'skills',
      ordered.map((s) => ({ id: s.id, sort_order: s.sort_order }))
    );
    if (!ok) setSkills(prevSkills);
    return ok;
  };

  const saveExperience = async (exp: Experience): Promise<boolean> => {
    const prevExperience = [...experience];
    const exists = experience.some((e) => e.id === exp.id);
    const updated = { ...exp, updated_at: new Date().toISOString() };
    if (exists) {
      setExperience((prev) => prev.map((e) => (e.id === exp.id ? updated : e)));
    } else {
      setExperience((prev) => [...prev, updated]);
    }
    try {
      const res = await apiPost('/api/admin/save-experience', updated);
      if (res?.experience) {
        setExperience((prev) =>
          prev.map((e) => (e.id === exp.id ? { ...e, ...res.experience } : e))
        );
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setExperience(prevExperience);
            reportSyncFailure('Experience save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('experience').upsert(updated, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setExperience(prevExperience);
          reportSyncFailure('Experience save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setExperience(prevExperience);
      reportSyncFailure('Experience save failed', err);
      return false;
    }
  };

  const deleteExperience = async (id: string): Promise<boolean> => {
    const prevList = [...experience];
    setExperience((prev) => prev.filter((e) => e.id !== id));
    try {
      await apiPost('/api/admin/delete-experience', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('experience').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setExperience(prevList);
          reportSyncFailure('Delete experience failed', error);
          return false;
        }
      }
      setExperience(prevList);
      reportSyncFailure('Delete experience failed', err);
      return false;
    }
  };

  const reorderExperience = async (newOrder: Experience[]): Promise<boolean> => {
    const prevExperience = [...experience];
    const ordered = newOrder.map((e, idx) => ({ ...e, sort_order: idx + 1 }));
    setExperience(ordered);
    const ok = await reorderTableItems(
      'experience',
      ordered.map((e) => ({ id: e.id, sort_order: e.sort_order }))
    );
    if (!ok) setExperience(prevExperience);
    return ok;
  };

  const saveSocialLinks = async (links: SocialLink[]): Promise<boolean> => {
    const prevLinks = [...socialLinks];
    const normalized = links.map((l, idx) => ({ ...l, sort_order: idx + 1 }));
    setSocialLinks(normalized);
    addActivityLog({
      action: 'update',
      entity: 'social',
      title: 'Saved Social & Portfolio Links',
      details: `${normalized.length} links updated`,
    });
    try {
      const res = await apiPost('/api/admin/save-social', { links: normalized });
      if (Array.isArray(res?.links)) {
        setSocialLinks(res.links);
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setSocialLinks(prevLinks);
            reportSyncFailure('Social links save failed', new Error(authCheck.reason));
            return false;
          }
          try {
            const keepIds = new Set(normalized.map((l) => l.id));
            const { data: existing, error: selErr } = await client.from('social_links').select('id');
            if (selErr) throw selErr;
            if (Array.isArray(existing)) {
              const toDelete = existing.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
              if (toDelete.length > 0) {
                const { error: delErr } = await client.from('social_links').delete().in('id', toDelete);
                if (delErr) throw delErr;
              }
            }
            for (const l of normalized) {
              const { error: upErr } = await client.from('social_links').upsert(l, { onConflict: 'id' });
              if (upErr) throw upErr;
            }
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          } catch (dbErr) {
            setSocialLinks(prevLinks);
            reportSyncFailure('Social links save failed', formatClientDbError(dbErr, authCheck.email));
            return false;
          }
        }
      }
      setSocialLinks(prevLinks);
      reportSyncFailure('Social links save failed', err);
      return false;
    }
  };

  const reorderSocialLinks = async (newOrder: SocialLink[]): Promise<boolean> => {
    const prevLinks = [...socialLinks];
    const ordered = newOrder.map((s, idx) => ({ ...s, sort_order: idx + 1 }));
    setSocialLinks(ordered);
    const ok = await reorderTableItems(
      'social_links',
      ordered.map((s) => ({ id: s.id, sort_order: s.sort_order }))
    );
    if (!ok) setSocialLinks(prevLinks);
    return ok;
  };

  const saveTestimonial = async (testi: Testimonial): Promise<boolean> => {
    const prevTestimonials = [...testimonials];
    const updated: Testimonial = {
      ...testi,
      updated_at: new Date().toISOString(),
    };
    setTestimonials((prev) => {
      const idx = prev.findIndex((t) => t.id === testi.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [...prev, updated];
    });

    addActivityLog({
      action: 'update',
      entity: 'testimonial',
      title: `Saved Client Testimonial: ${testi.client_name}`,
      details: `${testi.company} (${testi.rating} Stars) - ${testi.published ? 'Published' : 'Draft'}`,
      user: 'Admin',
    });

    try {
      const res = await apiPost('/api/admin/save-testimonial', updated);
      if (res?.testimonial) {
        setTestimonials((prev) =>
          prev.map((t) => (t.id === testi.id ? { ...t, ...res.testimonial } : t))
        );
      }
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setTestimonials(prevTestimonials);
            reportSyncFailure('Testimonial save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('testimonials').upsert(updated, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setTestimonials(prevTestimonials);
          reportSyncFailure('Testimonial save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setTestimonials(prevTestimonials);
      reportSyncFailure('Testimonial save failed', err);
      return false;
    }
  };

  const deleteTestimonial = async (id: string): Promise<boolean> => {
    const target = testimonials.find((t) => t.id === id);
    const prevList = [...testimonials];
    setTestimonials((prev) => prev.filter((t) => t.id !== id));
    addActivityLog({
      action: 'delete',
      entity: 'testimonial',
      title: `Deleted Testimonial: ${target?.client_name || id}`,
      details: target ? `${target.company}` : undefined,
      user: 'Admin',
    });
    try {
      await apiPost('/api/admin/delete-testimonial', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('testimonials').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setTestimonials(prevList);
          reportSyncFailure('Delete testimonial failed', error);
          return false;
        }
      }
      setTestimonials(prevList);
      reportSyncFailure('Delete testimonial failed', err);
      return false;
    }
  };

  const toggleTestimonialPublish = async (id: string): Promise<boolean> => {
    const target = testimonials.find((t) => t.id === id);
    if (!target) return false;
    const updated = { ...target, published: !target.published, updated_at: new Date().toISOString() };
    return await saveTestimonial(updated);
  };

  const toggleTestimonialFeatured = async (id: string): Promise<boolean> => {
    const target = testimonials.find((t) => t.id === id);
    if (!target) return false;
    const updated = { ...target, featured: !target.featured, updated_at: new Date().toISOString() };
    return await saveTestimonial(updated);
  };

  const reorderTestimonials = async (newOrder: Testimonial[]): Promise<boolean> => {
    const prevTestimonials = [...testimonials];
    const ordered = newOrder.map((t, idx) => ({ ...t, sort_order: idx + 1 }));
    setTestimonials(ordered);
    addActivityLog({
      action: 'update',
      entity: 'testimonial',
      title: 'Reordered Client Testimonials',
    });
    const ok = await reorderTableItems(
      'testimonials',
      ordered.map((t) => ({ id: t.id, sort_order: t.sort_order }))
    );
    if (!ok) setTestimonials(prevTestimonials);
    return ok;
  };

  // Blog Post & Editorial CMS CRUD actions
  const saveBlogPost = async (
    post: BlogPost,
    opts?: { createRevision?: boolean; revisionNote?: string }
  ): Promise<boolean> => {
    const prevBlogPosts = [...blogPosts];
    const existing = blogPosts.find((b) => b.id === post.id);
    const isNew = !existing;
    const syncedBlocks =
      post.editor_mode === 'markdown'
        ? markdownToBlocks(post.content || '')
        : post.content_blocks;
    const metrics = calculateBlogMetrics(post.content || '', syncedBlocks, post.editor_mode);
    const derivedStatus = post.status || (post.published === false ? 'draft' : 'published');
    const derivedPublished = derivedStatus === 'published';
    const nextPrevSlugs = Array.from(
      new Set([
        ...(Array.isArray(existing?.previous_slugs) ? existing.previous_slugs : []),
        ...(Array.isArray(post.previous_slugs) ? post.previous_slugs : []),
        ...(existing?.slug && existing.slug !== post.slug ? [existing.slug] : []),
      ])
    ).filter((s) => s && s !== post.slug);

    const updated: BlogPost = {
      ...post,
      content_blocks: syncedBlocks,
      slug: slugifyBlogText(post.slug || post.title),
      category_slug: slugifyBlogText(post.category_slug || post.category, 'category'),
      author_slug: slugifyBlogText(post.author_slug || post.author_name || 'Anil Shrestha', 'author'),
      word_count: post.word_count ?? metrics.wordCount,
      reading_time: post.reading_time > 0 ? post.reading_time : metrics.readingTime,
      status: derivedStatus,
      published: derivedPublished,
      previous_slugs: nextPrevSlugs,
      display_options: post.display_options || existing?.display_options || {},
      updated_at: new Date().toISOString(),
      created_at: post.created_at || new Date().toISOString(),
      published_at: derivedPublished ? post.published_at || new Date().toISOString() : post.published_at,
    };

    setBlogPosts((prev) =>
      isNew ? [updated, ...prev] : prev.map((b) => (b.id === post.id ? updated : b))
    );
    addActivityLog({
      action: isNew ? 'create' : 'update',
      entity: 'blog',
      title: `${isNew ? 'Created' : 'Updated'} Blog Post: ${updated.title}`,
      details: `${updated.category} • ${updated.status}`,
    });

    try {
      const res = await apiPost('/api/admin/save-blog-post', {
        ...updated,
        createRevision: opts?.createRevision,
        revisionNote: opts?.revisionNote,
      });
      if (res?.post) {
        setBlogPosts((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...res.post } : b)));
      }
      if (isAdminRef.current) {
        loadAdminBootstrap().catch(() => {});
      }
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(res?.schemaWarning ? String(res.schemaWarning) : null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts(prevBlogPosts);
            reportSyncFailure('Blog post sync failed', new Error(authCheck.reason));
            return false;
          }
          let { error } = await client.from('blog_posts').upsert(updated, { onConflict: 'id' });
          let schemaWarningNote: string | null = null;
          if (
            error &&
            (error.code === '42703' || error.code === 'PGRST204' || /column|schema cache/i.test(error.message || ''))
          ) {
            const legacyRetry = await client
              .from('blog_posts')
              .upsert(pickLegacyBlogPostPayload(updated), { onConflict: 'id' });
            error = legacyRetry.error;
            if (!error) {
              schemaWarningNote =
                'Core article saved to Supabase, but extended blog columns need migration. Run Master SQL Migration in Settings.';
            }
          }
          if (!error) {
            if (opts?.createRevision !== false) {
              await client
                .from('blog_revisions')
                .insert({
                  id:
                    typeof crypto !== 'undefined' && crypto.randomUUID
                      ? crypto.randomUUID()
                      : `rev-${Date.now()}`,
                  post_id: updated.id,
                  title: updated.title,
                  subtitle: updated.subtitle || '',
                  excerpt: updated.excerpt,
                  content: updated.content,
                  content_blocks: updated.content_blocks || [],
                  status: derivedStatus,
                  revision_note: opts?.revisionNote || `Saved ${derivedStatus} snapshot`,
                  author_name: updated.author_name || 'Anil Shrestha',
                })
                .then(() => {}, () => {});
            }
            notifyBlogBroadcast();
            setIsCloudConnected(true);
            setLastSyncError(schemaWarningNote);
            return true;
          }
          setBlogPosts(prevBlogPosts);
          reportSyncFailure('Blog post sync failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogPosts(prevBlogPosts);
      reportSyncFailure('Blog post sync failed', err);
      return false;
    }
  };

  const duplicateBlogPost = async (id: string): Promise<BlogPost | null> => {
    const source = blogPosts.find((b) => b.id === id);
    if (!source) return null;
    try {
      const res = await apiPost('/api/admin/duplicate-blog-post', { id });
      if (res?.post) {
        setBlogPosts((prev) => [res.post, ...prev]);
        notifyBlogBroadcast();
        setIsCloudConnected(true);
        setLastSyncError(res?.schemaWarning ? String(res.schemaWarning) : null);
        return res.post;
      }
    } catch (err) {
      if (!shouldFallbackToDirectClient(err)) {
        reportSyncFailure('Duplicate article failed', err);
        return null;
      }
    }
    const copyPost: BlogPost = {
      ...source,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `post-${Date.now()}`,
      title: `${source.title} (Copy)`,
      slug: `${source.slug}-copy-${Date.now().toString().slice(-4)}`,
      status: 'draft',
      published: false,
      published_at: undefined,
      scheduled_at: undefined,
      archived_at: undefined,
      deleted_at: null,
      featured: false,
      views_count: 0,
      previous_slugs: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const ok = await saveBlogPost(copyPost, { revisionNote: `Duplicated from "${source.title}"` });
    return ok ? copyPost : null;
  };

  const deleteBlogPost = async (id: string, permanent = false): Promise<boolean> => {
    const target = blogPosts.find((b) => b.id === id);
    const prevList = [...blogPosts];
    const now = new Date().toISOString();
    if (permanent) {
      setBlogPosts((prev) => prev.filter((b) => b.id !== id));
    } else {
      setBlogPosts((prev) =>
        prev.map((b) =>
          b.id === id ? { ...b, deleted_at: now, published: false, status: 'archived' } : b
        )
      );
    }
    addActivityLog({
      action: 'delete',
      entity: 'blog',
      title: `${permanent ? 'Permanently Deleted' : 'Moved to Trash'}: ${target?.title || id}`,
    });
    try {
      await apiPost('/api/admin/delete-blog-post', { id, permanent });
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts(prevList);
            reportSyncFailure('Delete blog post failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = permanent
            ? await client.from('blog_posts').delete().eq('id', id)
            : await client
                .from('blog_posts')
                .update({ deleted_at: now, published: false, status: 'archived', updated_at: now })
                .eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setBlogPosts(prevList);
          reportSyncFailure('Delete blog post failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogPosts(prevList);
      reportSyncFailure('Delete blog post failed', err);
      return false;
    }
  };

  const restoreBlogPost = async (id: string, status: 'draft' | 'published' = 'draft'): Promise<boolean> => {
    const prevList = [...blogPosts];
    const now = new Date().toISOString();
    setBlogPosts((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              deleted_at: null,
              archived_at: undefined,
              status,
              published: status === 'published',
              updated_at: now,
            }
          : b
      )
    );
    try {
      await apiPost('/api/admin/restore-blog-post', { id, status });
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts(prevList);
            reportSyncFailure('Restore blog post failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client
            .from('blog_posts')
            .update({
              deleted_at: null,
              archived_at: null,
              status,
              published: status === 'published',
              updated_at: now,
            })
            .eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setBlogPosts(prevList);
          reportSyncFailure('Restore blog post failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogPosts(prevList);
      reportSyncFailure('Restore blog post failed', err);
      return false;
    }
  };

  const bulkBlogAction = async (
    ids: string[],
    action: 'publish' | 'unpublish' | 'draft' | 'archive' | 'trash' | 'restore' | 'delete'
  ): Promise<boolean> => {
    if (ids.length === 0) return true;
    const prevList = [...blogPosts];
    const idSet = new Set(ids);
    const now = new Date().toISOString();

    setBlogPosts((prev) => {
      if (action === 'delete') return prev.filter((b) => !idSet.has(b.id));
      return prev.map((b) => {
        if (!idSet.has(b.id)) return b;
        if (action === 'trash') return { ...b, deleted_at: now, published: false, status: 'archived' };
        if (action === 'restore') return { ...b, deleted_at: null, archived_at: undefined, status: 'draft', published: false };
        if (action === 'publish') return { ...b, deleted_at: null, archived_at: undefined, status: 'published', published: true, published_at: b.published_at || now };
        if (action === 'archive') return { ...b, status: 'archived', published: false, archived_at: now };
        return { ...b, status: 'draft', published: false };
      });
    });

    try {
      await apiPost('/api/admin/bulk-blog-action', { ids, action });
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts(prevList);
            reportSyncFailure('Bulk blog action failed', new Error(authCheck.reason));
            return false;
          }
          let bulkErr: any = null;
          for (const id of ids) {
            let res: { error: any };
            if (action === 'delete') res = await client.from('blog_posts').delete().eq('id', id);
            else if (action === 'trash') res = await client.from('blog_posts').update({ deleted_at: now, published: false, status: 'archived' }).eq('id', id);
            else if (action === 'restore') res = await client.from('blog_posts').update({ deleted_at: null, archived_at: null, status: 'draft', published: false }).eq('id', id);
            else if (action === 'publish') res = await client.from('blog_posts').update({ deleted_at: null, archived_at: null, status: 'published', published: true, published_at: now }).eq('id', id);
            else if (action === 'archive') res = await client.from('blog_posts').update({ status: 'archived', published: false, archived_at: now }).eq('id', id);
            else res = await client.from('blog_posts').update({ status: 'draft', published: false }).eq('id', id);
            if (res.error) {
              bulkErr = res.error;
              break;
            }
          }
          if (!bulkErr) {
            notifyBlogBroadcast();
            return true;
          }
          setBlogPosts(prevList);
          reportSyncFailure('Bulk blog action failed', formatClientDbError(bulkErr, authCheck.email));
          return false;
        }
      }
      setBlogPosts(prevList);
      reportSyncFailure('Bulk blog action failed', err);
      return false;
    }
  };

  const toggleBlogPostPublish = async (id: string): Promise<boolean> => {
    const target = blogPosts.find((b) => b.id === id);
    if (!target) return false;
    const newPublished = !target.published;
    const updated: BlogPost = {
      ...target,
      status: newPublished ? 'published' : 'draft',
      published: newPublished,
      deleted_at: null,
      published_at: newPublished ? target.published_at || new Date().toISOString() : target.published_at,
      updated_at: new Date().toISOString(),
    };
    setBlogPosts((prev) => prev.map((b) => (b.id === id ? updated : b)));
    addActivityLog({
      action: 'publish',
      entity: 'blog',
      title: `${newPublished ? 'Published' : 'Unpublished'} Article: ${target.title}`,
    });
    try {
      await apiPost('/api/admin/toggle-blog-publish', { id, published: newPublished });
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
            reportSyncFailure('Blog publish toggle failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client
            .from('blog_posts')
            .update({ published: newPublished, status: updated.status, published_at: updated.published_at })
            .eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
          reportSyncFailure('Blog publish toggle failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
      reportSyncFailure('Blog publish toggle failed', err);
      return false;
    }
  };

  const toggleBlogPostFeature = async (id: string): Promise<boolean> => {
    const target = blogPosts.find((b) => b.id === id);
    if (!target) return false;
    const newFeatured = !target.featured;
    setBlogPosts((prev) => prev.map((b) => (b.id === id ? { ...b, featured: newFeatured } : b)));
    try {
      await apiPost('/api/admin/toggle-blog-feature', { id, featured: newFeatured });
      notifyBlogBroadcast();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
            reportSyncFailure('Blog feature toggle failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('blog_posts').update({ featured: newFeatured }).eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
          reportSyncFailure('Blog feature toggle failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogPosts((prev) => prev.map((b) => (b.id === id ? target : b)));
      reportSyncFailure('Blog feature toggle failed', err);
      return false;
    }
  };

  const reorderBlogPosts = async (newOrder: BlogPost[]): Promise<boolean> => {
    const prevBlogPosts = [...blogPosts];
    const ordered = newOrder.map((b, idx) => ({ ...b, sort_order: idx + 1 }));
    setBlogPosts(ordered);
    addActivityLog({
      action: 'update',
      entity: 'blog',
      title: 'Reordered Blog Articles',
    });
    const ok = await reorderTableItems(
      'blog_posts',
      ordered.map((b) => ({ id: b.id, sort_order: b.sort_order }))
    );
    if (!ok) setBlogPosts(prevBlogPosts);
    else notifyBlogBroadcast();
    return ok;
  };

  const saveBlogCategory = async (category: BlogCategory): Promise<boolean> => {
    const prev = [...blogCategories];
    const cleanCat: BlogCategory = {
      ...category,
      slug: slugifyBlogText(category.slug || category.name, 'category'),
      updated_at: new Date().toISOString(),
    };
    const isNew = !blogCategories.some((c) => c.id === cleanCat.id);
    setBlogCategories((list) =>
      isNew ? [...list, cleanCat] : list.map((c) => (c.id === cleanCat.id ? cleanCat : c))
    );
    try {
      const res = await apiPost('/api/admin/save-blog-category', cleanCat);
      if (res?.category) {
        setBlogCategories((list) => list.map((c) => (c.id === cleanCat.id ? res.category : c)));
      }
      notifyBlogBroadcast();
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_categories').upsert(cleanCat, { onConflict: 'id' });
          if (!error) {
            notifyBlogBroadcast();
            return true;
          }
        }
      }
      setBlogCategories(prev);
      reportSyncFailure('Category save failed', err);
      return false;
    }
  };

  const deleteBlogCategory = async (id: string): Promise<boolean> => {
    const prev = [...blogCategories];
    setBlogCategories((list) => list.filter((c) => c.id !== id));
    try {
      await apiPost('/api/admin/delete-blog-category', { id });
      notifyBlogBroadcast();
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_categories').delete().eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            return true;
          }
        }
      }
      setBlogCategories(prev);
      reportSyncFailure('Category delete failed', err);
      return false;
    }
  };

  const saveBlogTag = async (tag: BlogTag): Promise<boolean> => {
    const prev = [...blogTags];
    const cleanTag: BlogTag = {
      ...tag,
      slug: slugifyBlogText(tag.slug || tag.name, 'tag'),
    };
    const isNew = !blogTags.some((t) => t.id === cleanTag.id);
    setBlogTags((list) =>
      isNew ? [...list, cleanTag] : list.map((t) => (t.id === cleanTag.id ? cleanTag : t))
    );
    try {
      const res = await apiPost('/api/admin/save-blog-tag', cleanTag);
      if (res?.tag) {
        setBlogTags((list) => list.map((t) => (t.id === cleanTag.id ? res.tag : t)));
      }
      notifyBlogBroadcast();
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_tags').upsert(cleanTag, { onConflict: 'id' });
          if (!error) {
            notifyBlogBroadcast();
            return true;
          }
        }
      }
      setBlogTags(prev);
      reportSyncFailure('Tag save failed', err);
      return false;
    }
  };

  const deleteBlogTag = async (id: string): Promise<boolean> => {
    const prev = [...blogTags];
    setBlogTags((list) => list.filter((t) => t.id !== id));
    try {
      await apiPost('/api/admin/delete-blog-tag', { id });
      notifyBlogBroadcast();
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_tags').delete().eq('id', id);
          if (!error) {
            notifyBlogBroadcast();
            return true;
          }
        }
      }
      setBlogTags(prev);
      reportSyncFailure('Tag delete failed', err);
      return false;
    }
  };

  const uploadBlogMediaFile = async (
    file: File,
    opts?: { folder?: string; caption?: string; credit?: string; alt_text?: string; focal_point?: string }
  ): Promise<{ success: boolean; item?: BlogMediaItem; error?: string }> => {
    const normalizedMime = inferUploadMimeType(file);
    const altText = opts?.alt_text || file.name.split('.')[0].replace(/[_-]/g, ' ') || 'Blog image';
    const folder = opts?.folder || 'general';
    const MAX_SERVER_JSON_BYTES = 2_600_000;

    let uploadTarget: File | Blob = file;
    let svgText = '';
    if (normalizedMime === 'image/svg+xml') {
      const rawText = await file.text();
      svgText = sanitizeSvgMarkup(rawText);
      uploadTarget = new Blob([svgText], { type: 'image/svg+xml' });
    }

    // Measure image dimensions safely in browser via object URL (avoids large base64 spikes on mobile)
    let width: number | undefined;
    let height: number | undefined;
    if (normalizedMime.startsWith('image/') && normalizedMime !== 'image/svg+xml') {
      try {
        const objUrl = URL.createObjectURL(uploadTarget);
        try {
          const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
            img.onerror = reject;
            img.src = objUrl;
          });
          width = dims.w;
          height = dims.h;
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      } catch {}
    }

    const readBase64 = async (): Promise<string> => {
      if (normalizedMime === 'image/svg+xml') {
        return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;
      }
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Could not read file data'));
        reader.readAsDataURL(uploadTarget);
      });
    };

    const uploadDirectToSupabase = async (): Promise<{ success: boolean; item?: BlogMediaItem; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) {
        return { success: false, error: 'Supabase client is not configured.' };
      }
      const authCheck = await ensureDirectSupabaseSession(client);
      if (!authCheck.ok) return { success: false, error: authCheck.reason };

      const randSuffix = Math.random().toString(36).slice(2, 7);
      const storagePath = `blog/${folder}/${Date.now()}-${randSuffix}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const { error: stErr } = await client.storage
        .from('portfolio-media')
        .upload(storagePath, uploadTarget, { contentType: normalizedMime, upsert: false });
      if (stErr) {
        const formatted = formatClientDbError(stErr, authCheck.email);
        const msg = `Supabase Storage upload failed: ${formatted.message}`;
        reportSyncFailure('Blog media upload failed', new Error(msg));
        return { success: false, error: msg };
      }

      const { data: urlData } = client.storage.from('portfolio-media').getPublicUrl(storagePath);
      const publicUrl = urlData?.publicUrl;
      if (!publicUrl) {
        return { success: false, error: 'Upload succeeded but public URL could not be resolved.' };
      }

      const item: BlogMediaItem = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `bm-${Date.now()}-${randSuffix}`,
        filename: storagePath,
        original_name: file.name,
        url: publicUrl,
        storage_path: storagePath,
        file_size: uploadTarget.size || file.size,
        mime_type: normalizedMime,
        width,
        height,
        focal_point: opts?.focal_point || '50% 50%',
        alt_text: altText,
        caption: opts?.caption || '',
        credit: opts?.credit || '',
        folder,
        used_in_post_ids: [],
        created_at: new Date().toISOString(),
      };

      // Try server metadata save first (small JSON, supports service_role + auto-heal), else direct Supabase table
      let savedItem: BlogMediaItem = item;
      try {
        const metaRes = await apiPost('/api/admin/save-blog-media', item);
        if (metaRes?.item) savedItem = metaRes.item;
      } catch {
        const { error: bmErr } = await client.from('blog_media').upsert(item, { onConflict: 'id' });
        if (bmErr) {
          await client
            .from('media')
            .upsert(
              {
                id: item.id,
                filename: storagePath,
                original_name: file.name,
                url: publicUrl,
                file_size: item.file_size,
                mime_type: normalizedMime,
                dimensions: width && height ? `${width}×${height}` : 'Standard',
                alt_text: altText,
                created_at: item.created_at,
              },
              { onConflict: 'id' }
            )
            .then(() => {}, () => {});
        }
      }

      setBlogMedia((prev) => [savedItem, ...prev]);
      setIsCloudConnected(true);
      setLastSyncError(null);
      return { success: true, item: savedItem };
    };

    if ((uploadTarget.size || file.size) > MAX_SERVER_JSON_BYTES) {
      const directRes = await uploadDirectToSupabase();
      if (directRes.success) return directRes;
      // If direct upload hit RLS on local dev server, let server attempt with service_role
      if (!/row-level security|permission denied|bucket not found/i.test(directRes.error || '')) {
        return directRes;
      }
    }

    try {
      const base64 = await readBase64();
      const res = await apiPost('/api/admin/upload-blog-media', {
        filename: file.name,
        mime_type: normalizedMime,
        base64,
        folder,
        caption: opts?.caption,
        credit: opts?.credit,
        alt_text: altText,
        focal_point: opts?.focal_point || '50% 50%',
        width,
        height,
      });
      if (res?.item) {
        setBlogMedia((prev) => [res.item, ...prev]);
        setIsCloudConnected(true);
        setLastSyncError(null);
        return { success: true, item: res.item };
      }
      return { success: false, error: 'Upload returned empty asset' };
    } catch (err: any) {
      if (shouldFallbackToDirectClient(err)) {
        const directRes = await uploadDirectToSupabase();
        if (directRes.success || directRes.error) return directRes;
      }
      return { success: false, error: err?.message || 'Blog media upload failed' };
    }
  };

  const saveBlogMediaItem = async (item: BlogMediaItem): Promise<boolean> => {
    const prev = [...blogMedia];
    setBlogMedia((list) => list.map((m) => (m.id === item.id ? item : m)));
    try {
      await apiPost('/api/admin/save-blog-media', item);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogMedia(prev);
            reportSyncFailure('Blog media metadata save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('blog_media').upsert(item, { onConflict: 'id' });
          if (!error) return true;
          setBlogMedia(prev);
          reportSyncFailure('Blog media metadata save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogMedia(prev);
      reportSyncFailure('Blog media metadata save failed', err);
      return false;
    }
  };

  const deleteBlogMediaItem = async (id: string): Promise<boolean> => {
    const target = blogMedia.find((m) => m.id === id);
    const prev = [...blogMedia];
    setBlogMedia((list) => list.filter((m) => m.id !== id));
    try {
      await apiPost('/api/admin/delete-blog-media', { id, filename: target?.filename });
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setBlogMedia(prev);
            reportSyncFailure('Delete blog media failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('blog_media').delete().eq('id', id);
          if (!error) {
            if (target?.filename && !target.filename.includes('..')) {
              await client.storage.from('portfolio-media').remove([target.filename]).catch(() => {});
            }
            return true;
          }
          setBlogMedia(prev);
          reportSyncFailure('Delete blog media failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setBlogMedia(prev);
      reportSyncFailure('Delete blog media failed', err);
      return false;
    }
  };

  const restoreBlogRevision = async (revisionId: string): Promise<BlogPost | null> => {
    const rev = blogRevisions.find((r) => r.id === revisionId);
    try {
      const res = await apiPost('/api/admin/restore-blog-revision', { revisionId });
      if (res?.post) {
        setBlogPosts((prev) => prev.map((p) => (p.id === res.post.id ? res.post : p)));
        notifyBlogBroadcast();
        return res.post;
      }
    } catch (err) {
      if (!shouldFallbackToDirectClient(err)) {
        reportSyncFailure('Restore revision failed', err);
        return null;
      }
    }
    if (rev) {
      const target = blogPosts.find((p) => p.id === rev.post_id);
      if (target) {
        const updated: BlogPost = {
          ...target,
          title: rev.title,
          subtitle: rev.subtitle,
          excerpt: rev.excerpt || target.excerpt,
          content: rev.content,
          content_blocks: rev.content_blocks || target.content_blocks,
        };
        const ok = await saveBlogPost(updated, { revisionNote: 'Restored earlier revision' });
        return ok ? updated : null;
      }
    }
    return null;
  };

  const submitBlogComment = async (input: {
    post_id: string;
    author_name: string;
    author_email?: string;
    body: string;
    _hp?: string;
  }): Promise<{ success: boolean; comment?: BlogComment; error?: string }> => {
    try {
      const res = await fetch('/api/blog/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.comment) {
        setBlogComments((prev) => [...prev, data.comment]);
        return { success: true, comment: data.comment };
      }
      if (res.status < 500 && res.status !== 404) {
        return { success: false, error: data?.error || 'Could not post comment.' };
      }
    } catch {}

    const client = getSupabaseClient();
    if (client) {
      const newComment: BlogComment = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `cmt-${Date.now()}`,
        post_id: input.post_id,
        author_name: input.author_name.trim().slice(0, 80),
        author_email: input.author_email?.trim().slice(0, 120),
        body: input.body.trim().slice(0, 2000),
        approved: true,
        created_at: new Date().toISOString(),
      };
      const { error } = await client.from('blog_comments').insert(newComment);
      if (!error) {
        setBlogComments((prev) => [...prev, newComment]);
        return { success: true, comment: newComment };
      }
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Comments are temporarily unavailable.' };
  };

  const moderateBlogComment = async (id: string, approved: boolean): Promise<boolean> => {
    const prev = [...blogComments];
    setBlogComments((list) => list.map((c) => (c.id === id ? { ...c, approved } : c)));
    try {
      await apiPost('/api/admin/moderate-blog-comment', { id, approved });
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_comments').update({ approved }).eq('id', id);
          if (!error) return true;
        }
      }
      setBlogComments(prev);
      reportSyncFailure('Comment moderation failed', err);
      return false;
    }
  };

  const deleteBlogComment = async (id: string): Promise<boolean> => {
    const prev = [...blogComments];
    setBlogComments((list) => list.filter((c) => c.id !== id));
    try {
      await apiPost('/api/admin/delete-blog-comment', { id });
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('blog_comments').delete().eq('id', id);
          if (!error) return true;
        }
      }
      setBlogComments(prev);
      reportSyncFailure('Comment delete failed', err);
      return false;
    }
  };

  const toggleBlogBookmark = async (postId: string): Promise<boolean> => {
    const currentlySaved = bookmarkedPostIds.includes(postId);
    const nextSaved = !currentlySaved;
    setBookmarkedPostIds((prev) =>
      nextSaved ? Array.from(new Set([...prev, postId])) : prev.filter((id) => id !== postId)
    );
    let visitorKey = '';
    try {
      visitorKey = localStorage.getItem(STORAGE_KEYS.BLOG_VISITOR_KEY) || '';
      if (!visitorKey) {
        visitorKey = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(STORAGE_KEYS.BLOG_VISITOR_KEY, visitorKey);
      }
    } catch {
      visitorKey = 'anonymous-browser';
    }
    try {
      await fetch('/api/blog/bookmarks/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-visitor-key': visitorKey },
        body: JSON.stringify({ post_id: postId, visitor_key: visitorKey }),
      });
    } catch {}
    return nextSaved;
  };

  const trackBlogPostView = async (postId: string): Promise<void> => {
    try {
      await fetch(`/api/blog/posts/${encodeURIComponent(postId)}/view`, { method: 'POST' });
    } catch {}
  };

  const ensureBlogPostHydrated = async (slugOrId: {
    id?: string;
    slug?: string;
  }): Promise<BlogPost | null> => {
    const cleanId = (slugOrId.id || '').trim();
    const cleanSlug = (slugOrId.slug || '').trim().toLowerCase();
    const dedupeKey = cleanId || cleanSlug;
    if (!dedupeKey || hydratingPostsRef.current.has(dedupeKey)) return null;
    hydratingPostsRef.current.add(dedupeKey);
    try {
      let hydrated: BlogPost | null = null;
      if (cleanSlug) {
        try {
          const res = await fetch(`/api/blog/posts/${encodeURIComponent(cleanSlug)}`, {
            cache: 'no-store',
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload?.post) hydrated = payload.post as BlogPost;
          }
        } catch {}
      }

      if (!hydrated) {
        const client = getSupabaseClient();
        if (client) {
          const query = cleanId
            ? client.from('blog_posts').select('*').eq('id', cleanId).maybeSingle()
            : client.from('blog_posts').select('*').eq('slug', cleanSlug).maybeSingle();
          const { data } = await query;
          if (data) hydrated = data as BlogPost;
        }
      }

      if (hydrated && (isAdminRef.current || isBlogPostPubliclyLive(hydrated))) {
        setBlogPosts((prev) => {
          const exists = prev.some((b) => b.id === hydrated!.id);
          return exists
            ? prev.map((b) => (b.id === hydrated!.id ? mergeDefinedFields(b, hydrated!) : b))
            : [hydrated!, ...prev];
        });
        return hydrated;
      }
      return null;
    } finally {
      hydratingPostsRef.current.delete(dedupeKey);
    }
  };

  const addMediaItem = async (item: MediaItem): Promise<boolean> => {
    const prevMedia = [...media];
    setMedia((prev) => [item, ...prev]);
    try {
      await apiPost('/api/admin/save-media', item);
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setMedia(prevMedia);
            reportSyncFailure('Media save failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('media').upsert(item, { onConflict: 'id' });
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setMedia(prevMedia);
          reportSyncFailure('Media save failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setMedia(prevMedia);
      reportSyncFailure('Media save failed', err);
      return false;
    }
  };

  const deleteMediaItem = async (id: string): Promise<boolean> => {
    const target = media.find((m) => m.id === id);
    const prevList = [...media];
    setMedia((prev) => prev.filter((m) => m.id !== id));
    try {
      await apiPost('/api/admin/delete-media', { id, filename: target?.filename });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setMedia(prevList);
            reportSyncFailure('Media delete failed', new Error(authCheck.reason));
            return false;
          }
          const { error } = await client.from('media').delete().eq('id', id);
          if (!error) {
            if (target?.filename && !target.filename.includes('..') && !target.filename.includes('/')) {
              await client.storage.from('portfolio-media').remove([target.filename]).catch(() => {});
            }
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setMedia(prevList);
          reportSyncFailure('Media delete failed', formatClientDbError(error, authCheck.email));
          return false;
        }
      }
      setMedia(prevList);
      reportSyncFailure('Media delete failed', err);
      return false;
    }
  };

  const uploadMediaFile = async (
    file: File
  ): Promise<{ success: boolean; item?: MediaItem; error?: string }> => {
    const normalizedMime = inferUploadMimeType(file);
    const altText = file.name.split('.')[0].replace(/[_-]/g, ' ') || 'Portfolio media';
    const dimensions = normalizedMime.startsWith('image/') ? 'Standard' : 'Document';
    const MAX_SERVER_JSON_BYTES = 2_600_000;

    let uploadTarget: File | Blob = file;
    let svgText = '';
    if (normalizedMime === 'image/svg+xml') {
      const rawText = await file.text();
      svgText = sanitizeSvgMarkup(rawText);
      uploadTarget = new Blob([svgText], { type: 'image/svg+xml' });
    }

    const readBase64 = async (): Promise<string> => {
      if (normalizedMime === 'image/svg+xml') {
        return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;
      }
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Could not read file data'));
        reader.readAsDataURL(uploadTarget);
      });
    };

    const uploadDirectToSupabase = async (backendErr?: any): Promise<{ success: boolean; item?: MediaItem; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) {
        const errMessage = backendErr?.message || 'Supabase client is not configured.';
        reportSyncFailure('Media upload failed', new Error(errMessage));
        return { success: false, error: errMessage };
      }

      const authCheck = await ensureDirectSupabaseSession(client);
      if (!authCheck.ok) {
        const msg = authCheck.reason || 'Admin session required to upload media.';
        reportSyncFailure('Media upload failed', new Error(msg));
        return { success: false, error: msg };
      }

      const randSuffix = Math.random().toString(36).slice(2, 7);
      const cleanFileName = `${Date.now()}-${randSuffix}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const { error: storageErr } = await client.storage
        .from('portfolio-media')
        .upload(cleanFileName, uploadTarget, {
          contentType: normalizedMime,
          upsert: false,
        });

      if (storageErr) {
        const formatted = formatClientDbError(storageErr, authCheck.email);
        const msg = `Supabase Storage upload failed: ${formatted.message}`;
        reportSyncFailure('Media upload failed', new Error(msg));
        return { success: false, error: msg };
      }

      const { data: urlData } = client.storage.from('portfolio-media').getPublicUrl(cleanFileName);
      const publicUrl = urlData?.publicUrl;
      if (!publicUrl) {
        const msg = 'Upload succeeded but public URL could not be resolved.';
        reportSyncFailure('Media upload failed', new Error(msg));
        return { success: false, error: msg };
      }

      const itemId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `media-${Date.now()}-${randSuffix}`;

      const mediaRecord: MediaItem = {
        id: itemId,
        filename: cleanFileName,
        original_name: file.name,
        url: publicUrl,
        file_size: uploadTarget.size || file.size,
        mime_type: normalizedMime,
        dimensions,
        alt_text: altText,
        created_at: new Date().toISOString(),
      };

      // Try tiny metadata POST to /api/admin/save-media first (uses service_role + auto-heal if server is available)
      let finalItem: MediaItem | null = null;
      try {
        const metaRes = await apiPost('/api/admin/save-media', mediaRecord);
        if (metaRes?.item) finalItem = metaRes.item;
      } catch {
        const { data: savedData, error: dbErr } = await client
          .from('media')
          .upsert(mediaRecord, { onConflict: 'id' })
          .select()
          .maybeSingle();

        if (dbErr) {
          const msg = `File uploaded to storage, but media record save failed: ${dbErr.message}`;
          reportSyncFailure('Media upload failed', dbErr);
          return { success: false, error: msg };
        }
        finalItem = (savedData as MediaItem) || mediaRecord;
      }

      const resolvedItem = finalItem || mediaRecord;
      setMedia((prev) => [resolvedItem, ...prev]);
      setIsCloudConnected(true);
      setLastSyncError(null);
      return { success: true, item: resolvedItem };
    };

    // For files above Vercel's safe serverless JSON limit (~2.6 MB raw -> ~3.5 MB base64),
    // upload directly to Supabase Storage first to avoid 413 Payload Too Large errors.
    if ((uploadTarget.size || file.size) > MAX_SERVER_JSON_BYTES) {
      const directRes = await uploadDirectToSupabase();
      if (directRes.success) return directRes;
      if (!/row-level security|permission denied|bucket not found/i.test(directRes.error || '')) {
        return directRes;
      }
    }

    try {
      const base64 = await readBase64();
      const res = await apiPost('/api/admin/upload-media', {
        filename: file.name,
        mime_type: normalizedMime,
        base64,
        dimensions,
        alt_text: altText,
      });

      if (res?.item) {
        setMedia((prev) => [res.item, ...prev]);
        setIsCloudConnected(true);
        setLastSyncError(null);
        return { success: true, item: res.item };
      }
      return { success: false, error: 'Upload returned empty item' };
    } catch (err: any) {
      if (shouldFallbackToDirectClient(err)) {
        return await uploadDirectToSupabase(err);
      }
      const errMessage = err?.message || 'Upload to Supabase Storage failed.';
      reportSyncFailure('Media upload failed', err);
      return { success: false, error: errMessage };
    }
  };

  const updateSiteSettings = async (settings: SiteSettings): Promise<boolean> => {
    const prevSettings = { ...siteSettings };
    const updated = { ...settings, updated_at: new Date().toISOString() };
    setSiteSettings(updated);
    addActivityLog({
      action: 'update',
      entity: 'settings',
      title: 'Updated Site Content, Layout & Settings',
      details: `Site Name: ${updated.site_name} • Indexing: ${updated.allow_indexing ? 'Permitted' : 'Disallowed'}`,
    });

    try {
      const res = await apiPost('/api/admin/save-settings', updated);
      if (res?.siteSettings) {
        const unpacked = applyExtendedSettings(res.siteSettings);
        const mergedState = { ...updated, ...unpacked } as SiteSettings;
        setSiteSettings(mergedState);
        try {
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(mergedState));
        } catch {}
      }
      setIsCloudConnected(true);
      setLastSyncError(res?.extendedColumnWarning ? String(res.extendedColumnWarning) : null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const authCheck = await ensureDirectSupabaseSession(client);
          if (!authCheck.ok) {
            setSiteSettings(prevSettings);
            reportSyncFailure('Settings sync failed', new Error(authCheck.reason));
            return false;
          }
          const dbPayload = buildDbSettingsPayload(updated);
          const { error: fullErr } = await client.from('site_settings').upsert(dbPayload, { onConflict: 'id' });
          if (!fullErr) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          const isMissingCol =
            fullErr.code === '42703' ||
            fullErr.code === 'PGRST204' ||
            /column|schema cache/i.test(fullErr.message || '');
          if (!isMissingCol) {
            setSiteSettings(prevSettings);
            reportSyncFailure('Settings sync failed', formatClientDbError(fullErr, authCheck.email));
            return false;
          }
          const { error: baseErr } = await client.from('site_settings').upsert(
            {
              id: dbPayload.id,
              site_name: dbPayload.site_name,
              ga_id: dbPayload.ga_id,
              google_site_verification: dbPayload.google_site_verification,
              contact_email: dbPayload.contact_email,
              allow_indexing: dbPayload.allow_indexing,
              maintenance_mode: dbPayload.maintenance_mode,
              updated_at: dbPayload.updated_at,
            },
            { onConflict: 'id' }
          );
          if (!baseErr) {
            setIsCloudConnected(true);
            setLastSyncError('Core settings saved, but extended layout columns require running Master SQL Migration in Settings.');
            return true;
          }
          setSiteSettings(prevSettings);
          reportSyncFailure('Settings sync failed', formatClientDbError(baseErr, authCheck.email));
          return false;
        }
      }
      setSiteSettings(prevSettings);
      reportSyncFailure('Settings sync failed', err);
      return false;
    }
  };

  const submitContactMessage = async (
    msg: Omit<ContactMessage, 'id' | 'status' | 'created_at'>
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500 && res.status !== 404) {
          return { success: false, error: resData.error || `Submission failed with status ${res.status}` };
        }
        throw new Error(resData.error || `Submission failed with status ${res.status}`);
      }

      // If current user is authenticated admin, refresh inquiries list
      if (user?.role === 'admin') {
        refreshInquiries().catch(() => {});
      }

      return { success: true };
    } catch (err: any) {
      console.warn('[DataContext] /api/contact error, trying direct client:', err);
      const client = getSupabaseClient();
      if (client) {
        try {
          const payload: Record<string, any> = {
            name: msg.name,
            email: msg.email || '',
            phone: msg.phone || null,
            subject: msg.subject,
            message: msg.message,
            services: msg.services || null,
            status: 'unread',
          };
          let { error } = await client.from('contact_messages').insert(payload);
          if (error) {
            const msgWithPhone = msg.phone
              ? `Phone: ${msg.phone}\n${msg.message}`
              : msg.message;
            const retryPayload = {
              name: msg.name,
              email: msg.email || (msg.phone ? `phone:${msg.phone}` : ''),
              subject: msg.subject,
              message: msgWithPhone,
              services: msg.services || null,
              status: 'unread',
            };
            const retry = await client.from('contact_messages').insert(retryPayload);
            error = retry.error;
          }

          if (error) throw error;
          if (user?.role === 'admin') {
            refreshInquiries().catch(() => {});
          }
          return { success: true };
        } catch (subErr: any) {
          return { success: false, error: subErr.message || 'Unable to submit message. Please try again.' };
        }
      }
      return { success: false, error: err.message || 'Unable to submit message.' };
    }
  };

  const updateMessageStatus = async (
    id: string,
    status: ContactMessage['status']
  ): Promise<boolean> => {
    const prevMessages = [...contactMessages];
    setContactMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status } : m))
    );
    try {
      await apiFetch('/api/admin/inquiry-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('contact_messages').update({ status }).eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setContactMessages(prevMessages);
          reportSyncFailure('Update inquiry status failed', error);
          return false;
        }
      }
      setContactMessages(prevMessages);
      reportSyncFailure('Update inquiry status failed', err);
      return false;
    }
  };

  const deleteContactMessage = async (id: string): Promise<boolean> => {
    const prevMessages = [...contactMessages];
    setContactMessages((prev) => prev.filter((m) => m.id !== id));
    try {
      await apiPost('/api/admin/delete-inquiry', { id });
      setIsCloudConnected(true);
      setLastSyncError(null);
      return true;
    } catch (err) {
      if (shouldFallbackToDirectClient(err)) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.from('contact_messages').delete().eq('id', id);
          if (!error) {
            setIsCloudConnected(true);
            setLastSyncError(null);
            return true;
          }
          setContactMessages(prevMessages);
          reportSyncFailure('Delete inquiry failed', error);
          return false;
        }
      }
      setContactMessages(prevMessages);
      reportSyncFailure('Delete inquiry failed', err);
      return false;
    }
  };

  const saveCookieConsent = (prefs: Partial<CookiePreferences>) => {
    setCookieConsent((prev) => ({
      ...prev,
      ...prefs,
      hasConsented: true,
    }));
  };

  // Push all local portfolio state to Supabase so it becomes live across all devices worldwide
  const pushAllToSupabase = async (): Promise<{ success: boolean; message: string }> => {
    setIsLoading(true);
    try {
      const res = await apiPost('/api/admin/push-all', {
        profile,
        projects,
        services,
        skills,
        experience,
        socialLinks,
        siteSettings,
        media,
        testimonials,
        blogPosts,
        blogCategories,
        blogTags,
        blogMedia,
      });

      setIsCloudConnected(true);
      setLastSyncError(null);
      return {
        success: true,
        message:
          res.message ||
          `Successfully pushed all content to Supabase (${projects.length} projects, ${blogPosts.length} blog posts, ${services.length} services, ${skills.length} skills, ${testimonials.length} reviews, profile & settings).`,
      };
    } catch (err: any) {
      if (!shouldFallbackToDirectClient(err)) {
        reportSyncFailure('Push failed', err);
        return {
          success: false,
          message: err?.message || 'Push to Supabase failed.',
        };
      }
      console.warn('[DataContext] Backend push-all error, attempting client fallback:', err);
      const client = getSupabaseClient();
      if (!client) {
        reportSyncFailure('Push failed', err);
        return {
          success: false,
          message: `Push to Supabase failed: ${err.message || 'Network error'}.`,
        };
      }

      const authCheck = await ensureDirectSupabaseSession(client);
      if (!authCheck.ok) {
        const combinedMsg = `${err?.message ? `Backend sync failed (${err.message}). ` : ''}${authCheck.reason}`;
        reportSyncFailure('Push failed', new Error(combinedMsg));
        return {
          success: false,
          message: combinedMsg,
        };
      }

      try {
        const tableErrors: string[] = [];
        const check = async (table: string, promise: PromiseLike<{ error: any }>) => {
          const { error } = await promise;
          if (error) tableErrors.push(`${table}: ${error.message}`);
        };

        const { data: existingProfile } = await client.from('profiles').select('id').limit(1).maybeSingle();
        const profilePayload = {
          id: existingProfile?.id || profile.id,
          name: profile.name || 'Anil Shrestha',
          profession: profile.profession || 'Graphic Designer & UI/UX Specialist',
          headline: profile.headline || '',
          short_bio: profile.short_bio || '',
          long_bio: profile.long_bio || '',
          location: profile.location || 'Pokhara, Nepal',
          email: profile.email || 'inquiry@anilshrestha11.com.np',
          availability: profile.availability || 'Available for Hire & Projects',
          profile_image_url: profile.profile_image_url || null,
          hero_heading: profile.hero_heading || '',
          hero_description: profile.hero_description || '',
          primary_cta_label: profile.primary_cta_label || 'Explore My Work',
          primary_cta_url: profile.primary_cta_url || '/work',
          secondary_cta_label: profile.secondary_cta_label || 'View Services',
          secondary_cta_url: profile.secondary_cta_url || '/services',
          resume_url: profile.resume_url || '/resume',
          updated_at: new Date().toISOString(),
        };
        await check('profiles', client.from('profiles').upsert(profilePayload, { onConflict: 'id' }));

        if (projects.length > 0) {
          await check(
            'projects',
            client.from('projects').upsert(projects.map(buildDbProjectPayload), { onConflict: 'id' })
          );
        }
        if (services.length > 0) {
          const cleanServices = services.map((s) => ({
            id: s.id,
            title: s.title || 'Service Title',
            description: s.description || '',
            icon: s.icon || 'layout',
            custom_icon_url: s.custom_icon_url || null,
            deliverables: Array.isArray(s.deliverables) ? s.deliverables : [],
            featured: Boolean(s.featured),
            sort_order: typeof s.sort_order === 'number' ? s.sort_order : 0,
            active: s.active !== false,
            updated_at: new Date().toISOString(),
          }));
          await check('services', client.from('services').upsert(cleanServices, { onConflict: 'id' }));
        }
        if (skills.length > 0) {
          const cleanSkills = skills.map((sk) => ({
            id: sk.id,
            name: sk.name || 'Skill',
            category: sk.category || 'General',
            custom_icon_url: sk.custom_icon_url || null,
            sort_order: typeof sk.sort_order === 'number' ? sk.sort_order : 0,
          }));
          await check('skills', client.from('skills').upsert(cleanSkills, { onConflict: 'id' }));
        }
        if (experience.length > 0) {
          const cleanExperience = experience.map((exp) => ({
            id: exp.id,
            company: exp.company || 'Company',
            position: exp.position || 'Role',
            description: exp.description || null,
            start_date: exp.start_date || '2024',
            end_date: exp.end_date || null,
            current: Boolean(exp.current),
            location: exp.location || 'Nepal',
            sort_order: typeof exp.sort_order === 'number' ? exp.sort_order : 0,
            updated_at: new Date().toISOString(),
          }));
          await check('experience', client.from('experience').upsert(cleanExperience, { onConflict: 'id' }));
        }
        if (socialLinks.length > 0) {
          const cleanSocial = socialLinks.map((soc, idx) => ({
            id: soc.id,
            platform: soc.platform || 'Platform',
            url: soc.url || 'https://',
            custom_icon_url: soc.custom_icon_url || null,
            sort_order: typeof soc.sort_order === 'number' ? soc.sort_order : idx + 1,
            active: soc.active !== false,
          }));
          await check('social_links', client.from('social_links').upsert(cleanSocial, { onConflict: 'id' }));
        }
        if (testimonials.length > 0) {
          await check('testimonials', client.from('testimonials').upsert(testimonials, { onConflict: 'id' }));
        }
        if (blogPosts.length > 0) {
          await check('blog_posts', client.from('blog_posts').upsert(blogPosts, { onConflict: 'id' }));
        }

        const { data: existingSettingsRow } = await client
          .from('site_settings')
          .select('id')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        const dbPayload = buildDbSettingsPayload({
          ...siteSettings,
          id: existingSettingsRow?.id || siteSettings.id || 'settings-1',
        });
        const { error: settErr } = await client.from('site_settings').upsert(dbPayload, { onConflict: 'id' });
        if (settErr) {
          const { error: baseErr } = await client.from('site_settings').upsert(
            {
              id: dbPayload.id,
              site_name: dbPayload.site_name,
              ga_id: dbPayload.ga_id,
              google_site_verification: dbPayload.google_site_verification,
              contact_email: dbPayload.contact_email,
              allow_indexing: dbPayload.allow_indexing,
              maintenance_mode: dbPayload.maintenance_mode,
              updated_at: dbPayload.updated_at,
            },
            { onConflict: 'id' }
          );
          if (baseErr) tableErrors.push(`site_settings: ${baseErr.message}`);
        }

        if (tableErrors.length > 0) {
          const errText = tableErrors.join(' | ');
          const hasRlsError = /row-level security|permission denied|42501/i.test(errText);
          const backendHint = err?.message ? ` (Backend route error: ${err.message})` : '';
          const rlsHint = hasRlsError
            ? ` — Signed in as "${authCheck.email || 'unknown'}". Run the updated Master Migration SQL in Supabase SQL Editor (so public.is_admin() authorizes your account) or verify SUPABASE_SERVICE_ROLE_KEY on the server.`
            : '';
          const fullMsg = `Failed tables during Supabase sync: ${errText}${backendHint}${rlsHint}`;
          reportSyncFailure('Push failed', new Error(fullMsg));
          return {
            success: false,
            message: fullMsg,
          };
        }

        setIsCloudConnected(true);
        setLastSyncError(null);
        return {
          success: true,
          message: 'Pushed to Supabase via direct client connection.',
        };
      } catch (fallbackErr: any) {
        reportSyncFailure('Push failed', fallbackErr);
        return {
          success: false,
          message: `Failed to push to Supabase: ${fallbackErr.message || err.message}`,
        };
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Pull latest live state from Supabase
  const pullFromSupabase = async (): Promise<{ success: boolean; message: string }> => {
    setIsLoading(true);
    try {
      if (user?.role === 'admin') {
        const bootRes = await loadAdminBootstrap();
        if (bootRes.ok) {
          return { success: true, message: 'Pulled full admin + draft + public state from Supabase!' };
        }
      }
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (res.ok) {
        const apiData = await res.json();
        applyApiPayload(apiData);
        setIsCloudConnected(true);
        setLastSyncError(null);
        return { success: true, message: 'Successfully pulled latest live data from Supabase!' };
      }
      throw new Error(`Server returned HTTP ${res.status}`);
    } catch (err: any) {
      console.warn('Backend pull failed, attempting client fallback:', err);
      const client = getSupabaseClient();
      if (!client) {
        return { success: false, message: `Failed to load from Supabase: ${err.message}` };
      }
      try {
        const [
          { data: profData },
          { data: projData },
          { data: srvData },
          { data: skData },
          { data: expData },
          { data: socData },
          { data: settsData },
          testiRes,
          blogRes,
        ] = await Promise.all([
          client.from('profiles').select('*').limit(1).maybeSingle(),
          client.from('projects').select('*').order('sort_order', { ascending: true }),
          client.from('services').select('*').order('sort_order', { ascending: true }),
          client.from('skills').select('*').order('sort_order', { ascending: true }),
          client.from('experience').select('*').order('sort_order', { ascending: true }),
          client.from('social_links').select('*').order('sort_order', { ascending: true }),
          client.from('site_settings').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
          client.from('testimonials').select('*').order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
          client.from('blog_posts').select('*').order('sort_order', { ascending: true }).order('published_at', { ascending: false }).then((r) => r, () => ({ data: null })),
        ]);

        if (profData) setProfile((prev) => ({ ...prev, ...profData }));
        if (Array.isArray(projData)) setProjects(projData.map(normalizeProject));
        if (Array.isArray(srvData)) setServices(srvData);
        if (Array.isArray(skData)) setSkills(skData);
        if (Array.isArray(expData)) setExperience(expData);
        if (Array.isArray(socData)) setSocialLinks(socData);
        if (settsData) {
          setSiteSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...applyExtendedSettings(settsData),
          });
        }
        const liveTesti = (testiRes as any)?.data;
        if (Array.isArray(liveTesti)) setTestimonials(liveTesti);
        const liveBlogs = (blogRes as any)?.data;
        if (Array.isArray(liveBlogs)) setBlogPosts(liveBlogs);
        if (user?.role === 'admin') {
          refreshInquiries().catch(() => {});
        }
        setIsCloudConnected(true);
        setLastSyncError(null);
        return { success: true, message: 'Successfully pulled latest live data from Supabase!' };
      } catch (fallbackErr: any) {
        return { success: false, message: `Failed to load from Supabase: ${fallbackErr.message}` };
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Dedicated inquiry sync function: queries protected /api/admin/inquiries with Bearer token
  const refreshInquiries = async (): Promise<ContactMessage[]> => {
    try {
      const data = await apiFetch('/api/admin/inquiries');
      if (data && Array.isArray(data.messages)) {
        setContactMessages(data.messages);
        try {
          localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(data.messages));
        } catch {}
        return data.messages;
      }
    } catch (err) {
      console.warn('Backend /api/admin/inquiries fetch error, trying client fallback:', err);
    }
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data } = await client
          .from('contact_messages')
          .select('*')
          .order('created_at', { ascending: false });
        if (data && Array.isArray(data)) {
          setContactMessages(data);
          try {
            localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(data));
          } catch {}
          return data;
        }
      } catch {}
    }
    return contactMessages;
  };

  // Two-way synchronization of all content, settings, and inquiries
  const syncAllWithSupabase = async (): Promise<{ success: boolean; message: string }> => {
    setIsLoading(true);
    try {
      const pushRes = await pushAllToSupabase();
      if (!pushRes.success) return pushRes;
      const pullRes = await pullFromSupabase();
      if (!pullRes.success) return pullRes;
      await refreshInquiries();
      setIsCloudConnected(true);
      setLastSyncError(null);
      return {
        success: true,
        message: 'Successfully relinked and synchronized all portfolio content and inquiries with Supabase!',
      };
    } catch (err: any) {
      return {
        success: false,
        message: `Sync failed: ${err.message || 'Unknown error'}`,
      };
    } finally {
      setIsLoading(false);
    }
  };

  // Configure Supabase credentials directly from the UI
  const configureSupabase = async (url: string, key: string): Promise<{ success: boolean; message: string }> => {
    saveSupabaseCredentials(url, key);
    const testResult = await testSupabaseConnection(url, key);
    if (testResult.success) {
      setIsCloudConnected(true);
      setLastSyncError(null);
      await pullFromSupabase();
      await refreshInquiries();
      return { success: true, message: 'Supabase connected and fully synchronized!' };
    } else {
      setIsCloudConnected(false);
      return { success: false, message: testResult.message };
    }
  };

  // Automatic Supabase Table & Column Updater + Optional Immediate Live Push
  const autoUpdateSupabaseSchema = async (opts?: {
    accessToken?: string;
    dbUrl?: string;
    pushAfter?: boolean;
  }) => {
    setIsLoading(true);
    try {
      const schemaRes = await apiPost('/api/admin/auto-update-schema', {
        ...(opts?.accessToken ? { accessToken: opts.accessToken.trim() } : {}),
        ...(opts?.dbUrl ? { dbUrl: opts.dbUrl.trim() } : {}),
      });

      addActivityLog({
        action: 'update',
        entity: 'settings',
        title: 'Ran Automatic Supabase Schema Updater',
        details: `Created/updated all 11 CMS tables & reloaded schema cache via ${schemaRes.method || 'Supabase API'}.`,
      });

      let pushResult: { success: boolean; message: string } | undefined;
      if (opts?.pushAfter !== false) {
        pushResult = await pushAllToSupabase();
        if (pushResult.success) {
          await pullFromSupabase();
        } else {
          return {
            success: false,
            message: `Schema updated via ${schemaRes.method || 'Supabase API'}, but data push failed: ${pushResult.message}`,
            method: schemaRes.method,
            tables: schemaRes.tables,
            pushResult,
          };
        }
      } else {
        await pullFromSupabase();
      }

      setIsCloudConnected(true);
      setLastSyncError(null);

      return {
        success: true,
        message: schemaRes.message || 'Supabase tables & columns updated automatically!',
        method: schemaRes.method,
        tables: schemaRes.tables,
        pushResult,
      };
    } catch (err: any) {
      const isRouteMissing =
        err instanceof ApiRequestError && (err.status === 404 || err.status === 502);
      const msg = isRouteMissing
        ? 'The /api/admin/auto-update-schema serverless endpoint returned 404 on this deployment. Deploy the latest repository (with /api/index.ts and vercel.json) to Vercel, OR click "Copy Master SQL Migration" below and run it once in your Supabase SQL Editor.'
        : err?.message || 'Automatic schema update failed.';
      reportSyncFailure('Auto schema update failed', new Error(msg));
      return {
        success: false,
        message: msg,
      };
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DataContext.Provider
      value={{
        profile,
        projects,
        services,
        skills,
        experience,
        socialLinks,
        media,
        siteSettings,
        contactMessages,
        testimonials,
        blogPosts,
        blogCategories,
        blogTags,
        blogPostTags,
        blogMedia,
        blogRevisions,
        blogComments,
        bookmarkedPostIds,
        isLoading,
        isAuthChecking,
        isCloudConnected,
        lastSyncError,
        clearSyncError,
        authError,
        clearAuthError,
        user,
        isAdmin: user?.role === 'admin',
        login,
        logout,
        updateProfile,
        saveProject,
        deleteProject,
        toggleProjectPublish,
        toggleProjectFeature,
        reorderProjects,
        saveService,
        deleteService,
        reorderServices,
        saveSkill,
        deleteSkill,
        reorderSkills,
        saveExperience,
        deleteExperience,
        reorderExperience,
        saveSocialLinks,
        reorderSocialLinks,
        saveTestimonial,
        deleteTestimonial,
        toggleTestimonialPublish,
        toggleTestimonialFeatured,
        reorderTestimonials,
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
        uploadBlogMediaFile,
        saveBlogMediaItem,
        deleteBlogMediaItem,
        restoreBlogRevision,
        submitBlogComment,
        moderateBlogComment,
        deleteBlogComment,
        toggleBlogBookmark,
        trackBlogPostView,
        ensureBlogPostHydrated,
        addMediaItem,
        deleteMediaItem,
        uploadMediaFile,
        updateSiteSettings,
        submitContactMessage,
        updateMessageStatus,
        deleteContactMessage,
        cookieConsent,
        saveCookieConsent,
        activityLogs,
        addActivityLog,
        clearActivityLogs,
        createDatabaseSnapshot,
        restoreDatabaseSnapshot,
        refreshData: loadLiveState,
        pushAllToSupabase,
        pullFromSupabase,
        refreshInquiries,
        syncAllWithSupabase,
        configureSupabase,
        autoUpdateSupabaseSchema,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within a DataProvider');
  return context;
};
