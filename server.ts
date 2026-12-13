import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Helper to convert arbitrary string IDs (e.g. 'proj-1', 'profile-anil') into valid UUIDs
export function toUUID(str: string): string {
  if (!str) return crypto.randomUUID();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str)) {
    return str;
  }
  const hash = crypto.createHash('md5').update(String(str)).digest('hex');
  return [
    hash.substring(0, 8),
    hash.substring(8, 12),
    '4' + hash.substring(13, 16),
    '8' + hash.substring(17, 20),
    hash.substring(20, 32),
  ].join('-');
}

// Initialize Supabase Client with service role key for guaranteed administrative writes
function sanitizeSupabaseUrl(raw?: string): string {
  if (!raw) return 'https://fkkrbhljgknkabanfagt.supabase.co';
  const match = raw.match(/https:\/\/[a-z0-9-]+\.supabase\.co/i);
  return match ? match[0] : raw.replace(/[\]\)\(\[].*$/, '').trim();
}

const supabaseUrl = sanitizeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
);
const supabaseAnonKey = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZra3JiaGxqZ2tua2FiYW5mYWd0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE0NDk0NjYsImV4cCI6MjEwNzAyNTQ2Nn0.wIYf-wxEKRfOTQ7RHfuI2BEj3VvVkNgpIKEd2W04COQ'
).trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const supabaseKey = serviceRoleKey || supabaseAnonKey;

let supabase: SupabaseClient | null = null;
if (supabaseUrl && supabaseKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });
    console.log(
      `[Server] Supabase client initialized (${serviceRoleKey ? 'service_role' : 'anon+jwt'} mode) with endpoint:`,
      supabaseUrl
    );
  } catch (err) {
    console.warn('[Server] Supabase init warning:', err);
  }
}

function getScopedSupabase(token: string): SupabaseClient {
  if (serviceRoleKey && supabase) return supabase;
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: { persistSession: false },
  });
}

function getAdminDb(req: Request): SupabaseClient {
  return (req as any).supabaseAdmin || supabase!;
}

// Contact form rate-limiting store (sliding 10-minute window)
const contactRateLimits = new Map<string, number[]>();
function checkContactRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxAllowed = 5;
  const history = (contactRateLimits.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (history.length >= maxAllowed) {
    contactRateLimits.set(ip, history);
    return false;
  }
  history.push(now);
  contactRateLimits.set(ip, history);
  return true;
}

// Admin Authentication & Authorization Middleware
export async function authenticateAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Administrative session token required' });
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return res.status(401).json({ success: false, error: 'Malformed authorization token' });
  }

  if (!supabase) {
    return res.status(503).json({ success: false, error: 'Database service unavailable' });
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ success: false, error: 'Session expired or invalid. Please sign in again.' });
    }

    const adminDb = getScopedSupabase(token);
    const adminEmail = (process.env.ADMIN_EMAIL || 'anya.24x7@gmail.com').trim().toLowerCase();
    const userEmail = (user.email || '').trim().toLowerCase();
    const isExplicitAdminRole = user.app_metadata?.role === 'admin' || user.user_metadata?.role === 'admin';

    let isAuthorized = userEmail === adminEmail || userEmail === 'inquiry@anilshrestha11.com.np' || isExplicitAdminRole;

    if (!isAuthorized) {
      const { data: prof } = await adminDb.from('profiles').select('email').limit(1).maybeSingle();
      const profEmail = (prof?.email || '').trim().toLowerCase();
      if (profEmail && userEmail === profEmail) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({ success: false, error: 'Forbidden: administrative privileges required' });
    }

    (req as any).adminUser = user;
    (req as any).adminToken = token;
    (req as any).supabaseAdmin = adminDb;
    next();
  } catch (err: any) {
    console.error('[Server] Admin auth verification exception:', err);
    return res.status(401).json({ success: false, error: 'Authentication verification failure' });
  }
}

// Field sanitizers matching Supabase PostgreSQL column constraints
function normalizeProjectOut(p: any) {
  if (!p) return p;
  return {
    ...p,
    shortDescription: p.shortDescription ?? p.short_description ?? '',
    fullDescription: p.fullDescription ?? p.full_description ?? '',
  };
}

function sanitizeProject(p: any) {
  return {
    id: toUUID(p.id),
    title: p.title || 'Untitled Project',
    slug: p.slug || 'project-' + Date.now(),
    category: p.category || 'Graphic Design',
    subcategory: p.subcategory || null,
    tags: Array.isArray(p.tags) ? p.tags : [],
    description: p.description || '',
    short_description: p.shortDescription ?? p.short_description ?? null,
    full_description: p.fullDescription ?? p.full_description ?? null,
    year: p.year ? String(p.year) : '2026',
    client: p.client || null,
    role: p.role || 'Lead Designer',
    services: Array.isArray(p.services) ? p.services : [],
    tools: Array.isArray(p.tools) ? p.tools : [],
    challenge: p.challenge || null,
    solution: p.solution || null,
    approach: p.approach || null,
    result: p.result || null,
    cover_image_url: p.cover_image_url || null,
    gallery_urls: Array.isArray(p.gallery_urls) ? p.gallery_urls : [],
    project_url: p.project_url || null,
    featured: Boolean(p.featured),
    published: p.published !== false,
    sort_order: typeof p.sort_order === 'number' ? p.sort_order : 0,
    seo_title: p.seo_title || null,
    seo_description: p.seo_description || null,
    og_image_url: p.og_image_url || null,
    alt_text: p.alt_text || p.title || null,
    updated_at: new Date().toISOString(),
  };
}

function sanitizeProfile(prof: any) {
  return {
    id: toUUID(prof.id || 'profile-anil-shrestha'),
    name: prof.name || 'Anil Shrestha',
    profession: prof.profession || 'Graphic Designer & UI/UX Specialist',
    headline: prof.headline || '',
    short_bio: prof.short_bio || '',
    long_bio: prof.long_bio || '',
    location: prof.location || 'Pokhara, Nepal',
    email: prof.email || 'inquiry@anilshrestha11.com.np',
    availability: prof.availability || 'Available for Hire & Projects',
    profile_image_url: prof.profile_image_url || null,
    hero_heading: prof.hero_heading || '',
    hero_description: prof.hero_description || '',
    primary_cta_label: prof.primary_cta_label || 'Explore My Work',
    primary_cta_url: prof.primary_cta_url || '/work',
    secondary_cta_label: prof.secondary_cta_label || 'View Services',
    secondary_cta_url: prof.secondary_cta_url || '/services',
    resume_url: prof.resume_url || '/resume',
    updated_at: new Date().toISOString(),
  };
}

function sanitizeService(s: any) {
  return {
    id: toUUID(s.id),
    title: s.title || 'Service Title',
    description: s.description || '',
    icon: s.icon || 'layout',
    custom_icon_url: s.custom_icon_url || null,
    deliverables: Array.isArray(s.deliverables) ? s.deliverables : [],
    featured: Boolean(s.featured),
    sort_order: typeof s.sort_order === 'number' ? s.sort_order : 0,
    active: s.active !== false,
    updated_at: new Date().toISOString(),
  };
}

function sanitizeSkill(sk: any) {
  return {
    id: toUUID(sk.id),
    name: sk.name || 'Skill',
    category: sk.category || 'General',
    custom_icon_url: sk.custom_icon_url || null,
    sort_order: typeof sk.sort_order === 'number' ? sk.sort_order : 0,
  };
}

function sanitizeExperience(exp: any) {
  return {
    id: toUUID(exp.id),
    company: exp.company || 'Company',
    position: exp.position || 'Role',
    description: exp.description || null,
    start_date: exp.start_date || '2024',
    end_date: exp.end_date || null,
    current: Boolean(exp.current),
    location: exp.location || 'Nepal',
    sort_order: typeof exp.sort_order === 'number' ? exp.sort_order : 0,
    updated_at: new Date().toISOString(),
  };
}

function sanitizeSocialLink(soc: any) {
  return {
    id: toUUID(soc.id),
    platform: soc.platform || 'Platform',
    url: soc.url || 'https://',
    custom_icon_url: soc.custom_icon_url || null,
    sort_order: typeof soc.sort_order === 'number' ? soc.sort_order : 0,
    active: soc.active !== false,
  };
}

function sanitizeMedia(m: any) {
  return {
    id: toUUID(m.id),
    filename: m.filename || 'media-' + Date.now(),
    original_name: m.original_name || m.filename || 'file',
    url: m.url || '',
    file_size: typeof m.file_size === 'number' ? m.file_size : 0,
    mime_type: m.mime_type || 'image/jpeg',
    dimensions: m.dimensions || 'Standard',
    alt_text: m.alt_text || null,
    created_at: m.created_at || new Date().toISOString(),
  };
}

function sanitizeSafeUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

function sanitizeBlogSlug(raw: string, fallbackTitle?: string): string {
  const source = (raw || fallbackTitle || `post-${Date.now()}`).trim().toLowerCase();
  const clean = source
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/(^-|-$)/g, '');
  return clean || `post-${Date.now()}`;
}

function sanitizeBlogPost(b: any) {
  const title = typeof b?.title === 'string' && b.title.trim() ? b.title.trim() : 'Untitled Article';
  const content = typeof b?.content === 'string' ? b.content : '';
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const computedReadingTime = Math.max(1, Math.min(120, Math.round(wordCount / 200) || 1));
  const published = b?.published !== false;
  return {
    id: toUUID(b?.id),
    title,
    slug: sanitizeBlogSlug(b?.slug || '', title),
    excerpt: typeof b?.excerpt === 'string' ? b.excerpt.trim() : '',
    content,
    category: typeof b?.category === 'string' && b.category.trim() ? b.category.trim() : 'Tips & Tricks',
    tags: Array.isArray(b?.tags)
      ? b.tags.map((t: any) => String(t).trim()).filter(Boolean)
      : [],
    cover_image_url: sanitizeSafeUrl(b?.cover_image_url),
    alt_text: typeof b?.alt_text === 'string' && b.alt_text.trim() ? b.alt_text.trim() : title,
    author_name: typeof b?.author_name === 'string' && b.author_name.trim() ? b.author_name.trim() : 'Anil Shrestha',
    reading_time:
      typeof b?.reading_time === 'number' && b.reading_time > 0
        ? Math.min(120, Math.round(b.reading_time))
        : computedReadingTime,
    featured: Boolean(b?.featured),
    published,
    published_at: b?.published_at || (published ? new Date().toISOString() : null),
    sort_order: typeof b?.sort_order === 'number' ? b.sort_order : 0,
    seo_title: typeof b?.seo_title === 'string' && b.seo_title.trim() ? b.seo_title.trim() : null,
    seo_description:
      typeof b?.seo_description === 'string' && b.seo_description.trim()
        ? b.seo_description.trim()
        : null,
    og_image_url: sanitizeSafeUrl(b?.og_image_url),
    updated_at: new Date().toISOString(),
  };
}

function sanitizeArcadeToolsList(raw: any): any[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    .map((item, idx) => ({
      id: String(item.id).trim(),
      kind: item.kind === 'link' || item.kind === 'embed' ? item.kind : 'builtin',
      ...(item.builtinKey ? { builtinKey: String(item.builtinKey) } : {}),
      label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Creative Tool',
      shortLabel: typeof item.shortLabel === 'string' ? item.shortLabel.trim() : undefined,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim() : undefined,
      description: typeof item.description === 'string' ? item.description.trim() : undefined,
      icon: typeof item.icon === 'string' ? item.icon.trim() : 'wrench',
      url:
        item.kind === 'link' || item.kind === 'embed'
          ? sanitizeSafeUrl(item.url) || undefined
          : undefined,
      category: item.category === 'Game' ? 'Game' : 'Tool',
      badgeText: typeof item.badgeText === 'string' ? item.badgeText.trim() : undefined,
      enabled: item.enabled !== false,
      sort_order: typeof item.sort_order === 'number' ? item.sort_order : idx + 1,
    }));
}

function extractExtendedSettingsPayload(sett: any): Record<string, any> {
  const existingExt =
    sett?.extended_settings && typeof sett.extended_settings === 'object'
      ? sett.extended_settings
      : {};
  const whatsappTarget = sett?.whatsapp_target || sett?.whatsapp_number || 'https://wa.me/anilstha.pkr';
  const cleanArcadeTools = sanitizeArcadeToolsList(sett?.arcade_tools ?? existingExt.arcade_tools);
  return {
    ...existingExt,
    logo_url: sett?.logo_url ?? existingExt.logo_url ?? null,
    logo_text: sett?.logo_text ?? existingExt.logo_text ?? 'AS',
    fav_icon_url: sett?.fav_icon_url ?? existingExt.fav_icon_url ?? null,
    fav_name: sett?.fav_name ?? existingExt.fav_name ?? null,
    theme_color: sett?.theme_color ?? existingExt.theme_color ?? '#3b82f6',
    meta_title: sett?.meta_title ?? existingExt.meta_title ?? null,
    meta_description: sett?.meta_description ?? existingExt.meta_description ?? null,
    footer_text: sett?.footer_text ?? existingExt.footer_text ?? null,
    contact_email: sett?.contact_email ?? existingExt.contact_email ?? 'inquiry@anilshrestha11.com.np',
    enable_gmail_inquiry: sett?.enable_gmail_inquiry !== false,
    gmail_inquiry_email:
      sett?.gmail_inquiry_email ?? sett?.contact_email ?? existingExt.gmail_inquiry_email ?? 'inquiry@anilshrestha11.com.np',
    enable_whatsapp_inquiry: sett?.enable_whatsapp_inquiry !== false,
    whatsapp_number: sett?.whatsapp_number ?? whatsappTarget,
    whatsapp_target: whatsappTarget,
    page_meta: sett?.page_meta ?? existingExt.page_meta ?? {},
    nav_items: Array.isArray(sett?.nav_items) ? sett.nav_items : existingExt.nav_items ?? undefined,
    home_sections: Array.isArray(sett?.home_sections) ? sett.home_sections : existingExt.home_sections ?? undefined,
    hero_tools: Array.isArray(sett?.hero_tools) ? sett.hero_tools : existingExt.hero_tools ?? undefined,
    arcade_tools: cleanArcadeTools,
    site_copy:
      sett?.site_copy && typeof sett.site_copy === 'object'
        ? sett.site_copy
        : existingExt.site_copy ?? undefined,
  };
}

function sanitizeBaseSettings(sett: any) {
  return {
    id: sett.id || 'settings-1',
    site_name: sett.site_name || 'Anil Shrestha — Graphic Designer & UI/UX Specialist',
    ga_id: sett.ga_id || null,
    google_site_verification: sett.google_site_verification || null,
    contact_email: sett.contact_email || 'inquiry@anilshrestha11.com.np',
    allow_indexing: sett.allow_indexing !== false,
    maintenance_mode: Boolean(sett.maintenance_mode),
    updated_at: new Date().toISOString(),
  };
}

function sanitizeFullSettings(sett: any) {
  const extended = extractExtendedSettingsPayload(sett);
  return {
    ...sanitizeBaseSettings(sett),
    logo_url: extended.logo_url,
    logo_text: extended.logo_text,
    fav_icon_url: extended.fav_icon_url,
    fav_name: extended.fav_name,
    theme_color: extended.theme_color,
    meta_title: extended.meta_title,
    meta_description: extended.meta_description,
    footer_text: extended.footer_text,
    enable_gmail_inquiry: extended.enable_gmail_inquiry,
    gmail_inquiry_email: extended.gmail_inquiry_email,
    enable_whatsapp_inquiry: extended.enable_whatsapp_inquiry,
    whatsapp_number: extended.whatsapp_number,
    whatsapp_target: extended.whatsapp_target,
    page_meta: extended.page_meta || {},
    extended_settings: extended,
  };
}

function sanitizeTestimonial(t: any) {
  return {
    id: toUUID(t.id),
    client_name: t.client_name || 'Client Name',
    client_role: t.client_role || 'Client Role',
    company: t.company || 'Company',
    quote: t.quote || '',
    avatar_url: t.avatar_url || null,
    rating: typeof t.rating === 'number' ? Math.max(1, Math.min(5, Math.round(t.rating))) : 5,
    project_title: t.project_title || null,
    project_url: t.project_url || null,
    featured: Boolean(t.featured),
    published: t.published !== false,
    sort_order: typeof t.sort_order === 'number' ? t.sort_order : 0,
    created_at: t.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

const TESTIMONIALS_FILE = path.join(process.cwd(), 'src', 'data', 'testimonials.json');

function getTestimonialsFromFile(): any[] {
  try {
    if (fs.existsSync(TESTIMONIALS_FILE)) {
      const content = fs.readFileSync(TESTIMONIALS_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.warn('[Server] Error reading testimonials.json:', err);
  }
  return [];
}

function saveTestimonialsToFile(list: any[]) {
  try {
    const dir = path.dirname(TESTIMONIALS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(TESTIMONIALS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Server] Error writing testimonials.json:', err);
  }
}

const EXTENDED_SETTINGS_FILE = path.join(process.cwd(), 'src', 'data', 'settings_extended.json');

function getExtendedSettings(): Record<string, any> {
  const defaults = {
    logo_url: null,
    logo_text: 'AS',
    fav_icon_url: null,
    fav_name: null,
    theme_color: '#3b82f6',
    meta_title: null,
    meta_description: null,
    footer_text: null,
    contact_email: 'inquiry@anilshrestha11.com.np',
    enable_gmail_inquiry: true,
    gmail_inquiry_email: 'inquiry@anilshrestha11.com.np',
    enable_whatsapp_inquiry: true,
    whatsapp_number: 'https://wa.me/anilstha.pkr',
    whatsapp_target: 'https://wa.me/anilstha.pkr',
  };
  try {
    if (fs.existsSync(EXTENDED_SETTINGS_FILE)) {
      const content = fs.readFileSync(EXTENDED_SETTINGS_FILE, 'utf-8');
      return { ...defaults, ...JSON.parse(content) };
    }
  } catch {}
  return defaults;
}

function saveExtendedSettings(data: Record<string, any>) {
  try {
    const dir = path.dirname(EXTENDED_SETTINGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const current = getExtendedSettings();
    const updated = { ...current, ...data };
    fs.writeFileSync(EXTENDED_SETTINGS_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Server] saveExtendedSettings error:', err);
  }
}

async function startServer() {
  const app = express();

  // Enforce standard security headers (allow AI Studio preview iframe via CSP frame-ancestors)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog"
    );
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));

  // API Route: Status check
  app.get('/api/status', async (_req: Request, res: Response) => {
    if (!supabase) {
      return res.json({ connected: false, message: 'Supabase client not initialized' });
    }
    try {
      const [
        { count: projCount },
        { count: srvCount },
        { count: skCount },
        { count: expCount },
        { count: socCount },
        testiRes,
        blogRes,
      ] = await Promise.all([
        supabase.from('projects').select('*', { count: 'exact', head: true }).eq('published', true),
        supabase.from('services').select('*', { count: 'exact', head: true }).eq('active', true),
        supabase.from('skills').select('*', { count: 'exact', head: true }),
        supabase.from('experience').select('*', { count: 'exact', head: true }),
        supabase.from('social_links').select('*', { count: 'exact', head: true }).eq('active', true),
        supabase.from('testimonials').select('*', { count: 'exact', head: true }).eq('published', true).then((r) => r, () => ({ count: null })),
        supabase.from('blog_posts').select('*', { count: 'exact', head: true }).eq('published', true).then((r) => r, () => ({ count: null })),
      ]);
      const testimonialsFromFile = getTestimonialsFromFile().filter((t: any) => t.published !== false);
      return res.json({
        connected: true,
        counts: {
          projects: projCount || 0,
          services: srvCount || 0,
          skills: skCount || 0,
          experience: expCount || 0,
          social_links: socCount || 0,
          testimonials: (testiRes as any)?.count ?? testimonialsFromFile.length,
          blog_posts: (blogRes as any)?.count ?? 0,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ connected: false, error: err.message });
    }
  });

  // API Route: Admin Schema & Backend Link Health Inspector
  app.get('/api/admin/schema-health', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) {
      return res.status(503).json({ connected: false, error: 'Supabase client not initialized' });
    }
    const db = getAdminDb(req);
    try {
      const tables = [
        'profiles',
        'projects',
        'services',
        'skills',
        'experience',
        'social_links',
        'media',
        'site_settings',
        'contact_messages',
        'testimonials',
        'blog_posts',
      ];
      const tableResults: Record<string, { ok: boolean; count: number | null; error?: string }> = {};
      await Promise.all(
        tables.map(async (table) => {
          const { count, error } = await db.from(table).select('*', { count: 'exact', head: true });
          tableResults[table] = {
            ok: !error,
            count: count ?? null,
            ...(error ? { error: error.message } : {}),
          };
        })
      );

      const { error: extColErr } = await db
        .from('site_settings')
        .select('id, extended_settings, page_meta, fav_icon_url, logo_url, theme_color')
        .limit(1);

      return res.json({
        connected: true,
        supabaseUrl,
        authMode: serviceRoleKey ? 'service_role' : 'jwt_forwarded',
        serviceRoleConfigured: Boolean(serviceRoleKey),
        envFlags: {
          hasSupabaseUrl: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
          hasAnonKey: Boolean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY),
          hasServiceRoleKey: Boolean(serviceRoleKey),
          hasAdminEmail: Boolean(process.env.ADMIN_EMAIL),
        },
        extendedSettingsColumnReady: !extColErr,
        extendedColumnError: extColErr?.message || null,
        tables: tableResults,
        checkedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(500).json({ connected: false, error: err.message });
    }
  });

  // Helper to unpack site_settings rows consistently for both public & admin endpoints
  function buildMergedPublicSettings(siteSettings: any, fileExtendedSettings: Record<string, any>) {
    const dbExtendedSettings =
      siteSettings?.extended_settings && typeof siteSettings.extended_settings === 'object'
        ? siteSettings.extended_settings
        : {};

    const mergedSettings = siteSettings
      ? {
          ...fileExtendedSettings,
          ...dbExtendedSettings,
          ...siteSettings,
          logo_url: siteSettings.logo_url || dbExtendedSettings.logo_url || fileExtendedSettings.logo_url || null,
          fav_icon_url: siteSettings.fav_icon_url || dbExtendedSettings.fav_icon_url || fileExtendedSettings.fav_icon_url || null,
          logo_text: siteSettings.logo_text || dbExtendedSettings.logo_text || fileExtendedSettings.logo_text || 'AS',
          fav_name: siteSettings.fav_name || dbExtendedSettings.fav_name || fileExtendedSettings.fav_name || 'Anil Shrestha Portfolio & CMS',
          page_meta: siteSettings.page_meta || dbExtendedSettings.page_meta || fileExtendedSettings.page_meta || {},
          nav_items: dbExtendedSettings.nav_items || fileExtendedSettings.nav_items || undefined,
          home_sections: dbExtendedSettings.home_sections || fileExtendedSettings.home_sections || undefined,
          hero_tools: dbExtendedSettings.hero_tools || fileExtendedSettings.hero_tools || undefined,
          arcade_tools: dbExtendedSettings.arcade_tools || fileExtendedSettings.arcade_tools || undefined,
          site_copy: dbExtendedSettings.site_copy || fileExtendedSettings.site_copy || undefined,
        }
      : Object.keys(fileExtendedSettings).length > 0
      ? fileExtendedSettings
      : null;

    if (!mergedSettings) return null;

    return {
      id: mergedSettings.id || 'settings-1',
      site_name: mergedSettings.site_name,
      logo_url: mergedSettings.logo_url,
      logo_text: mergedSettings.logo_text,
      fav_icon_url: mergedSettings.fav_icon_url,
      fav_name: mergedSettings.fav_name,
      theme_color: mergedSettings.theme_color,
      meta_title: mergedSettings.meta_title,
      meta_description: mergedSettings.meta_description,
      footer_text: mergedSettings.footer_text,
      contact_email: mergedSettings.contact_email,
      enable_gmail_inquiry: mergedSettings.enable_gmail_inquiry !== false,
      gmail_inquiry_email: mergedSettings.gmail_inquiry_email || mergedSettings.contact_email,
      enable_whatsapp_inquiry: mergedSettings.enable_whatsapp_inquiry !== false,
      whatsapp_number: mergedSettings.whatsapp_number || mergedSettings.whatsapp_target,
      whatsapp_target: mergedSettings.whatsapp_target,
      allow_indexing: mergedSettings.allow_indexing !== false,
      maintenance_mode: Boolean(mergedSettings.maintenance_mode),
      ga_id: mergedSettings.ga_id,
      google_site_verification: mergedSettings.google_site_verification,
      page_meta: mergedSettings.page_meta || {},
      nav_items: mergedSettings.nav_items,
      home_sections: mergedSettings.home_sections,
      hero_tools: mergedSettings.hero_tools,
      arcade_tools: mergedSettings.arcade_tools,
      site_copy: mergedSettings.site_copy,
    };
  }

  // API Route: Public Unified Data Feed (reads live from Supabase, NO contact messages or drafts)
  app.get('/api/data', async (_req: Request, res: Response) => {
    if (!supabase) {
      return res.status(503).json({ error: 'Supabase not connected' });
    }
    try {
      const [
        { data: profile, error: profErr },
        { data: projects, error: projErr },
        { data: services },
        { data: skills },
        { data: experience },
        { data: socialLinks },
        { data: siteSettings, error: settsErr },
        { data: media },
        testiRes,
        blogRes,
      ] = await Promise.all([
        supabase.from('profiles').select('*').limit(1).maybeSingle(),
        supabase.from('projects').select('*').eq('published', true).order('sort_order', { ascending: true }),
        supabase.from('services').select('*').eq('active', true).order('sort_order', { ascending: true }),
        supabase.from('skills').select('*').order('sort_order', { ascending: true }),
        supabase.from('experience').select('*').order('sort_order', { ascending: true }),
        supabase.from('social_links').select('*').eq('active', true).order('sort_order', { ascending: true }),
        supabase.from('site_settings').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('media').select('*').order('created_at', { ascending: false }),
        supabase.from('testimonials').select('*').eq('published', true).order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
        supabase.from('blog_posts').select('*').eq('published', true).order('sort_order', { ascending: true }).order('published_at', { ascending: false }).then((r) => r, () => ({ data: null })),
      ]);

      if (profErr || projErr || settsErr) {
        console.warn('[Server] Supabase data read notice:', profErr || projErr || settsErr);
      }

      const publicSettings = buildMergedPublicSettings(siteSettings, getExtendedSettings());

      const liveTestimonials = (testiRes as any)?.data;
      const resolvedTestimonials = Array.isArray(liveTestimonials)
        ? liveTestimonials
        : getTestimonialsFromFile().filter((t: any) => t.published !== false);

      const liveBlogs = (blogRes as any)?.data;

      return res.json({
        profile: profile || null,
        projects: (projects || []).map(normalizeProjectOut),
        services: services || [],
        skills: skills || [],
        experience: experience || [],
        socialLinks: socialLinks || [],
        siteSettings: publicSettings,
        media: media || [],
        testimonials: resolvedTestimonials || [],
        blogPosts: Array.isArray(liveBlogs) ? liveBlogs : [],
      });
    } catch (err: any) {
      console.error('[Server] /api/data error:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // API Route: Authenticated Admin Full Bootstrap (includes drafts, inactive links, inquiries, blog drafts)
  app.get('/api/admin/bootstrap', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const [
        { data: profile },
        { data: projects },
        { data: services },
        { data: skills },
        { data: experience },
        { data: socialLinks },
        { data: siteSettings },
        { data: media },
        testiRes,
        blogRes,
        { data: contactMessages },
      ] = await Promise.all([
        db.from('profiles').select('*').limit(1).maybeSingle(),
        db.from('projects').select('*').order('sort_order', { ascending: true }),
        db.from('services').select('*').order('sort_order', { ascending: true }),
        db.from('skills').select('*').order('sort_order', { ascending: true }),
        db.from('experience').select('*').order('sort_order', { ascending: true }),
        db.from('social_links').select('*').order('sort_order', { ascending: true }),
        db.from('site_settings').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        db.from('media').select('*').order('created_at', { ascending: false }),
        db.from('testimonials').select('*').order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
        db.from('blog_posts').select('*').order('sort_order', { ascending: true }).order('published_at', { ascending: false }).then((r) => r, () => ({ data: null })),
        db.from('contact_messages').select('*').order('created_at', { ascending: false }),
      ]);

      const mergedSettings = buildMergedPublicSettings(siteSettings, getExtendedSettings());

      return res.json({
        success: true,
        profile: profile || null,
        projects: (projects || []).map(normalizeProjectOut),
        services: services || [],
        skills: skills || [],
        experience: experience || [],
        socialLinks: socialLinks || [],
        siteSettings: mergedSettings,
        media: media || [],
        testimonials: Array.isArray((testiRes as any)?.data) ? (testiRes as any).data : getTestimonialsFromFile(),
        blogPosts: Array.isArray((blogRes as any)?.data) ? (blogRes as any).data : [],
        contactMessages: contactMessages || [],
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Project
  app.post('/api/admin/save-project', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const rawProject = req.body;
      const cleanProject = sanitizeProject(rawProject);

      const { data, error } = await db.from('projects').upsert(cleanProject).select().single();
      if (error) {
        console.error('[Server] save-project error:', error);
        return res.status(400).json({ success: false, error: error.message });
      }

      console.log(`[Server] Project "${cleanProject.title}" (${cleanProject.slug}) saved to Supabase!`);
      return res.json({ success: true, project: data ? normalizeProjectOut(data) : cleanProject });
    } catch (err: any) {
      console.error('[Server] save-project exception:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Project
  app.post('/api/admin/delete-project', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('projects').delete().eq('id', uuid);
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Toggle Project Publish
  app.post('/api/admin/toggle-project-publish', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, published } = req.body;
      const uuid = toUUID(id);
      const { error } = await db
        .from('projects')
        .update({ published: Boolean(published), updated_at: new Date().toISOString() })
        .eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, published });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Toggle Project Feature
  app.post('/api/admin/toggle-project-feature', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, featured } = req.body;
      const uuid = toUUID(id);
      const { error } = await db
        .from('projects')
        .update({ featured: Boolean(featured), updated_at: new Date().toISOString() })
        .eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, featured });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Blog Post
  app.post('/api/admin/save-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeBlogPost(req.body);
      const { data, error } = await db.from('blog_posts').upsert(clean).select().single();
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }
      return res.json({ success: true, post: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Blog Post
  app.post('/api/admin/delete-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('blog_posts').delete().eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Toggle Blog Post Publish
  app.post('/api/admin/toggle-blog-publish', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, published } = req.body;
      const uuid = toUUID(id);
      const updates: Record<string, any> = {
        published: Boolean(published),
        updated_at: new Date().toISOString(),
      };
      if (published) {
        updates.published_at = new Date().toISOString();
      }
      const { error } = await db.from('blog_posts').update(updates).eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, published: Boolean(published) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Toggle Blog Post Feature
  app.post('/api/admin/toggle-blog-feature', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, featured } = req.body;
      const uuid = toUUID(id);
      const { error } = await db
        .from('blog_posts')
        .update({ featured: Boolean(featured), updated_at: new Date().toISOString() })
        .eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, featured: Boolean(featured) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Update Profile
  app.post('/api/admin/update-profile', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeProfile(req.body);
      const { data, error } = await db.from('profiles').upsert(clean).select().single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, profile: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Service
  app.post('/api/admin/save-service', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeService(req.body);
      const { data, error } = await db.from('services').upsert(clean).select().single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, service: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Service
  app.post('/api/admin/delete-service', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('services').delete().eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Skill
  app.post('/api/admin/save-skill', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeSkill(req.body);
      const { data, error } = await db.from('skills').upsert(clean).select().single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, skill: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Skill
  app.post('/api/admin/delete-skill', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('skills').delete().eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Experience
  app.post('/api/admin/save-experience', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeExperience(req.body);
      const { data, error } = await db.from('experience').upsert(clean).select().single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, experience: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Experience
  app.post('/api/admin/delete-experience', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('experience').delete().eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Batch Reorder Items across tables
  app.post('/api/admin/reorder-items', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const ALLOWED_TABLES = new Set([
        'projects',
        'services',
        'skills',
        'experience',
        'social_links',
        'testimonials',
        'blog_posts',
      ]);
      const { table, items } = req.body;
      if (!table || !ALLOWED_TABLES.has(table) || !Array.isArray(items)) {
        return res.status(400).json({ success: false, error: 'Invalid table or items payload' });
      }

      const now = new Date().toISOString();
      const hasUpdatedAt = table !== 'skills' && table !== 'social_links';
      const normalized = items
        .filter((it: any) => it && it.id)
        .map((it: any, idx: number) => ({
          id: String(it.id),
          uuid: toUUID(String(it.id)),
          sort_order: typeof it.sort_order === 'number' ? it.sort_order : idx + 1,
        }));

      for (const item of normalized) {
        const updatePayload: Record<string, any> = { sort_order: item.sort_order };
        if (hasUpdatedAt) updatePayload.updated_at = now;
        const { data: updatedById, error: updErr } = await db
          .from(table)
          .update(updatePayload)
          .eq('id', item.id)
          .select('id');
        if (updErr) {
          return res.status(400).json({ success: false, error: updErr.message });
        }
        if ((!updatedById || updatedById.length === 0) && item.uuid !== item.id) {
          const { error: uuidErr } = await db.from(table).update(updatePayload).eq('id', item.uuid);
          if (uuidErr) {
            return res.status(400).json({ success: false, error: uuidErr.message });
          }
        }
      }

      if (table === 'testimonials') {
        const existing = getTestimonialsFromFile();
        if (existing.length > 0) {
          const orderMap = new Map(normalized.map((it) => [it.uuid, it.sort_order]));
          const updatedFile = existing
            .map((t) => ({
              ...t,
              sort_order: orderMap.get(toUUID(t.id)) ?? t.sort_order ?? 0,
            }))
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
          saveTestimonialsToFile(updatedFile);
        }
      }

      return res.json({ success: true, table, count: normalized.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Social Links (upserts & removes deleted links from Supabase)
  app.post('/api/admin/save-social', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const links = Array.isArray(req.body) ? req.body : req.body.links;
      if (!Array.isArray(links)) return res.status(400).json({ success: false, error: 'Invalid links array' });

      const cleanedLinks = links.map((link, idx) =>
        sanitizeSocialLink({ ...link, sort_order: typeof link.sort_order === 'number' ? link.sort_order : idx + 1 })
      );
      const keepIds = new Set(cleanedLinks.map((l) => l.id));

      const { data: existingRows, error: selErr } = await db.from('social_links').select('id');
      if (selErr) return res.status(400).json({ success: false, error: selErr.message });

      if (Array.isArray(existingRows)) {
        const toDelete = existingRows.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
        if (toDelete.length > 0) {
          const { error: delErr } = await db.from('social_links').delete().in('id', toDelete);
          if (delErr) return res.status(400).json({ success: false, error: delErr.message });
        }
      }

      const savedRows: any[] = [];
      for (const clean of cleanedLinks) {
        const { data, error } = await db.from('social_links').upsert(clean).select().single();
        if (error) {
          return res.status(400).json({ success: false, error: error.message });
        }
        savedRows.push(data || clean);
      }
      return res.json({ success: true, count: savedRows.length, links: savedRows });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Update Settings (persists dynamic nav, section order, arcade tools, site copy, branding & SEO)
  app.post('/api/admin/save-settings', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const raw = req.body;
      const extended = extractExtendedSettingsPayload(raw);
      const full = sanitizeFullSettings({ ...raw, ...extended });
      const base = sanitizeBaseSettings(raw);

      let savedSettings: any = full;
      let supabaseSynced = false;

      const { data, error } = await db.from('site_settings').upsert(full).select().single();
      if (error) {
        const isSchemaMissingCol =
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          /column|schema cache/i.test(error.message || '');
        if (!isSchemaMissingCol) {
          return res.status(400).json({
            success: false,
            supabaseSynced: false,
            error: `Supabase site_settings save failed: ${error.message}`,
          });
        }
        console.warn('[Server] Supabase full save-settings schema fallback notice:', error.message);
        const { data: baseData, error: baseError } = await db.from('site_settings').upsert(base).select().single();
        if (baseError) {
          return res.status(400).json({
            success: false,
            supabaseSynced: false,
            error: `Supabase base site_settings save failed: ${baseError.message}`,
          });
        }
        savedSettings = { ...full, ...baseData };
        supabaseSynced = true;
      } else if (data) {
        savedSettings = { ...extended, ...data };
        supabaseSynced = true;
      }

      saveExtendedSettings({
        ...extended,
        extended_settings: extended,
      });

      const merged = buildMergedPublicSettings(savedSettings, extended) || { ...savedSettings, ...extended };
      return res.json({ success: true, supabaseSynced, siteSettings: merged });
    } catch (err: any) {
      return res.status(500).json({ success: false, supabaseSynced: false, error: err.message });
    }
  });

  // API Route: Admin Save Media Record
  app.post('/api/admin/save-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeMedia(req.body);
      const { data, error } = await db.from('media').upsert(clean).select().single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, item: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Media Record & Storage file
  app.post('/api/admin/delete-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, filename } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('media').delete().eq('id', uuid);
      if (error) return res.status(400).json({ success: false, error: error.message });
      if (filename && !String(filename).includes('..') && !String(filename).includes('/')) {
        try {
          await db.storage.from('portfolio-media').remove([filename]);
        } catch {}
      }
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Upload Media directly to Supabase Storage & Database
  app.post('/api/admin/upload-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { filename, mime_type, base64, alt_text, dimensions } = req.body;
      if (!base64 || !filename) {
        return res.status(400).json({ success: false, error: 'Missing file content' });
      }
      const allowedMimes = new Set([
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/svg+xml',
        'application/pdf',
      ]);
      const normalizedMime = String(mime_type || 'image/jpeg').toLowerCase().trim();
      if (!allowedMimes.has(normalizedMime)) {
        return res.status(400).json({ success: false, error: `Unsupported file type: ${normalizedMime}` });
      }

      const rawBase64 = String(base64).replace(/^data:.*?;base64,/, '');
      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ success: false, error: 'File exceeds 10 MB upload limit.' });
      }

      const cleanFileName = `${Date.now()}-${String(filename).replace(/[^a-zA-Z0-9.-]/g, '_')}`;

      // Upload to Supabase Storage public bucket using authenticated client
      const { error: uploadErr } = await db.storage
        .from('portfolio-media')
        .upload(cleanFileName, buffer, {
          contentType: normalizedMime,
          upsert: true,
        });

      if (uploadErr) {
        return res.status(400).json({
          success: false,
          error: `Supabase Storage upload failed: ${uploadErr.message}`,
        });
      }

      const { data: urlData } = db.storage
        .from('portfolio-media')
        .getPublicUrl(cleanFileName);

      const publicUrl = urlData?.publicUrl;
      if (!publicUrl) {
        return res.status(500).json({
          success: false,
          error: 'Upload succeeded but public URL could not be resolved.',
        });
      }

      const mediaRecord = sanitizeMedia({
        id: toUUID(Date.now().toString()),
        filename: cleanFileName,
        original_name: filename,
        url: publicUrl,
        file_size: buffer.length,
        mime_type: normalizedMime,
        dimensions: dimensions || 'Standard',
        alt_text: alt_text || String(filename).split('.')[0],
      });

      const { data: savedData, error: dbErr } = await db
        .from('media')
        .upsert(mediaRecord)
        .select()
        .single();

      if (dbErr) {
        return res.status(400).json({
          success: false,
          error: `Media metadata save failed: ${dbErr.message}`,
        });
      }

      console.log(`[Server] Uploaded media "${cleanFileName}" to Supabase Storage:`, publicUrl);
      return res.json({ success: true, item: savedData || mediaRecord });
    } catch (err: any) {
      console.error('[Server] upload-media exception:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Push ALL Local State to Supabase
  app.post('/api/admin/push-all', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { profile, projects, services, skills, experience, socialLinks, siteSettings, media, testimonials, blogPosts } = req.body;
      const errors: string[] = [];

      if (profile) {
        const { error } = await db.from('profiles').upsert(sanitizeProfile(profile));
        if (error) errors.push(`profiles: ${error.message}`);
      }

      if (Array.isArray(projects) && projects.length > 0) {
        for (const p of projects) {
          const { error } = await db.from('projects').upsert(sanitizeProject(p));
          if (error) { errors.push(`projects: ${error.message}`); break; }
        }
      }

      if (Array.isArray(services) && services.length > 0) {
        for (const s of services) {
          const { error } = await db.from('services').upsert(sanitizeService(s));
          if (error) { errors.push(`services: ${error.message}`); break; }
        }
      }

      if (Array.isArray(skills) && skills.length > 0) {
        for (const sk of skills) {
          const { error } = await db.from('skills').upsert(sanitizeSkill(sk));
          if (error) { errors.push(`skills: ${error.message}`); break; }
        }
      }

      if (Array.isArray(experience) && experience.length > 0) {
        for (const exp of experience) {
          const { error } = await db.from('experience').upsert(sanitizeExperience(exp));
          if (error) { errors.push(`experience: ${error.message}`); break; }
        }
      }

      if (Array.isArray(socialLinks)) {
        const cleanedSocials = socialLinks.map((soc, idx) =>
          sanitizeSocialLink({ ...soc, sort_order: typeof soc.sort_order === 'number' ? soc.sort_order : idx + 1 })
        );
        const keepIds = new Set(cleanedSocials.map((s) => s.id));
        const { data: existingSocials, error: exSocErr } = await db.from('social_links').select('id');
        if (exSocErr) {
          errors.push(`social_links: ${exSocErr.message}`);
        } else if (Array.isArray(existingSocials)) {
          const toDelete = existingSocials.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
          if (toDelete.length > 0) await db.from('social_links').delete().in('id', toDelete);
        }
        for (const clean of cleanedSocials) {
          const { error } = await db.from('social_links').upsert(clean);
          if (error) { errors.push(`social_links: ${error.message}`); break; }
        }
      }

      if (Array.isArray(media) && media.length > 0) {
        for (const m of media) {
          const { error } = await db.from('media').upsert(sanitizeMedia(m));
          if (error) { errors.push(`media: ${error.message}`); break; }
        }
      }

      if (Array.isArray(testimonials) && testimonials.length > 0) {
        const cleanedList = testimonials.map(sanitizeTestimonial);
        saveTestimonialsToFile(cleanedList);
        for (const t of cleanedList) {
          const { error } = await db.from('testimonials').upsert(t);
          if (error) { errors.push(`testimonials: ${error.message}`); break; }
        }
      }

      if (Array.isArray(blogPosts) && blogPosts.length > 0) {
        for (const b of blogPosts) {
          const { error } = await db.from('blog_posts').upsert(sanitizeBlogPost(b));
          if (error) { errors.push(`blog_posts: ${error.message}`); break; }
        }
      }

      if (siteSettings) {
        const extended = extractExtendedSettingsPayload(siteSettings);
        const full = sanitizeFullSettings({ ...siteSettings, ...extended });
        const base = sanitizeBaseSettings(siteSettings);
        saveExtendedSettings({ ...extended, extended_settings: extended });
        const { error: settErr } = await db.from('site_settings').upsert(full);
        if (settErr) {
          const { error: baseErr } = await db.from('site_settings').upsert(base);
          if (baseErr) errors.push(`site_settings: ${baseErr.message}`);
        }
      }

      if (errors.length > 0) {
        return res.status(400).json({
          success: false,
          error: `Some tables failed to sync: ${errors.join(' | ')}`,
          failedTables: errors,
        });
      }

      console.log('[Server] push-all completed successfully!');
      return res.json({
        success: true,
        message: 'Successfully pushed all portfolio content to Supabase! Changes are live everywhere.',
      });
    } catch (err: any) {
      console.error('[Server] push-all error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Testimonials GET (public published only)
  app.get('/api/testimonials', async (_req: Request, res: Response) => {
    try {
      if (supabase) {
        try {
          const { data, error } = await supabase
            .from('testimonials')
            .select('*')
            .eq('published', true)
            .order('sort_order', { ascending: true });
          if (!error && Array.isArray(data)) {
            return res.json({ success: true, testimonials: data });
          }
        } catch (dbErr) {
          console.warn('[Server] Supabase get-testimonials notice:', dbErr);
        }
      }
      return res.json({
        success: true,
        testimonials: getTestimonialsFromFile().filter((t: any) => t.published !== false),
      });
    } catch {
      return res.json({
        success: true,
        testimonials: getTestimonialsFromFile().filter((t: any) => t.published !== false),
      });
    }
  });

  // API Route: Admin Save Testimonial
  app.post('/api/admin/save-testimonial', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeTestimonial(req.body);
      const { data, error } = await db.from('testimonials').upsert(clean).select().single();
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      const currentList = getTestimonialsFromFile();
      const existingIdx = currentList.findIndex((t) => toUUID(t.id) === clean.id);
      const updatedList =
        existingIdx >= 0
          ? currentList.map((t, i) => (i === existingIdx ? { ...t, ...clean } : t))
          : [...currentList, clean];
      saveTestimonialsToFile(updatedList);

      return res.json({ success: true, testimonial: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Testimonial
  app.post('/api/admin/delete-testimonial', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const uuid = toUUID(id);
      const { error } = await db.from('testimonials').delete().eq('id', uuid);
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      const currentList = getTestimonialsFromFile();
      saveTestimonialsToFile(currentList.filter((t) => toUUID(t.id) !== uuid && t.id !== id));

      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Public Contact Form submission (Rate-limited, Honeypot-guarded, Validated)
  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
      if (!checkContactRateLimit(clientIp)) {
        return res.status(429).json({ success: false, error: 'Too many submissions. Please wait a few moments before trying again.' });
      }

      // Honeypot check: reject bots filling hidden fields
      const { _hp, website, fax } = req.body;
      if (_hp || website || fax) {
        return res.status(400).json({ success: false, error: 'Spam submission detected.' });
      }

      const rawName = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim() : '';
      const rawSubject = typeof req.body.subject === 'string' ? req.body.subject.trim() : '';
      const rawMessage = typeof req.body.message === 'string' ? req.body.message.trim() : '';
      const rawServices = typeof req.body.services === 'string' ? req.body.services.trim() : '';

      // Input validation
      if (!rawName || rawName.length < 2 || rawName.length > 100) {
        return res.status(400).json({ success: false, error: 'Please provide a valid name (2-100 characters).' });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!rawEmail || !emailRegex.test(rawEmail) || rawEmail.length > 120) {
        return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
      }

      if (!rawMessage || rawMessage.length < 5 || rawMessage.length > 4000) {
        return res.status(400).json({ success: false, error: 'Please provide a message between 5 and 4000 characters.' });
      }

      const clean = {
        id: crypto.randomUUID(),
        name: rawName.replace(/<[^>]*>?/gm, ''),
        email: rawEmail,
        subject: (rawSubject || 'Portfolio Inquiry').slice(0, 150).replace(/<[^>]*>?/gm, ''),
        message: rawMessage.replace(/<[^>]*>?/gm, ''),
        services: rawServices ? rawServices.slice(0, 200).replace(/<[^>]*>?/gm, '') : null,
        status: 'unread',
        created_at: new Date().toISOString(),
      };

      if (supabase) {
        const { error } = await supabase.from('contact_messages').insert(clean);
        if (error) {
          console.warn('[Server] Supabase insert contact notice:', error.message);
          return res.status(500).json({ success: false, error: 'Unable to save inquiry. Please try again or reach out directly.' });
        }
      }

      console.log(`[Server] Valid contact message received from ${clean.name} (${clean.email})`);
      return res.json({ success: true, message: 'Thank you! Your message has been sent successfully.' });
    } catch (err: any) {
      console.error('[Server] Contact submit exception:', err);
      return res.status(500).json({ success: false, error: 'An unexpected error occurred while processing your message.' });
    }
  });

  // API Route: Admin Get Inquiries (PROTECTED — requires Supabase auth bearer token)
  app.get('/api/admin/inquiries', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { data, error } = await db
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, messages: data || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Update inquiry status (PROTECTED)
  app.patch('/api/admin/inquiry-status', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, status } = req.body;
      const { data, error } = await db
        .from('contact_messages')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, message: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Delete inquiry (PROTECTED)
  app.post('/api/admin/delete-inquiry', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const { error } = await db.from('contact_messages').delete().eq('id', id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Dynamic Sitemap endpoint
  app.get('/sitemap.xml', async (_req: Request, res: Response) => {
    const DOMAIN = 'https://anilshrestha11.com.np';
    let projects: any[] = [];
    let blogPosts: any[] = [];
    if (supabase) {
      const [{ data: projData }, blogRes] = await Promise.all([
        supabase.from('projects').select('slug, updated_at').eq('published', true),
        supabase.from('blog_posts').select('slug, updated_at').eq('published', true).then((r) => r, () => ({ data: [] })),
      ]);
      projects = projData || [];
      blogPosts = (blogRes as any)?.data || [];
    }

    const staticRoutes = [
      { url: `${DOMAIN}/`, priority: '1.0', changefreq: 'weekly' },
      { url: `${DOMAIN}/work`, priority: '0.9', changefreq: 'weekly' },
      { url: `${DOMAIN}/blog`, priority: '0.9', changefreq: 'weekly' },
      { url: `${DOMAIN}/about`, priority: '0.8', changefreq: 'monthly' },
      { url: `${DOMAIN}/services`, priority: '0.8', changefreq: 'monthly' },
      { url: `${DOMAIN}/skills`, priority: '0.8', changefreq: 'monthly' },
      { url: `${DOMAIN}/resume`, priority: '0.8', changefreq: 'monthly' },
      { url: `${DOMAIN}/arcade`, priority: '0.7', changefreq: 'weekly' },
      { url: `${DOMAIN}/contact`, priority: '0.7', changefreq: 'monthly' },
      { url: `${DOMAIN}/privacy`, priority: '0.3', changefreq: 'yearly' },
      { url: `${DOMAIN}/terms`, priority: '0.3', changefreq: 'yearly' },
      { url: `${DOMAIN}/cookies`, priority: '0.3', changefreq: 'yearly' },
    ];

    const escapeXml = (str: string) =>
      String(str || '').replace(/[<>&'"]/g, (ch) =>
        ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === "'" ? '&apos;' : '&quot;'
      );
    const todayDate = new Date().toISOString().split('T')[0];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.url)}</loc>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${projects
  .filter((p) => p?.slug)
  .map(
    (p) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/work/${p.slug}`)}</loc>
    <lastmod>${p.updated_at ? escapeXml(p.updated_at.split('T')[0]) : todayDate}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join('\n')}
${blogPosts
  .filter((b) => b?.slug)
  .map(
    (b) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/blog/${b.slug}`)}</loc>
    <lastmod>${b.updated_at ? escapeXml(b.updated_at.split('T')[0]) : todayDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    return res.send(xml);
  });

  // Dynamic Robots.txt endpoint
  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.header('Content-Type', 'text/plain');
    return res.send(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/*
Disallow: /api/private/*

Sitemap: https://anilshrestha11.com.np/sitemap.xml
`);
  });

  // 404 handler for unmatched API routes (prevents SPA HTML fallback for API endpoints)
  app.all('/api/*', (_req: Request, res: Response) => {
    return res.status(404).json({ error: 'API endpoint not found' });
  });

  // Mount Vite or serve static assets
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Live server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
