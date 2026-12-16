import express, { type Request, type Response, type NextFunction } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import dns from 'dns';
import net from 'net';
import dotenv from 'dotenv';
import {
  getSchemaUpdaterCapabilities,
  parseMissingSchemaEntity,
  runTrustedCmsMigration,
  type ExtraColumnSpec,
} from './schemaUpdater.js';

dotenv.config();

// Preserve existing string or UUID primary keys; generate UUID only when missing
export function normalizeRecordId(rawId?: unknown): string {
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (trimmed && trimmed.length <= 128) return trimmed;
  } else if (typeof rawId === 'number' && Number.isFinite(rawId)) {
    return String(rawId);
  }
  return crypto.randomUUID();
}

// Helper to convert arbitrary string IDs into deterministic UUIDs ONLY if a legacy DB column requires uuid type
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

function cleanEnvSecret(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

type SupabaseKeyRole = 'service_role' | 'anon' | 'missing' | 'invalid';

function inspectSupabaseKeyRole(rawKey?: string): SupabaseKeyRole {
  const key = cleanEnvSecret(rawKey);
  if (!key) return 'missing';
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('sb_publishable_')) return 'anon';
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
      if (payload?.role === 'service_role') return 'service_role';
      if (payload?.role === 'anon' || payload?.role === 'authenticated') return 'anon';
    } catch {
      return 'invalid';
    }
  }
  return 'invalid';
}

const supabaseUrl = sanitizeSupabaseUrl(
  cleanEnvSecret(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)
);
const supabaseAnonKey =
  cleanEnvSecret(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY) ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZra3JiaGxqZ2tua2FiYW5mYWd0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE0NDk0NjYsImV4cCI6MjEwNzAyNTQ2Nn0.wIYf-wxEKRfOTQ7RHfuI2BEj3VvVkNgpIKEd2W04COQ';
const rawServiceRoleKey = cleanEnvSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
const serviceRoleKeyRole = inspectSupabaseKeyRole(rawServiceRoleKey);
const hasServiceRoleKeyFormat = serviceRoleKeyRole === 'service_role';
const serviceRoleKey = hasServiceRoleKeyFormat ? rawServiceRoleKey : '';
const supabaseKey = serviceRoleKey || supabaseAnonKey;

let supabase: SupabaseClient | null = null;
let serviceRoleVerifiedCache: { checkedAt: number; verified: boolean } | null = null;

if (supabaseUrl && supabaseKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });
    if (rawServiceRoleKey && !hasServiceRoleKeyFormat) {
      console.warn(
        `[Server] SUPABASE_SERVICE_ROLE_KEY detected with unexpected role "${serviceRoleKeyRole}". Falling back to admin JWT forwarding.`
      );
    } else {
      console.log(
        `[Server] Supabase client initialized (${hasServiceRoleKeyFormat ? 'service_role' : 'anon+jwt'} mode) with endpoint:`,
        supabaseUrl
      );
    }
  } catch (err) {
    console.warn('[Server] Supabase init warning:', err);
  }
}

async function verifyServiceRoleAccess(forceRefresh = false): Promise<boolean> {
  if (!hasServiceRoleKeyFormat || !supabase) return false;
  const now = Date.now();
  if (!forceRefresh && serviceRoleVerifiedCache && now - serviceRoleVerifiedCache.checkedAt < 60_000) {
    return serviceRoleVerifiedCache.verified;
  }
  try {
    const { error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
    const verified = !error;
    serviceRoleVerifiedCache = { checkedAt: now, verified };
    if (!verified) {
      console.warn('[Server] SUPABASE_SERVICE_ROLE_KEY runtime verification failed; using admin JWT forwarding.');
    }
    return verified;
  } catch {
    serviceRoleVerifiedCache = { checkedAt: now, verified: false };
    return false;
  }
}

function getScopedSupabase(token: string): SupabaseClient {
  const canUseServiceRole =
    hasServiceRoleKeyFormat &&
    supabase &&
    (serviceRoleVerifiedCache === null || serviceRoleVerifiedCache.verified);
  if (canUseServiceRole && supabase) return supabase;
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

function sendDbMutationError(res: Response, context: string, error: any, statusOverride?: number) {
  const rawMsg = String(error?.message || error || 'Database operation failed.');
  const isRls =
    error?.code === '42501' ||
    /row-level security|permission denied|violates row-level/i.test(rawMsg);
  const status = statusOverride ?? (isRls ? 403 : 400);
  const formatted = isRls
    ? `${context}: ${rawMsg} — Server is running in ${hasServiceRoleKeyFormat ? 'fallback' : 'anon+JWT'} mode without a verified SUPABASE_SERVICE_ROLE_KEY. Run the Master Migration SQL once in Supabase SQL Editor (or add SUPABASE_SERVICE_ROLE_KEY + ADMIN_EMAIL to your host environment variables).`
    : `${context}: ${rawMsg}`;
  return res.status(status).json({
    success: false,
    rlsBlocked: isRls,
    error: formatted,
  });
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
    await verifyServiceRoleAccess();
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ success: false, error: 'Session expired or invalid. Please sign in again.' });
    }

    const adminDb = getScopedSupabase(token);
    const envAdminEmails = (process.env.ADMIN_EMAIL || '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const authorizedAdminEmails = new Set<string>([
      'anya.24x7@gmail.com',
      'anya24x77@gmail.com',
      'anilshr76@gmail.com',
      'inquiry@anilshrestha11.com.np',
      ...envAdminEmails,
    ]);
    const userEmail = (user.email || '').trim().toLowerCase();
    const isExplicitAdminRole =
      user.app_metadata?.role === 'admin' || user.user_metadata?.role === 'admin';

    let isAuthorized = authorizedAdminEmails.has(userEmail) || isExplicitAdminRole;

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

async function maybeAutoHealSchemaFromError(
  table: string,
  error: any,
  payloadSample?: Record<string, any>
): Promise<boolean> {
  const parsed = parseMissingSchemaEntity(error);
  if (!parsed) return false;
  if (!getSchemaUpdaterCapabilities(supabaseUrl).autoModeAvailable) return false;

  const extraColumns: ExtraColumnSpec[] = [];
  if (parsed.kind === 'column' && parsed.column) {
    const targetTable = parsed.table || table;
    extraColumns.push({
      table: targetTable,
      column: parsed.column,
      sampleValue: payloadSample?.[parsed.column],
    });
  }

  const healRes = await runTrustedCmsMigration({
    supabaseUrl,
    extraColumns: extraColumns.length > 0 ? extraColumns : undefined,
  });
  return healRes.success;
}

async function upsertRowWithAutoHeal(
  db: SupabaseClient,
  table: string,
  record: Record<string, any>
): Promise<{ data: any; error: any; schemaHealed?: boolean }> {
  let attempt = await db.from(table).upsert(record, { onConflict: 'id' }).select().single();
  let schemaHealed = false;

  if (attempt.error) {
    const healed = await maybeAutoHealSchemaFromError(table, attempt.error, record);
    if (healed) {
      schemaHealed = true;
      attempt = await db.from(table).upsert(record, { onConflict: 'id' }).select().single();
    }
  }

  if (attempt.error && attempt.error.code === '22P02' && record.id) {
    const uuidRecord = { ...record, id: toUUID(String(record.id)) };
    attempt = await db.from(table).upsert(uuidRecord, { onConflict: 'id' }).select().single();
  }

  return { data: attempt.data, error: attempt.error, schemaHealed };
}

async function deleteRowByIdWithFallback(
  db: SupabaseClient,
  table: string,
  rawId: unknown
): Promise<{ deletedCount: number; error: any }> {
  const cleanId = typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId).trim() : '';
  if (!cleanId) {
    return { deletedCount: 0, error: { message: 'Record ID is required for deletion.' } };
  }

  let attempt = await db.from(table).delete().eq('id', cleanId).select('id');
  if (attempt.error) {
    const healed = await maybeAutoHealSchemaFromError(table, attempt.error);
    if (healed) {
      attempt = await db.from(table).delete().eq('id', cleanId).select('id');
    }
  }

  const uuidId = toUUID(cleanId);
  if (
    uuidId !== cleanId &&
    (attempt.error?.code === '22P02' || (!attempt.error && (!attempt.data || attempt.data.length === 0)))
  ) {
    const fallbackAttempt = await db.from(table).delete().eq('id', uuidId).select('id');
    if (!fallbackAttempt.error) {
      attempt = fallbackAttempt;
    } else if (attempt.error?.code === '22P02') {
      attempt = fallbackAttempt;
    }
  }

  if (attempt.error) {
    return { deletedCount: 0, error: attempt.error };
  }

  const deletedCount = Array.isArray(attempt.data) ? attempt.data.length : 0;
  if (deletedCount === 0) {
    // Check whether RLS silently blocked deletion of an existing row
    const { data: stillThere } = await db.from(table).select('id').eq('id', cleanId).maybeSingle();
    if (stillThere) {
      return {
        deletedCount: 0,
        error: { message: `Permission denied by Supabase RLS while deleting from ${table}. Check admin policy.` },
      };
    }
  }

  return { deletedCount, error: null };
}

async function updateRowByIdWithFallback(
  db: SupabaseClient,
  table: string,
  rawId: unknown,
  updates: Record<string, any>
): Promise<{ data: any; error: any }> {
  const cleanId = typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId).trim() : '';
  if (!cleanId) {
    return { data: null, error: { message: 'Record ID is required for update.' } };
  }

  let attempt = await db.from(table).update(updates).eq('id', cleanId).select('id');
  if (attempt.error) {
    const healed = await maybeAutoHealSchemaFromError(table, attempt.error, updates);
    if (healed) {
      attempt = await db.from(table).update(updates).eq('id', cleanId).select('id');
    }
  }

  const uuidId = toUUID(cleanId);
  if (
    uuidId !== cleanId &&
    (attempt.error?.code === '22P02' || (!attempt.error && (!attempt.data || attempt.data.length === 0)))
  ) {
    const fallbackAttempt = await db.from(table).update(updates).eq('id', uuidId).select('id');
    if (!fallbackAttempt.error) {
      attempt = fallbackAttempt;
    } else if (attempt.error?.code === '22P02') {
      attempt = fallbackAttempt;
    }
  }

  if (attempt.error) {
    return { data: null, error: attempt.error };
  }

  if (!attempt.data || attempt.data.length === 0) {
    return {
      data: null,
      error: { message: `No matching row found or update blocked by RLS in ${table} (id: ${cleanId}).` },
    };
  }

  return { data: attempt.data[0], error: null };
}

async function resolveProfileId(db: SupabaseClient, requestedId?: unknown): Promise<string> {
  const cleanRequested =
    typeof requestedId === 'string' && requestedId.trim() ? requestedId.trim() : '';
  const { data: existing } = await db.from('profiles').select('id').limit(1).maybeSingle();
  if (existing?.id) {
    return String(existing.id);
  }
  return cleanRequested || crypto.randomUUID();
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
    id: normalizeRecordId(p.id),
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

function sanitizeProfile(prof: any, resolvedId?: string) {
  return {
    id: resolvedId || normalizeRecordId(prof.id || 'profile-anil-shrestha'),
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
    id: normalizeRecordId(s.id),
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
    id: normalizeRecordId(sk.id),
    name: sk.name || 'Skill',
    category: sk.category || 'General',
    custom_icon_url: sk.custom_icon_url || null,
    sort_order: typeof sk.sort_order === 'number' ? sk.sort_order : 0,
  };
}

function sanitizeExperience(exp: any) {
  return {
    id: normalizeRecordId(exp.id),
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
    id: normalizeRecordId(soc.id),
    platform: soc.platform || 'Platform',
    url: soc.url || 'https://',
    custom_icon_url: soc.custom_icon_url || null,
    sort_order: typeof soc.sort_order === 'number' ? soc.sort_order : 0,
    active: soc.active !== false,
  };
}

function sanitizeMedia(m: any) {
  return {
    id: normalizeRecordId(m.id),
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

function sanitizeSvgMarkup(rawSvg: string): string {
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

function sanitizeBlogSlug(raw: string, fallbackTitle?: string): string {
  const source = (raw || fallbackTitle || `post-${Date.now()}`).trim().toLowerCase();
  const clean = source
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/(^-|-$)/g, '');
  return clean || `post-${Date.now()}`;
}

function extractTextFromBlocks(blocks: any[]): string {
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((block) => {
      if (!block || typeof block !== 'object') return '';
      const parts: string[] = [];
      if (typeof block.content === 'string') parts.push(block.content);
      if (typeof block.title === 'string') parts.push(block.title);
      if (typeof block.caption === 'string') parts.push(block.caption);
      if (Array.isArray(block.items)) {
        for (const it of block.items) {
          if (typeof it === 'string') parts.push(it);
          else if (it && typeof it === 'object') {
            if (typeof it.text === 'string') parts.push(it.text);
            if (typeof it.label === 'string') parts.push(it.label);
            if (typeof it.title === 'string') parts.push(it.title);
            if (typeof it.content === 'string') parts.push(it.content);
          }
        }
      }
      if (Array.isArray(block.rows)) {
        for (const row of block.rows) {
          if (Array.isArray(row)) parts.push(row.join(' '));
        }
      }
      return parts.join(' ');
    })
    .join(' ');
}

function isBlogPostPubliclyLive(b: any): boolean {
  if (!b || b.deleted_at) return false;
  const rawStatus = typeof b.status === 'string' ? b.status : b.published === false ? 'draft' : 'published';
  if (rawStatus === 'draft' || rawStatus === 'archived') return false;
  if (rawStatus === 'scheduled') {
    if (!b.scheduled_at) return false;
    const ts = new Date(b.scheduled_at).getTime();
    return Number.isFinite(ts) && ts <= Date.now();
  }
  return b.published !== false;
}

const LEGACY_BLOG_POST_COLUMNS = new Set([
  'id',
  'title',
  'slug',
  'excerpt',
  'content',
  'category',
  'tags',
  'cover_image_url',
  'alt_text',
  'author_name',
  'reading_time',
  'featured',
  'published',
  'published_at',
  'sort_order',
  'seo_title',
  'seo_description',
  'og_image_url',
  'created_at',
  'updated_at',
]);

function pickLegacyBlogPostFields(full: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const key of Object.keys(full)) {
    if (LEGACY_BLOG_POST_COLUMNS.has(key)) {
      out[key] = full[key];
    }
  }
  return out;
}

function sanitizeBlogPost(b: any) {
  const title = typeof b?.title === 'string' && b.title.trim() ? b.title.trim() : 'Untitled Article';
  const content = typeof b?.content === 'string' ? b.content : '';
  const contentBlocks = Array.isArray(b?.content_blocks) ? b.content_blocks : [];
  const blockText = extractTextFromBlocks(contentBlocks);
  const combinedText = (content || blockText).replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`~\[\]()|-]/g, ' ');
  const computedWords = combinedText.trim() ? combinedText.trim().split(/\s+/).filter(Boolean).length : 0;
  const wordCount =
    typeof b?.word_count === 'number' && b.word_count >= 0 ? Math.round(b.word_count) : computedWords;
  const computedReadingTime = Math.max(1, Math.min(120, Math.round(wordCount / 200) || 1));

  const validStatuses = new Set(['draft', 'published', 'scheduled', 'archived']);
  const derivedStatus = validStatuses.has(b?.status)
    ? b.status
    : b?.published === false
    ? 'draft'
    : 'published';
  const published = derivedStatus === 'published' || (derivedStatus === 'scheduled' && Boolean(b?.published));
  const category = typeof b?.category === 'string' && b.category.trim() ? b.category.trim() : 'Tips & Tricks';
  const authorName =
    typeof b?.author_name === 'string' && b.author_name.trim() ? b.author_name.trim() : 'Anil Shrestha';
  const normalizeFocalPoint = (raw: any): string => {
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (raw && typeof raw === 'object' && typeof raw.x === 'number' && typeof raw.y === 'number') {
      return `${Math.max(0, Math.min(100, Math.round(raw.x)))}% ${Math.max(0, Math.min(100, Math.round(raw.y)))}%`;
    }
    return '50% 50%';
  };
  const focalPoint = normalizeFocalPoint(b?.cover_focal_point);

  return {
    id: normalizeRecordId(b?.id),
    title,
    subtitle: typeof b?.subtitle === 'string' && b.subtitle.trim() ? b.subtitle.trim() : null,
    slug: sanitizeBlogSlug(b?.slug || '', title),
    excerpt: typeof b?.excerpt === 'string' ? b.excerpt.trim() : '',
    content,
    content_blocks: contentBlocks,
    editor_mode: b?.editor_mode === 'markdown' ? 'markdown' : 'visual',
    category,
    category_slug: sanitizeBlogSlug(b?.category_slug || '', category),
    tags: Array.isArray(b?.tags)
      ? Array.from(new Set(b.tags.map((t: any) => String(t).trim()).filter(Boolean)))
      : [],
    cover_image_url: sanitizeSafeUrl(b?.cover_image_url),
    cover_image_caption:
      typeof b?.cover_image_caption === 'string' && b.cover_image_caption.trim()
        ? b.cover_image_caption.trim()
        : null,
    cover_image_credit:
      typeof b?.cover_image_credit === 'string' && b.cover_image_credit.trim()
        ? b.cover_image_credit.trim()
        : null,
    cover_focal_point: focalPoint,
    alt_text: typeof b?.alt_text === 'string' && b.alt_text.trim() ? b.alt_text.trim() : title,
    author_name: authorName,
    author_slug: sanitizeBlogSlug(b?.author_slug || '', authorName),
    author_bio: typeof b?.author_bio === 'string' && b.author_bio.trim() ? b.author_bio.trim() : null,
    author_avatar_url: sanitizeSafeUrl(b?.author_avatar_url),
    reading_time:
      typeof b?.reading_time === 'number' && b.reading_time > 0
        ? Math.min(120, Math.round(b.reading_time))
        : computedReadingTime,
    word_count: wordCount,
    featured: Boolean(b?.featured),
    published,
    status: derivedStatus,
    published_at: b?.published_at || (derivedStatus === 'published' ? new Date().toISOString() : null),
    scheduled_at: b?.scheduled_at || null,
    archived_at: derivedStatus === 'archived' ? b?.archived_at || new Date().toISOString() : null,
    deleted_at: b?.deleted_at || null,
    sort_order: typeof b?.sort_order === 'number' ? b.sort_order : 0,
    seo_title: typeof b?.seo_title === 'string' && b.seo_title.trim() ? b.seo_title.trim() : null,
    seo_description:
      typeof b?.seo_description === 'string' && b.seo_description.trim()
        ? b.seo_description.trim()
        : null,
    canonical_url: sanitizeSafeUrl(b?.canonical_url),
    og_image_url: sanitizeSafeUrl(b?.og_image_url),
    social_title: typeof b?.social_title === 'string' && b.social_title.trim() ? b.social_title.trim() : null,
    social_description:
      typeof b?.social_description === 'string' && b.social_description.trim()
        ? b.social_description.trim()
        : null,
    comments_enabled: b?.comments_enabled !== false,
    views_count: typeof b?.views_count === 'number' && b.views_count >= 0 ? Math.round(b.views_count) : 0,
    previous_slugs: Array.isArray(b?.previous_slugs)
      ? Array.from(new Set(b.previous_slugs.map((s: any) => String(s).trim()).filter(Boolean)))
      : [],
    display_options:
      b?.display_options && typeof b.display_options === 'object'
        ? {
            show_read_time: b.display_options.show_read_time !== false,
            show_published_date: b.display_options.show_published_date !== false,
            show_publish_time: b.display_options.show_publish_time === true,
            show_updated_date: b.display_options.show_updated_date !== false,
            show_author: b.display_options.show_author !== false,
            show_author_bio: b.display_options.show_author_bio !== false,
            show_views: b.display_options.show_views !== false,
            show_toc: b.display_options.show_toc !== false,
            show_tags: b.display_options.show_tags !== false,
            show_share: b.display_options.show_share !== false,
            show_bookmark: b.display_options.show_bookmark !== false,
            show_excerpt: b.display_options.show_excerpt !== false,
            show_cover_image: b.display_options.show_cover_image !== false,
            show_related: b.display_options.show_related !== false,
          }
        : {},
    updated_at: new Date().toISOString(),
  };
}

function sanitizeBlogCategory(c: any) {
  const name = typeof c?.name === 'string' && c.name.trim() ? c.name.trim() : 'Category';
  return {
    id: normalizeRecordId(c?.id),
    name,
    slug: sanitizeBlogSlug(c?.slug || '', name),
    description: typeof c?.description === 'string' ? c.description.trim() : '',
    color: typeof c?.color === 'string' && c.color.trim() ? c.color.trim() : '#2563eb',
    sort_order: typeof c?.sort_order === 'number' ? c.sort_order : 0,
    updated_at: new Date().toISOString(),
  };
}

function sanitizeBlogTag(t: any) {
  const name = typeof t?.name === 'string' && t.name.trim() ? t.name.trim() : 'tag';
  return {
    id: normalizeRecordId(t?.id),
    name,
    slug: sanitizeBlogSlug(t?.slug || '', name),
    description: typeof t?.description === 'string' ? t.description.trim() : '',
  };
}

function sanitizeBlogMedia(m: any) {
  const focal =
    typeof m?.focal_point === 'string' && m.focal_point.trim()
      ? m.focal_point.trim()
      : m?.focal_point && typeof m.focal_point === 'object'
      ? `${Math.max(0, Math.min(100, Math.round(Number(m.focal_point.x ?? 50))))}% ${Math.max(0, Math.min(100, Math.round(Number(m.focal_point.y ?? 50))))}%`
      : '50% 50%';
  return {
    id: normalizeRecordId(m?.id),
    filename: m?.filename || `blog-media-${Date.now()}`,
    original_name: m?.original_name || m?.filename || 'asset',
    url: sanitizeSafeUrl(m?.url) || '',
    storage_path: typeof m?.storage_path === 'string' ? m.storage_path : null,
    folder: typeof m?.folder === 'string' && m.folder.trim() ? m.folder.trim() : 'general',
    mime_type: m?.mime_type || 'image/jpeg',
    file_size: typeof m?.file_size === 'number' ? m.file_size : 0,
    width: typeof m?.width === 'number' ? m.width : null,
    height: typeof m?.height === 'number' ? m.height : null,
    aspect_ratio: typeof m?.aspect_ratio === 'string' ? m.aspect_ratio : null,
    alt_text: typeof m?.alt_text === 'string' ? m.alt_text.trim() : null,
    caption: typeof m?.caption === 'string' ? m.caption.trim() : null,
    credit: typeof m?.credit === 'string' ? m.credit.trim() : null,
    focal_point: focal,
    used_in_post_ids: Array.isArray(m?.used_in_post_ids)
      ? m.used_in_post_ids.map((id: any) => String(id).trim()).filter(Boolean)
      : [],
    created_at: m?.created_at || new Date().toISOString(),
  };
}

function sanitizeBlogComment(c: any) {
  const rawName = typeof c?.author_name === 'string' ? c.author_name.trim() : '';
  const rawBody = typeof c?.body === 'string' ? c.body.trim() : '';
  return {
    id: normalizeRecordId(c?.id),
    post_id: String(c?.post_id || '').trim(),
    author_name: rawName.replace(/<[^>]*>?/gm, '').slice(0, 80) || 'Reader',
    author_email:
      typeof c?.author_email === 'string' && c.author_email.trim()
        ? c.author_email.trim().slice(0, 120)
        : null,
    body: rawBody.replace(/<[^>]*>?/gm, '').slice(0, 2000),
    approved: c?.approved !== false,
    created_at: c?.created_at || new Date().toISOString(),
  };
}

async function upsertBlogPostGraceful(
  db: SupabaseClient,
  clean: Record<string, any>
): Promise<{ data: any; error: any; schemaWarning?: string }> {
  const attempt = await upsertRowWithAutoHeal(db, 'blog_posts', clean);
  if (!attempt.error) {
    return { data: attempt.data, error: null };
  }
  const isMissingCol =
    attempt.error.code === '42703' ||
    attempt.error.code === 'PGRST204' ||
    /column|schema cache/i.test(attempt.error.message || '');
  if (!isMissingCol) {
    return { data: null, error: attempt.error };
  }
  const legacyPayload = pickLegacyBlogPostFields(clean);
  const fallback = await upsertRowWithAutoHeal(db, 'blog_posts', legacyPayload);
  if (fallback.error) {
    return { data: null, error: fallback.error };
  }
  return {
    data: { ...clean, ...(fallback.data || {}) },
    error: null,
    schemaWarning:
      'Extended blog columns are not yet present in Supabase. Core article saved; run the 1-Click Schema Updater in Settings to persist subtitle, blocks, scheduling, and revision history in the cloud.',
  };
}

function sanitizeArcadeToolsList(raw: any): any[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    .map((item, idx) => ({
      id: String(item.id).trim(),
      ...(typeof item.slug === 'string' && item.slug.trim()
        ? {
            slug: item.slug
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9\s-]+/g, '')
              .replace(/\s+/g, '-')
              .replace(/-{2,}/g, '-')
              .replace(/(^-|-$)/g, ''),
          }
        : {}),
      kind: item.kind === 'link' || item.kind === 'embed' ? item.kind : 'builtin',
      ...(item.embedMode === 'direct' || item.embedMode === 'proxy'
        ? { embedMode: item.embedMode }
        : {}),
      ...(item.builtinKey ? { builtinKey: String(item.builtinKey) } : {}),
      label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Creative Tool',
      shortLabel: typeof item.shortLabel === 'string' ? item.shortLabel.trim() : undefined,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim() : undefined,
      description: typeof item.description === 'string' ? item.description.trim() : undefined,
      icon: typeof item.icon === 'string' ? item.icon.trim() : 'wrench',
      ...(typeof item.customIconUrl === 'string' && item.customIconUrl.trim()
        ? { customIconUrl: item.customIconUrl.trim() }
        : {}),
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
    id: normalizeRecordId(t.id),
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

export function runStartupAutoSchemaCheck() {
  if (getSchemaUpdaterCapabilities(supabaseUrl).autoModeAvailable) {
    void runTrustedCmsMigration({ supabaseUrl })
      .then((r) => {
        if (r.success) {
          console.log(`[Server] Auto-schema verification passed (${r.method}).`);
        } else {
          console.warn('[Server] Auto-schema verification notice:', r.message);
        }
      })
      .catch((err) => console.warn('[Server] Auto-schema startup exception:', err?.message || err));
  }
}

export function createApiApp(): express.Express {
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

  const jsonParser = express.json({ limit: '50mb' });
  const urlencodedParser = express.urlencoded({ extended: true, limit: '50mb' });

  app.use((req, res, next) => {
    if (req.body !== undefined && req.readableEnded) {
      return next();
    }
    return jsonParser(req, res, next);
  });
  app.use((req, res, next) => {
    if (req.body !== undefined && req.readableEnded) {
      return next();
    }
    return urlencodedParser(req, res, next);
  });

  // API Route: Status check
  app.get('/api/status', async (_req: Request, res: Response) => {
    if (!supabase) {
      return res.json({ connected: false, backend: 'express', message: 'Supabase client not initialized' });
    }
    try {
      const [
        serviceRoleVerified,
        projRes,
        srvRes,
        skRes,
        expRes,
        socRes,
        testiRes,
        blogRes,
        settRes,
      ] = await Promise.all([
        verifyServiceRoleAccess(),
        supabase.from('projects').select('*', { count: 'exact', head: true }).eq('published', true),
        supabase.from('services').select('*', { count: 'exact', head: true }).eq('active', true),
        supabase.from('skills').select('*', { count: 'exact', head: true }),
        supabase.from('experience').select('*', { count: 'exact', head: true }),
        supabase.from('social_links').select('*', { count: 'exact', head: true }).eq('active', true),
        supabase.from('testimonials').select('*', { count: 'exact', head: true }).eq('published', true),
        supabase.from('blog_posts').select('*', { count: 'exact', head: true }).eq('published', true),
        supabase.from('site_settings').select('id, extended_settings').limit(1),
      ]);
      const testimonialsFromFile = getTestimonialsFromFile().filter((t: any) => t.published !== false);
      const schemaReady =
        !projRes.error &&
        !srvRes.error &&
        !skRes.error &&
        !expRes.error &&
        !socRes.error &&
        !testiRes.error &&
        !blogRes.error &&
        !settRes.error;
      return res.json({
        connected: true,
        backend: 'express',
        supabaseUrl,
        writeMode: serviceRoleVerified ? 'service_role' : 'admin_jwt_rls',
        serviceRoleKeyRole,
        serviceRoleVerified,
        schemaReady,
        counts: {
          projects: projRes.count || 0,
          services: srvRes.count || 0,
          skills: skRes.count || 0,
          experience: expRes.count || 0,
          social_links: socRes.count || 0,
          testimonials: testiRes.count ?? testimonialsFromFile.length,
          blog_posts: blogRes.count ?? 0,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ connected: false, backend: 'express', error: err.message });
    }
  });

  // API Route: Admin Schema & Backend Link Health Inspector
  app.get('/api/admin/schema-health', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) {
      return res.status(503).json({ connected: false, error: 'Supabase client not initialized' });
    }
    const db = getAdminDb(req);
    try {
      const serviceRoleVerified = await verifyServiceRoleAccess(true);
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
        'blog_categories',
        'blog_tags',
        'blog_post_tags',
        'blog_media',
        'blog_revisions',
        'blog_comments',
        'blog_bookmarks',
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

      let isAdminRlsReady: boolean | null = null;
      let rlsDiagnosticError: string | null = null;
      if (serviceRoleVerified) {
        isAdminRlsReady = true;
      } else {
        const { data: rlsOk, error: rlsErr } = await db.rpc('is_admin');
        if (rlsErr) {
          isAdminRlsReady = false;
          rlsDiagnosticError = rlsErr.message;
        } else {
          isAdminRlsReady = Boolean(rlsOk);
          if (!rlsOk) {
            rlsDiagnosticError = 'public.is_admin() returned false for your signed-in account.';
          }
        }
      }

      return res.json({
        connected: true,
        supabaseUrl,
        authMode: serviceRoleVerified ? 'service_role' : 'jwt_forwarded',
        serviceRoleConfigured: serviceRoleVerified,
        serviceRoleKeyRole,
        serviceRoleVerified,
        isAdminRlsReady,
        rlsDiagnosticError,
        envFlags: {
          hasSupabaseUrl: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
          hasAnonKey: Boolean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY),
          hasServiceRoleKey: Boolean(rawServiceRoleKey),
          hasAdminEmail: Boolean(process.env.ADMIN_EMAIL),
        },
        extendedSettingsColumnReady: !extColErr,
        extendedColumnError: extColErr?.message || null,
        autoUpdater: getSchemaUpdaterCapabilities(supabaseUrl),
        tables: tableResults,
        checkedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(500).json({ connected: false, error: err.message });
    }
  });

  // API Route: Automatic Supabase Schema & Table Updater (executes ONLY trusted CMS DDL, never arbitrary SQL)
  app.post('/api/admin/auto-update-schema', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) {
      return res.status(503).json({ success: false, error: 'Supabase client not initialized' });
    }
    const db = getAdminDb(req);
    try {
      const accessToken =
        typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : undefined;
      const dbUrl =
        typeof req.body?.dbUrl === 'string' ? req.body.dbUrl.trim() : undefined;

      if (accessToken && accessToken.length > 300) {
        return res.status(400).json({ success: false, error: 'Invalid Supabase access token length.' });
      }
      if (dbUrl && !/^postgres(ql)?:\/\//i.test(dbUrl)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid Postgres connection URI. It must start with postgresql:// or postgres://.',
        });
      }

      const result = await runTrustedCmsMigration({
        supabaseUrl,
        accessToken: accessToken || undefined,
        dbUrl: dbUrl || undefined,
      });

      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.message,
          autoUpdater: getSchemaUpdaterCapabilities(supabaseUrl),
        });
      }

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
        'blog_categories',
        'blog_tags',
        'blog_post_tags',
        'blog_media',
        'blog_revisions',
        'blog_comments',
        'blog_bookmarks',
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

      return res.json({
        success: true,
        method: result.method,
        message: result.message,
        repairedColumns: result.repairedColumns || [],
        tables: tableResults,
        autoUpdater: getSchemaUpdaterCapabilities(supabaseUrl),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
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
        blogCatRes,
        blogTagRes,
        blogPostTagRes,
        blogMediaRes,
        blogCommentRes,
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
        supabase.from('blog_posts').select('*').order('sort_order', { ascending: true }).order('published_at', { ascending: false }).then((r) => r, () => ({ data: null })),
        supabase.from('blog_categories').select('*').order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
        supabase.from('blog_tags').select('*').order('name', { ascending: true }).then((r) => r, () => ({ data: null })),
        supabase.from('blog_post_tags').select('*').then((r) => r, () => ({ data: null })),
        supabase.from('blog_media').select('*').order('created_at', { ascending: false }).then((r) => r, () => ({ data: null })),
        supabase.from('blog_comments').select('*').eq('approved', true).order('created_at', { ascending: true }).then((r) => r, () => ({ data: null })),
      ]);

      if (profErr || projErr || settsErr) {
        console.warn('[Server] Supabase data read notice:', profErr || projErr || settsErr);
      }

      const publicSettings = buildMergedPublicSettings(siteSettings, getExtendedSettings());

      const liveTestimonials = (testiRes as any)?.data;
      const resolvedTestimonials = Array.isArray(liveTestimonials)
        ? liveTestimonials
        : getTestimonialsFromFile().filter((t: any) => t.published !== false);

      const rawBlogs = Array.isArray((blogRes as any)?.data) ? (blogRes as any).data : [];
      const liveBlogs = rawBlogs.filter(isBlogPostPubliclyLive);
      const livePostIds = new Set(liveBlogs.map((b: any) => String(b.id)));
      const rawComments = Array.isArray((blogCommentRes as any)?.data) ? (blogCommentRes as any).data : [];
      const liveComments = rawComments
        .filter((c: any) => livePostIds.has(String(c.post_id)))
        .map(({ author_email: _omitEmail, ...safeComment }: any) => safeComment);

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
        blogPosts: liveBlogs,
        blogCategories: Array.isArray((blogCatRes as any)?.data) ? (blogCatRes as any).data : [],
        blogTags: Array.isArray((blogTagRes as any)?.data) ? (blogTagRes as any).data : [],
        blogPostTags: Array.isArray((blogPostTagRes as any)?.data) ? (blogPostTagRes as any).data : [],
        blogMedia: Array.isArray((blogMediaRes as any)?.data) ? (blogMediaRes as any).data : [],
        blogComments: liveComments,
      });
    } catch (err: any) {
      console.error('[Server] /api/data error:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // API Route: Authenticated Admin Full Bootstrap (includes drafts, inactive links, inquiries, blog drafts, revisions, comments)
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
        blogCatRes,
        blogTagRes,
        blogPostTagRes,
        blogMediaRes,
        blogRevRes,
        blogCommentRes,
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
        db.from('blog_categories').select('*').order('sort_order', { ascending: true }).then((r) => r, () => ({ data: null })),
        db.from('blog_tags').select('*').order('name', { ascending: true }).then((r) => r, () => ({ data: null })),
        db.from('blog_post_tags').select('*').then((r) => r, () => ({ data: null })),
        db.from('blog_media').select('*').order('created_at', { ascending: false }).then((r) => r, () => ({ data: null })),
        db.from('blog_revisions').select('*').order('created_at', { ascending: false }).limit(200).then((r) => r, () => ({ data: null })),
        db.from('blog_comments').select('*').order('created_at', { ascending: false }).then((r) => r, () => ({ data: null })),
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
        blogCategories: Array.isArray((blogCatRes as any)?.data) ? (blogCatRes as any).data : [],
        blogTags: Array.isArray((blogTagRes as any)?.data) ? (blogTagRes as any).data : [],
        blogPostTags: Array.isArray((blogPostTagRes as any)?.data) ? (blogPostTagRes as any).data : [],
        blogMedia: Array.isArray((blogMediaRes as any)?.data) ? (blogMediaRes as any).data : [],
        blogRevisions: Array.isArray((blogRevRes as any)?.data) ? (blogRevRes as any).data : [],
        blogComments: Array.isArray((blogCommentRes as any)?.data) ? (blogCommentRes as any).data : [],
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
      const cleanProject = sanitizeProject(req.body);
      const { data, error } = await upsertRowWithAutoHeal(db, 'projects', cleanProject);
      if (error) {
        console.error('[Server] save-project error:', error);
        if (error.code === '23505') {
          return res.status(400).json({
            success: false,
            error: `A project with URL slug "${cleanProject.slug}" already exists. Please choose a unique slug.`,
          });
        }
        return sendDbMutationError(res, 'Project save failed', error);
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
      const { error } = await deleteRowByIdWithFallback(db, 'projects', id);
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
      const { error } = await updateRowByIdWithFallback(db, 'projects', id, {
        published: Boolean(published),
        updated_at: new Date().toISOString(),
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, published: Boolean(published) });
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
      const { error } = await updateRowByIdWithFallback(db, 'projects', id, {
        featured: Boolean(featured),
        updated_at: new Date().toISOString(),
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, featured: Boolean(featured) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Public Blog Posts Query (paginated, searchable, filterable, live-only)
  app.get('/api/blog/posts', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
      const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
      const author = typeof req.query.author === 'string' ? req.query.author.trim().toLowerCase() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'latest';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 12));

      const { data: rawPosts, error } = await supabase
        .from('blog_posts')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('published_at', { ascending: false });
      if (error) return res.status(400).json({ success: false, error: error.message });

      let list = (rawPosts || []).filter(isBlogPostPubliclyLive);

      if (category) {
        list = list.filter(
          (p: any) =>
            sanitizeBlogSlug(p.category_slug || '', p.category) === category ||
            String(p.category || '').toLowerCase() === category
        );
      }
      if (tag) {
        list = list.filter((p: any) =>
          (Array.isArray(p.tags) ? p.tags : []).some(
            (t: string) => sanitizeBlogSlug(t) === tag || t.toLowerCase() === tag
          )
        );
      }
      if (author) {
        list = list.filter(
          (p: any) =>
            sanitizeBlogSlug(p.author_slug || '', p.author_name) === author ||
            String(p.author_name || '').toLowerCase() === author
        );
      }
      if (q) {
        list = list.filter((p: any) => {
          const hay = [
            p.title,
            p.subtitle,
            p.excerpt,
            p.category,
            p.author_name,
            Array.isArray(p.tags) ? p.tags.join(' ') : '',
            p.content,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
      }

      if (sort === 'popular') {
        list.sort((a: any, b: any) => (b.views_count || 0) - (a.views_count || 0));
      } else if (sort === 'oldest') {
        list.sort(
          (a: any, b: any) =>
            new Date(a.published_at || a.created_at || 0).getTime() -
            new Date(b.published_at || b.created_at || 0).getTime()
        );
      } else if (sort === 'featured') {
        list.sort((a: any, b: any) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
      } else {
        list.sort(
          (a: any, b: any) =>
            new Date(b.published_at || b.created_at || 0).getTime() -
            new Date(a.published_at || a.created_at || 0).getTime()
        );
      }

      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const items = list.slice((safePage - 1) * limit, safePage * limit);

      return res.json({
        success: true,
        items,
        total,
        page: safePage,
        limit,
        totalPages,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Public Single Blog Post by Slug (resolves previous_slugs redirects)
  app.get('/api/blog/posts/:slug', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const targetSlug = sanitizeBlogSlug(req.params.slug || '');
      if (!targetSlug) return res.status(404).json({ success: false, error: 'Article not found' });

      const { data: rawPosts, error } = await supabase.from('blog_posts').select('*');
      if (error) return res.status(400).json({ success: false, error: error.message });

      const livePosts = (rawPosts || []).filter(isBlogPostPubliclyLive);
      const exactMatch = livePosts.find((p: any) => p.slug === targetSlug);
      if (exactMatch) {
        return res.json({ success: true, post: exactMatch, redirectToSlug: null });
      }

      const prevMatch = livePosts.find(
        (p: any) => Array.isArray(p.previous_slugs) && p.previous_slugs.includes(targetSlug)
      );
      if (prevMatch) {
        if (req.query.rawRedirect === '1') {
          return res.redirect(301, `/blog/${prevMatch.slug}`);
        }
        return res.json({ success: true, post: prevMatch, redirectToSlug: prevMatch.slug });
      }

      return res.status(404).json({ success: false, error: 'Article not found' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Track Public Article View
  app.post('/api/blog/posts/:id/view', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const postId = String(req.params.id || '').trim();
      if (!postId) return res.status(400).json({ success: false, error: 'Invalid post ID' });
      const { error: rpcErr } = await supabase.rpc('increment_blog_view', { target_post_id: postId });
      if (!rpcErr) {
        return res.json({ success: true });
      }
      const { data: row } = await supabase
        .from('blog_posts')
        .select('id, views_count')
        .eq('id', postId)
        .maybeSingle();
      if (row) {
        await supabase
          .from('blog_posts')
          .update({ views_count: (Number(row.views_count) || 0) + 1 })
          .eq('id', postId);
      }
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Public Comments Read & Submit
  app.get('/api/blog/comments/:postId', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const postId = String(req.params.postId || '').trim();
      const { data, error } = await supabase
        .from('blog_comments')
        .select('id, post_id, author_name, body, approved, created_at')
        .eq('post_id', postId)
        .eq('approved', true)
        .order('created_at', { ascending: true });
      if (error) return res.json({ success: true, comments: [] });
      return res.json({ success: true, comments: data || [] });
    } catch {
      return res.json({ success: true, comments: [] });
    }
  });

  app.post('/api/blog/comments', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const clientIp =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
      if (!checkContactRateLimit(`comment:${clientIp}`)) {
        return res.status(429).json({ success: false, error: 'Too many comments submitted recently. Please wait a bit.' });
      }
      if (req.body?._hp || req.body?.website) {
        return res.status(400).json({ success: false, error: 'Spam check failed.' });
      }
      const postId = String(req.body?.post_id || '').trim();
      const authorName = typeof req.body?.author_name === 'string' ? req.body.author_name.trim() : '';
      const bodyText = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      if (!postId || authorName.length < 2 || bodyText.length < 3) {
        return res.status(400).json({ success: false, error: 'Name and comment message are required.' });
      }
      const { data: targetPost } = await supabase.from('blog_posts').select('*').eq('id', postId).maybeSingle();
      if (!targetPost || !isBlogPostPubliclyLive(targetPost)) {
        return res.status(404).json({ success: false, error: 'Article not found.' });
      }
      if (targetPost.comments_enabled === false) {
        return res.status(403).json({ success: false, error: 'Comments are closed for this article.' });
      }
      const cleanComment = sanitizeBlogComment({
        id: crypto.randomUUID(),
        post_id: postId,
        author_name: authorName,
        author_email: req.body?.author_email,
        body: bodyText,
        approved: true,
      });
      const { data, error } = await supabase
        .from('blog_comments')
        .insert(cleanComment)
        .select('id, post_id, author_name, body, approved, created_at')
        .single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, comment: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Public Bookmarks Toggle
  app.post('/api/blog/bookmarks/toggle', async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    try {
      const postId = String(req.body?.post_id || '').trim();
      const visitorKey = String(req.body?.visitor_key || req.headers['x-visitor-key'] || '').trim();
      if (!postId || !visitorKey || visitorKey.length > 120) {
        return res.status(400).json({ success: false, error: 'Valid post_id and visitor_key required.' });
      }
      const { data: existing } = await supabase
        .from('blog_bookmarks')
        .select('id')
        .eq('post_id', postId)
        .eq('visitor_key', visitorKey)
        .maybeSingle();
      if (existing?.id) {
        await supabase.from('blog_bookmarks').delete().eq('id', existing.id);
        return res.json({ success: true, bookmarked: false, post_id: postId });
      }
      await supabase.from('blog_bookmarks').insert({
        id: crypto.randomUUID(),
        post_id: postId,
        visitor_key: visitorKey,
      });
      return res.json({ success: true, bookmarked: true, post_id: postId });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Save Blog Post (with slug redirect history, tag links, and revision snapshot)
  app.post('/api/admin/save-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeBlogPost(req.body);

      // Preserve previous slug for 301/canonical redirects if slug changed
      const { data: existingPost } = await db
        .from('blog_posts')
        .select('id, slug, previous_slugs')
        .eq('id', clean.id)
        .maybeSingle();
      if (existingPost?.slug && existingPost.slug !== clean.slug) {
        const mergedPrev = new Set<string>([
          ...(Array.isArray(existingPost.previous_slugs) ? existingPost.previous_slugs : []),
          ...(Array.isArray(clean.previous_slugs) ? clean.previous_slugs : []),
          String(existingPost.slug),
        ]);
        mergedPrev.delete(clean.slug);
        clean.previous_slugs = Array.from(mergedPrev);
      }

      const { data, error, schemaWarning } = await upsertBlogPostGraceful(db, clean);
      if (error) {
        if (error.code === '23505') {
          return res.status(400).json({
            success: false,
            error: `A blog post with URL slug "${clean.slug}" already exists. Please choose a unique slug.`,
          });
        }
        return sendDbMutationError(res, 'Blog post sync failed', error);
      }

      // Sync category & tags relation tables gracefully
      try {
        if (clean.category) {
          const catSlug = sanitizeBlogSlug(clean.category_slug || '', clean.category);
          await db
            .from('blog_categories')
            .upsert(
              {
                id: `cat-${catSlug}`,
                name: clean.category,
                slug: catSlug,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'slug' }
            );
        }

        if (Array.isArray(clean.tags)) {
          await db.from('blog_post_tags').delete().eq('post_id', clean.id);
          for (const rawTag of clean.tags) {
            const tagName = String(rawTag || '').trim();
            if (!tagName) continue;
            const tagSlug = sanitizeBlogSlug(tagName);
            const { data: savedTag } = await db
              .from('blog_tags')
              .upsert(
                { id: `tag-${tagSlug}`, name: tagName, slug: tagSlug },
                { onConflict: 'slug' }
              )
              .select('id')
              .maybeSingle();
            const tagId = savedTag?.id || `tag-${tagSlug}`;
            await db.from('blog_post_tags').upsert({ post_id: clean.id, tag_id: tagId });
          }
        }

        if (req.body?.createRevision !== false) {
          await db.from('blog_revisions').insert({
            id: crypto.randomUUID(),
            post_id: clean.id,
            title: clean.title,
            subtitle: clean.subtitle || '',
            excerpt: clean.excerpt,
            content: clean.content,
            content_blocks: clean.content_blocks,
            status: clean.status,
            revision_note:
              typeof req.body?.revisionNote === 'string' && req.body.revisionNote.trim()
                ? req.body.revisionNote.trim()
                : `Saved ${clean.status} snapshot`,
            author_name: (req as any).adminUser?.email || clean.author_name || 'Anil Shrestha',
            created_at: new Date().toISOString(),
          });
        }
      } catch {
        // Non-blocking if auxiliary tables haven't been created yet
      }

      return res.json({
        success: true,
        post: data || clean,
        ...(schemaWarning ? { schemaWarning } : {}),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Delete Blog Post (soft-delete to Trash by default, permanent when requested)
  app.post('/api/admin/delete-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, permanent } = req.body;
      if (!permanent) {
        const now = new Date().toISOString();
        const { error: softErr } = await updateRowByIdWithFallback(db, 'blog_posts', id, {
          deleted_at: now,
          published: false,
          status: 'archived',
          updated_at: now,
        });
        if (!softErr) {
          return res.json({ success: true, id, trashed: true });
        }
        const isMissingCol =
          softErr.code === '42703' || softErr.code === 'PGRST204' || /column|schema cache/i.test(softErr.message || '');
        if (!isMissingCol) {
          return res.status(400).json({ success: false, error: softErr.message });
        }
      }
      const { error } = await deleteRowByIdWithFallback(db, 'blog_posts', id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, permanent: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Restore Trashed Blog Post
  app.post('/api/admin/restore-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, status } = req.body;
      const targetStatus = status === 'published' ? 'published' : 'draft';
      const now = new Date().toISOString();
      const { error } = await updateRowByIdWithFallback(db, 'blog_posts', id, {
        deleted_at: null,
        archived_at: null,
        status: targetStatus,
        published: targetStatus === 'published',
        updated_at: now,
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, status: targetStatus });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Duplicate Blog Post
  app.post('/api/admin/duplicate-blog-post', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id } = req.body;
      const { data: source, error: fetchErr } = await db.from('blog_posts').select('*').eq('id', id).maybeSingle();
      if (fetchErr || !source) {
        return res.status(404).json({ success: false, error: 'Source post not found' });
      }
      const copyPayload = sanitizeBlogPost({
        ...source,
        id: crypto.randomUUID(),
        title: `${source.title} (Copy)`,
        slug: `${source.slug}-copy-${Date.now().toString().slice(-4)}`,
        status: 'draft',
        published: false,
        published_at: null,
        scheduled_at: null,
        archived_at: null,
        deleted_at: null,
        featured: false,
        views_count: 0,
        previous_slugs: [],
      });
      const { data, error, schemaWarning } = await upsertBlogPostGraceful(db, copyPayload);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, post: data || copyPayload, ...(schemaWarning ? { schemaWarning } : {}) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Bulk Blog Actions
  app.post('/api/admin/bulk-blog-action', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
      const action = String(req.body?.action || '').trim();
      if (ids.length === 0 || !action) {
        return res.status(400).json({ success: false, error: 'ids and action are required' });
      }
      const now = new Date().toISOString();
      for (const id of ids) {
        if (action === 'delete') {
          await deleteRowByIdWithFallback(db, 'blog_posts', id);
        } else if (action === 'trash') {
          await updateRowByIdWithFallback(db, 'blog_posts', id, {
            deleted_at: now,
            published: false,
            status: 'archived',
            updated_at: now,
          });
        } else if (action === 'restore') {
          await updateRowByIdWithFallback(db, 'blog_posts', id, {
            deleted_at: null,
            archived_at: null,
            status: 'draft',
            published: false,
            updated_at: now,
          });
        } else if (action === 'publish') {
          await updateRowByIdWithFallback(db, 'blog_posts', id, {
            status: 'published',
            published: true,
            published_at: now,
            deleted_at: null,
            archived_at: null,
            updated_at: now,
          });
        } else if (action === 'unpublish' || action === 'draft') {
          await updateRowByIdWithFallback(db, 'blog_posts', id, {
            status: 'draft',
            published: false,
            updated_at: now,
          });
        } else if (action === 'archive') {
          await updateRowByIdWithFallback(db, 'blog_posts', id, {
            status: 'archived',
            published: false,
            archived_at: now,
            updated_at: now,
          });
        }
      }
      return res.json({ success: true, count: ids.length, action });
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
      const now = new Date().toISOString();
      const updates: Record<string, any> = {
        published: Boolean(published),
        status: published ? 'published' : 'draft',
        updated_at: now,
      };
      if (published) {
        updates.published_at = now;
        updates.deleted_at = null;
        updates.archived_at = null;
      }
      let { error } = await updateRowByIdWithFallback(db, 'blog_posts', id, updates);
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legacyFallback = await updateRowByIdWithFallback(db, 'blog_posts', id, {
          published: Boolean(published),
          ...(published ? { published_at: now } : {}),
          updated_at: now,
        });
        error = legacyFallback.error;
      }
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
      const { error } = await updateRowByIdWithFallback(db, 'blog_posts', id, {
        featured: Boolean(featured),
        updated_at: new Date().toISOString(),
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, featured: Boolean(featured) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Blog Categories CRUD
  app.post('/api/admin/save-blog-category', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeBlogCategory(req.body);
      const { data, error } = await upsertRowWithAutoHeal(db, 'blog_categories', clean);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, category: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/delete-blog-category', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { error } = await deleteRowByIdWithFallback(db, 'blog_categories', req.body?.id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id: req.body?.id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Blog Tags CRUD
  app.post('/api/admin/save-blog-tag', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeBlogTag(req.body);
      const { data, error } = await upsertRowWithAutoHeal(db, 'blog_tags', clean);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, tag: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/delete-blog-tag', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { error } = await deleteRowByIdWithFallback(db, 'blog_tags', req.body?.id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id: req.body?.id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Restore Blog Revision
  app.post('/api/admin/restore-blog-revision', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const revisionId = String(req.body?.revisionId || '').trim();
      const { data: rev, error: revErr } = await db
        .from('blog_revisions')
        .select('*')
        .eq('id', revisionId)
        .maybeSingle();
      if (revErr || !rev) {
        return res.status(404).json({ success: false, error: 'Revision not found' });
      }
      const { data: existingPost } = await db
        .from('blog_posts')
        .select('*')
        .eq('id', rev.post_id)
        .maybeSingle();
      if (!existingPost) {
        return res.status(404).json({ success: false, error: 'Parent article not found' });
      }
      const restored = sanitizeBlogPost({
        ...existingPost,
        title: rev.title || existingPost.title,
        subtitle: rev.subtitle ?? existingPost.subtitle,
        excerpt: rev.excerpt ?? existingPost.excerpt,
        content: rev.content ?? existingPost.content,
        content_blocks: Array.isArray(rev.content_blocks) ? rev.content_blocks : existingPost.content_blocks,
      });
      const { data, error } = await upsertBlogPostGraceful(db, restored);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, post: data || restored });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Moderate & Delete Blog Comments
  app.post('/api/admin/moderate-blog-comment', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, approved } = req.body;
      const isApproved = Boolean(approved);
      const { error } = await updateRowByIdWithFallback(db, 'blog_comments', id, { approved: isApproved });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id, approved: isApproved });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/delete-blog-comment', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { error } = await deleteRowByIdWithFallback(db, 'blog_comments', req.body?.id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, id: req.body?.id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Update Profile
  app.post('/api/admin/update-profile', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const resolvedId = await resolveProfileId(db, req.body?.id);
      const clean = sanitizeProfile(req.body, resolvedId);
      const { data, error } = await upsertRowWithAutoHeal(db, 'profiles', clean);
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
      const { data, error } = await upsertRowWithAutoHeal(db, 'services', clean);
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
      const { error } = await deleteRowByIdWithFallback(db, 'services', id);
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
      const { data, error } = await upsertRowWithAutoHeal(db, 'skills', clean);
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
      const { error } = await deleteRowByIdWithFallback(db, 'skills', id);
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
      const { data, error } = await upsertRowWithAutoHeal(db, 'experience', clean);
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
      const { error } = await deleteRowByIdWithFallback(db, 'experience', id);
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
          id: String(it.id).trim(),
          sort_order: typeof it.sort_order === 'number' ? it.sort_order : idx + 1,
        }));

      for (const item of normalized) {
        const updatePayload: Record<string, any> = { sort_order: item.sort_order };
        if (hasUpdatedAt) updatePayload.updated_at = now;
        const { error: updErr } = await updateRowByIdWithFallback(db, table, item.id, updatePayload);
        if (updErr) {
          return res.status(400).json({ success: false, error: updErr.message });
        }
      }

      if (table === 'testimonials') {
        const existing = getTestimonialsFromFile();
        if (existing.length > 0) {
          const orderMap = new Map(normalized.map((it) => [it.id, it.sort_order]));
          const updatedFile = existing
            .map((t) => ({
              ...t,
              sort_order: orderMap.get(String(t.id)) ?? orderMap.get(toUUID(String(t.id))) ?? t.sort_order ?? 0,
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
        const toDelete = existingRows
          .map((r: any) => String(r.id))
          .filter((id: string) => !keepIds.has(id) && !keepIds.has(toUUID(id)));
        if (toDelete.length > 0) {
          const { error: delErr } = await db.from('social_links').delete().in('id', toDelete);
          if (delErr) return res.status(400).json({ success: false, error: delErr.message });
        }
      }

      const savedRows: any[] = [];
      for (const clean of cleanedLinks) {
        const { data, error } = await upsertRowWithAutoHeal(db, 'social_links', clean);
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
      const raw = req.body || {};
      const { data: existingSett } = await db
        .from('site_settings')
        .select('id')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      const targetId = raw.id || existingSett?.id || 'settings-1';
      const payload = { ...raw, id: targetId };

      const extended = extractExtendedSettingsPayload(payload);
      const full = sanitizeFullSettings({ ...payload, ...extended });
      const base = sanitizeBaseSettings(payload);

      let savedSettings: any = full;
      let supabaseSynced = false;
      let extendedColumnWarning: string | null = null;

      const { data, error } = await upsertRowWithAutoHeal(db, 'site_settings', full);
      if (error) {
        const isSchemaMissingCol =
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          /column|schema cache/i.test(error.message || '');
        if (!isSchemaMissingCol) {
          return sendDbMutationError(res, 'Supabase site_settings save failed', error);
        }
        extendedColumnWarning = `Extended columns missing in Supabase site_settings (${error.message}). Run the 1-Click Schema Updater to persist full branding & layout settings publicly.`;
        console.warn('[Server] Supabase full save-settings schema fallback notice:', error.message);
        const { data: baseData, error: baseError } = await upsertRowWithAutoHeal(db, 'site_settings', base);
        if (baseError) {
          return sendDbMutationError(res, 'Supabase base site_settings save failed', baseError);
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
      return res.json({
        success: true,
        supabaseSynced,
        extendedColumnWarning,
        siteSettings: merged,
      });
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
      const { data, error } = await upsertRowWithAutoHeal(db, 'media', clean);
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
      const { error } = await deleteRowByIdWithFallback(db, 'media', id);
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

  // API Route: Admin Upload Media directly to Supabase Storage & Database (supports SVG sanitization)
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
        'image/avif',
        'image/gif',
        'image/svg+xml',
        'application/pdf',
      ]);
      const extMimeMap: Record<string, string> = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        avif: 'image/avif',
        gif: 'image/gif',
        svg: 'image/svg+xml',
        pdf: 'application/pdf',
      };
      const rawMime = String(mime_type || '').toLowerCase().trim();
      const mimeAliasMap: Record<string, string> = {
        'image/jpg': 'image/jpeg',
        'image/pjpeg': 'image/jpeg',
        'image/x-png': 'image/png',
      };
      const mappedRawMime = mimeAliasMap[rawMime] || rawMime;
      const fileExt = String(filename || '').split('.').pop()?.toLowerCase() || '';
      const normalizedMime =
        mappedRawMime && mappedRawMime !== 'application/octet-stream'
          ? mappedRawMime
          : extMimeMap[fileExt] || 'image/jpeg';
      if (!allowedMimes.has(normalizedMime)) {
        return res.status(400).json({ success: false, error: `Unsupported file type: ${normalizedMime}` });
      }

      const rawBase64 = String(base64).replace(/^data:.*?;base64,/, '');
      let buffer = Buffer.from(rawBase64, 'base64');
      if (normalizedMime === 'image/svg+xml') {
        const sanitizedSvg = sanitizeSvgMarkup(buffer.toString('utf8'));
        buffer = Buffer.from(sanitizedSvg, 'utf8');
      }
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ success: false, error: 'File exceeds 10 MB upload limit.' });
      }

      const randSuffix = crypto.randomBytes(3).toString('hex');
      const cleanFileName = `${Date.now()}-${randSuffix}-${String(filename).replace(/[^a-zA-Z0-9.-]/g, '_')}`;

      // Upload to Supabase Storage public bucket using authenticated client
      const { error: uploadErr } = await db.storage
        .from('portfolio-media')
        .upload(cleanFileName, buffer, {
          contentType: normalizedMime,
          upsert: false,
        });

      if (uploadErr) {
        return sendDbMutationError(res, 'Supabase Storage upload failed', uploadErr);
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
        id: crypto.randomUUID(),
        filename: cleanFileName,
        original_name: filename,
        url: publicUrl,
        file_size: buffer.length,
        mime_type: normalizedMime,
        dimensions: dimensions || 'Standard',
        alt_text: alt_text || String(filename).split('.')[0],
      });

      const { data: savedData, error: dbErr } = await upsertRowWithAutoHeal(db, 'media', mediaRecord);

      if (dbErr) {
        return sendDbMutationError(res, 'Media metadata save failed', dbErr);
      }

      console.log(`[Server] Uploaded media "${cleanFileName}" to Supabase Storage:`, publicUrl);
      return res.json({ success: true, item: savedData || mediaRecord });
    } catch (err: any) {
      console.error('[Server] upload-media exception:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Admin Upload & Manage Dedicated Blog Media Library
  app.post('/api/admin/upload-blog-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { filename, mime_type, base64, alt_text, caption, credit, folder, width, height, focal_point } = req.body;
      if (!base64 || !filename) {
        return res.status(400).json({ success: false, error: 'Missing file content' });
      }
      const allowedMimes = new Set([
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif',
        'image/svg+xml',
        'application/pdf',
      ]);
      const extMimeMap: Record<string, string> = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        avif: 'image/avif',
        gif: 'image/gif',
        svg: 'image/svg+xml',
        pdf: 'application/pdf',
      };
      const rawMime = String(mime_type || '').toLowerCase().trim();
      const mimeAliasMap: Record<string, string> = {
        'image/jpg': 'image/jpeg',
        'image/pjpeg': 'image/jpeg',
        'image/x-png': 'image/png',
      };
      const mappedRawMime = mimeAliasMap[rawMime] || rawMime;
      const fileExt = String(filename || '').split('.').pop()?.toLowerCase() || '';
      const normalizedMime =
        mappedRawMime && mappedRawMime !== 'application/octet-stream'
          ? mappedRawMime
          : extMimeMap[fileExt] || 'image/jpeg';
      if (!allowedMimes.has(normalizedMime)) {
        return res.status(400).json({ success: false, error: `Unsupported file type: ${normalizedMime}` });
      }

      const rawBase64 = String(base64).replace(/^data:.*?;base64,/, '');
      let buffer = Buffer.from(rawBase64, 'base64');
      if (normalizedMime === 'image/svg+xml') {
        buffer = Buffer.from(sanitizeSvgMarkup(buffer.toString('utf8')), 'utf8');
      }
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ success: false, error: 'File exceeds 10 MB upload limit.' });
      }

      const cleanFolder = typeof folder === 'string' && folder.trim() ? folder.trim().replace(/[^a-z0-9-_]/gi, '_') : 'general';
      const randSuffix = crypto.randomBytes(3).toString('hex');
      const storagePath = `blog/${cleanFolder}/${Date.now()}-${randSuffix}-${String(filename).replace(/[^a-zA-Z0-9.-]/g, '_')}`;

      const { error: uploadErr } = await db.storage
        .from('portfolio-media')
        .upload(storagePath, buffer, {
          contentType: normalizedMime,
          upsert: false,
        });

      if (uploadErr) {
        return sendDbMutationError(res, 'Supabase Storage upload failed', uploadErr);
      }

      const { data: urlData } = db.storage.from('portfolio-media').getPublicUrl(storagePath);
      const publicUrl = urlData?.publicUrl;
      if (!publicUrl) {
        return res.status(500).json({ success: false, error: 'Public URL could not be resolved.' });
      }

      const blogMediaRecord = sanitizeBlogMedia({
        id: crypto.randomUUID(),
        filename: storagePath,
        original_name: filename,
        url: publicUrl,
        folder: cleanFolder,
        mime_type: normalizedMime,
        file_size: buffer.length,
        width: typeof width === 'number' ? width : null,
        height: typeof height === 'number' ? height : null,
        alt_text: alt_text || String(filename).split('.')[0],
        caption: caption || null,
        credit: credit || null,
        focal_point: focal_point || { x: 50, y: 50 },
      });

      const { data: savedData, error: dbErr } = await upsertRowWithAutoHeal(db, 'blog_media', blogMediaRecord);
      if (dbErr) {
        // Fallback to general media table if blog_media table isn't provisioned yet
        await upsertRowWithAutoHeal(db, 'media', sanitizeMedia({
          id: blogMediaRecord.id,
          filename: storagePath,
          original_name: filename,
          url: publicUrl,
          file_size: buffer.length,
          mime_type: normalizedMime,
          dimensions: width && height ? `${width}×${height}` : 'Standard',
          alt_text: blogMediaRecord.alt_text,
        }));
      }

      return res.json({ success: true, item: savedData || blogMediaRecord });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/save-blog-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const clean = sanitizeBlogMedia(req.body);
      const { data, error } = await upsertRowWithAutoHeal(db, 'blog_media', clean);
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, item: data || clean });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/delete-blog-media', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { id, filename } = req.body;
      const { error } = await deleteRowByIdWithFallback(db, 'blog_media', id);
      if (error) return res.status(400).json({ success: false, error: error.message });
      if (filename && !String(filename).includes('..')) {
        try {
          await db.storage.from('portfolio-media').remove([String(filename)]);
        } catch {}
      }
      return res.json({ success: true, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API Route: Push ALL Local State to Supabase (with automatic schema healing & ID preservation)
  app.post('/api/admin/push-all', authenticateAdmin, async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ success: false, error: 'Supabase not connected' });
    const db = getAdminDb(req);
    try {
      const { profile, projects, services, skills, experience, socialLinks, siteSettings, media, testimonials, blogPosts } = req.body;
      const errors: string[] = [];

      if (profile) {
        const resolvedId = await resolveProfileId(db, profile.id);
        const { error } = await upsertRowWithAutoHeal(db, 'profiles', sanitizeProfile(profile, resolvedId));
        if (error) errors.push(`profiles: ${error.message}`);
      }

      if (Array.isArray(projects) && projects.length > 0) {
        for (const p of projects) {
          const { error } = await upsertRowWithAutoHeal(db, 'projects', sanitizeProject(p));
          if (error) { errors.push(`projects: ${error.message}`); break; }
        }
      }

      if (Array.isArray(services) && services.length > 0) {
        for (const s of services) {
          const { error } = await upsertRowWithAutoHeal(db, 'services', sanitizeService(s));
          if (error) { errors.push(`services: ${error.message}`); break; }
        }
      }

      if (Array.isArray(skills) && skills.length > 0) {
        for (const sk of skills) {
          const { error } = await upsertRowWithAutoHeal(db, 'skills', sanitizeSkill(sk));
          if (error) { errors.push(`skills: ${error.message}`); break; }
        }
      }

      if (Array.isArray(experience) && experience.length > 0) {
        for (const exp of experience) {
          const { error } = await upsertRowWithAutoHeal(db, 'experience', sanitizeExperience(exp));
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
          const healed = await maybeAutoHealSchemaFromError('social_links', exSocErr);
          if (!healed) {
            errors.push(`social_links: ${exSocErr.message}`);
          }
        } else if (Array.isArray(existingSocials)) {
          const toDelete = existingSocials
            .map((r: any) => String(r.id))
            .filter((id: string) => !keepIds.has(id) && !keepIds.has(toUUID(id)));
          if (toDelete.length > 0) await db.from('social_links').delete().in('id', toDelete);
        }
        for (const clean of cleanedSocials) {
          const { error } = await upsertRowWithAutoHeal(db, 'social_links', clean);
          if (error) { errors.push(`social_links: ${error.message}`); break; }
        }
      }

      if (Array.isArray(media) && media.length > 0) {
        for (const m of media) {
          const { error } = await upsertRowWithAutoHeal(db, 'media', sanitizeMedia(m));
          if (error) { errors.push(`media: ${error.message}`); break; }
        }
      }

      if (Array.isArray(testimonials) && testimonials.length > 0) {
        const cleanedList = testimonials.map(sanitizeTestimonial);
        saveTestimonialsToFile(cleanedList);
        for (const t of cleanedList) {
          const { error } = await upsertRowWithAutoHeal(db, 'testimonials', t);
          if (error) { errors.push(`testimonials: ${error.message}`); break; }
        }
      }

      if (Array.isArray(blogPosts) && blogPosts.length > 0) {
        for (const b of blogPosts) {
          const { error } = await upsertBlogPostGraceful(db, sanitizeBlogPost(b));
          if (error) { errors.push(`blog_posts: ${error.message}`); break; }
        }
      }

      const { blogCategories, blogTags, blogMedia } = req.body;
      if (Array.isArray(blogCategories) && blogCategories.length > 0) {
        for (const c of blogCategories) {
          const { error } = await upsertRowWithAutoHeal(db, 'blog_categories', sanitizeBlogCategory(c));
          if (error) break;
        }
      }
      if (Array.isArray(blogTags) && blogTags.length > 0) {
        for (const t of blogTags) {
          const { error } = await upsertRowWithAutoHeal(db, 'blog_tags', sanitizeBlogTag(t));
          if (error) break;
        }
      }
      if (Array.isArray(blogMedia) && blogMedia.length > 0) {
        for (const bm of blogMedia) {
          const { error } = await upsertRowWithAutoHeal(db, 'blog_media', sanitizeBlogMedia(bm));
          if (error) break;
        }
      }

      if (siteSettings) {
        const { data: existingSett } = await db
          .from('site_settings')
          .select('id')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        const settPayload = { ...siteSettings, id: siteSettings.id || existingSett?.id || 'settings-1' };
        const extended = extractExtendedSettingsPayload(settPayload);
        const full = sanitizeFullSettings({ ...settPayload, ...extended });
        const base = sanitizeBaseSettings(settPayload);
        saveExtendedSettings({ ...extended, extended_settings: extended });
        const { error: settErr } = await upsertRowWithAutoHeal(db, 'site_settings', full);
        if (settErr) {
          const { error: baseErr } = await upsertRowWithAutoHeal(db, 'site_settings', base);
          if (baseErr) errors.push(`site_settings: ${baseErr.message}`);
        }
      }

      if (errors.length > 0) {
        const joined = errors.join(' | ');
        const rlsBlocked = /row-level security|permission denied|42501/i.test(joined);
        return res.status(rlsBlocked ? 403 : 400).json({
          success: false,
          rlsBlocked,
          error: rlsBlocked
            ? `Supabase RLS blocked write access (${joined}). Ensure SUPABASE_SERVICE_ROLE_KEY is set to your valid service_role secret (currently: ${serviceRoleKeyRole}) OR run the Master Migration SQL in Supabase.`
            : `Some tables failed to sync: ${joined}`,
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
      const { data, error } = await upsertRowWithAutoHeal(db, 'testimonials', clean);
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      const currentList = getTestimonialsFromFile();
      const existingIdx = currentList.findIndex(
        (t) => String(t.id) === String(clean.id) || toUUID(String(t.id)) === String(clean.id)
      );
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
      const { error } = await deleteRowByIdWithFallback(db, 'testimonials', id);
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      const currentList = getTestimonialsFromFile();
      saveTestimonialsToFile(
        currentList.filter((t) => String(t.id) !== String(id) && toUUID(String(t.id)) !== toUUID(String(id)))
      );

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
      const rawPhone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
      const rawSubject = typeof req.body.subject === 'string' ? req.body.subject.trim() : '';
      const rawMessage = typeof req.body.message === 'string' ? req.body.message.trim() : '';
      const rawServices = typeof req.body.services === 'string' ? req.body.services.trim() : '';

      // Input validation
      if (!rawName || rawName.length < 2 || rawName.length > 100) {
        return res.status(400).json({ success: false, error: 'Please provide a valid name (2-100 characters).' });
      }

      if (!rawEmail && !rawPhone) {
        return res.status(400).json({
          success: false,
          error: 'Please provide either an email address or a phone number (or both).',
        });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (rawEmail && (!emailRegex.test(rawEmail) || rawEmail.length > 120)) {
        return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
      }

      if (rawPhone) {
        const digitCount = rawPhone.replace(/\D/g, '').length;
        if (!/^[+\d\s().-]{6,32}$/.test(rawPhone) || digitCount < 6 || digitCount > 20) {
          return res.status(400).json({
            success: false,
            error: 'Please provide a valid phone number (at least 6 digits).',
          });
        }
      }

      if (!rawMessage || rawMessage.length < 5 || rawMessage.length > 4000) {
        return res.status(400).json({ success: false, error: 'Please provide a message between 5 and 4000 characters.' });
      }

      const cleanPhone = rawPhone ? rawPhone.slice(0, 40).replace(/<[^>]*>?/gm, '') : null;
      const clean = {
        id: crypto.randomUUID(),
        name: rawName.replace(/<[^>]*>?/gm, ''),
        email: rawEmail,
        phone: cleanPhone,
        subject: (rawSubject || 'Portfolio Inquiry').slice(0, 150).replace(/<[^>]*>?/gm, ''),
        message: rawMessage.replace(/<[^>]*>?/gm, ''),
        services: rawServices ? rawServices.slice(0, 200).replace(/<[^>]*>?/gm, '') : null,
        status: 'unread',
        created_at: new Date().toISOString(),
      };

      if (supabase) {
        let { error } = await supabase.from('contact_messages').insert(clean);
        if (error) {
          await maybeAutoHealSchemaFromError('contact_messages', error, clean);
          const healedRetry = await supabase.from('contact_messages').insert(clean);
          error = healedRetry.error;
        }
        if (error) {
          // Compatibility fallback for older contact_messages schemas lacking `phone` column or requiring non-empty email
          const legacyPayload = {
            id: clean.id,
            name: clean.name,
            email: clean.email || (cleanPhone ? `phone:${cleanPhone}` : ''),
            subject: clean.subject,
            message: cleanPhone ? `Phone: ${cleanPhone}\n${clean.message}` : clean.message,
            services: clean.services,
            status: clean.status,
            created_at: clean.created_at,
          };
          const fallback = await supabase.from('contact_messages').insert(legacyPayload);
          error = fallback.error;
        }
        if (error) {
          console.warn('[Server] Supabase insert contact notice:', error.message);
          return res.status(500).json({ success: false, error: 'Unable to save inquiry. Please try again or reach out directly.' });
        }
      }

      console.log(
        `[Server] Valid contact message received from ${clean.name} (${clean.email || clean.phone || 'contact'})`
      );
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

  // Dynamic Sitemap endpoint (includes live blog posts, categories, tags, and authors)
  app.get('/sitemap.xml', async (_req: Request, res: Response) => {
    const DOMAIN = 'https://anilshrestha11.com.np';
    let projects: any[] = [];
    let blogPosts: any[] = [];
    let blogCategories: any[] = [];
    let blogTags: any[] = [];
    if (supabase) {
      const [{ data: projData }, blogRes, catRes, tagRes] = await Promise.all([
        supabase.from('projects').select('slug, updated_at').eq('published', true),
        supabase.from('blog_posts').select('*').then((r) => r, () => ({ data: [] })),
        supabase.from('blog_categories').select('slug, updated_at').then((r) => r, () => ({ data: [] })),
        supabase.from('blog_tags').select('slug').then((r) => r, () => ({ data: [] })),
      ]);
      projects = projData || [];
      blogPosts = ((blogRes as any)?.data || []).filter(isBlogPostPubliclyLive);
      blogCategories = (catRes as any)?.data || [];
      blogTags = (tagRes as any)?.data || [];
    }

    const staticRoutes = [
      { url: `${DOMAIN}/`, priority: '1.0', changefreq: 'weekly' },
      { url: `${DOMAIN}/work`, priority: '0.9', changefreq: 'weekly' },
      { url: `${DOMAIN}/blog`, priority: '0.9', changefreq: 'daily' },
      { url: `${DOMAIN}/blog/search`, priority: '0.6', changefreq: 'weekly' },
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

    const defaultArcadeSlugs = [
      'color-palette-studio',
      'reaction-rush',
      'pixel-art-creator',
      'tic-tac-toe',
      'flexbox-challenge',
      'chrome-dino-runner',
      'snake-arcade',
      'nepal-bs-date-converter',
    ];
    let arcadeSlugs: string[] = [...defaultArcadeSlugs];
    try {
      const extArcade = getExtendedSettings()?.arcade_tools;
      if (Array.isArray(extArcade) && extArcade.length > 0) {
        const builtinSlugMap: Record<string, string> = {
          PALETTE: 'color-palette-studio',
          REACTION: 'reaction-rush',
          PIXEL: 'pixel-art-creator',
          TICTACTOE: 'tic-tac-toe',
          FLEXBOX: 'flexbox-challenge',
          DINO: 'chrome-dino-runner',
          SNAKE: 'snake-arcade',
          DATE: 'nepal-bs-date-converter',
        };
        const enabledCustomSlugs = extArcade
          .filter((t: any) => t && t.enabled !== false)
          .map((t: any) =>
            String(
              t.slug ||
                (t.builtinKey ? builtinSlugMap[t.builtinKey] : '') ||
                sanitizeBlogSlug('', t.shortLabel || t.label || t.id)
            ).trim()
          )
          .filter(Boolean);
        if (enabledCustomSlugs.length > 0) {
          arcadeSlugs = Array.from(new Set([...enabledCustomSlugs, ...defaultArcadeSlugs]));
        }
      }
    } catch {}

    const categorySlugs = Array.from(
      new Set<string>([
        ...blogCategories.map((c: any) => String(c.slug || '').trim()).filter(Boolean),
        ...blogPosts.map((b: any) => sanitizeBlogSlug(b.category_slug || '', b.category)).filter(Boolean),
      ])
    );
    const tagSlugs = Array.from(
      new Set<string>([
        ...blogTags.map((t: any) => String(t.slug || '').trim()).filter(Boolean),
        ...blogPosts.flatMap((b: any) => (Array.isArray(b.tags) ? b.tags.map((t: string) => sanitizeBlogSlug(t)) : [])),
      ])
    );
    const authorSlugs = Array.from(
      new Set<string>(blogPosts.map((b: any) => sanitizeBlogSlug(b.author_slug || '', b.author_name)).filter(Boolean))
    );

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
${arcadeSlugs
  .map(
    (slug) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/arcade/${slug}`)}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.65</priority>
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
    <priority>0.85</priority>
  </url>`
  )
  .join('\n')}
${categorySlugs
  .map(
    (slug) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/blog/category/${slug}`)}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`
  )
  .join('\n')}
${tagSlugs
  .map(
    (slug) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/blog/tag/${slug}`)}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`
  )
  .join('\n')}
${authorSlugs
  .map(
    (slug) => `  <url>
    <loc>${escapeXml(`${DOMAIN}/blog/author/${slug}`)}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.header('Content-Type', 'application/xml; charset=utf-8');
    return res.send(xml);
  });

  // Dynamic RSS 2.0 Feed endpoint for Blog Articles
  app.get('/rss.xml', async (_req: Request, res: Response) => {
    const DOMAIN = 'https://anilshrestha11.com.np';
    let blogPosts: any[] = [];
    if (supabase) {
      const blogRes = await supabase
        .from('blog_posts')
        .select('*')
        .order('published_at', { ascending: false })
        .then((r) => r, () => ({ data: [] }));
      blogPosts = ((blogRes as any)?.data || []).filter(isBlogPostPubliclyLive);
    }

    const escapeXml = (str: string) =>
      String(str || '').replace(/[<>&'"]/g, (ch) =>
        ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === "'" ? '&apos;' : '&quot;'
      );

    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Anil Shrestha — Design Journal, News &amp; Creative Tips</title>
    <link>${DOMAIN}/blog</link>
    <description>Design news, brand workflows, typography insights, print pre-press checklists, and creative tutorials by Anil Shrestha.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${DOMAIN}/rss.xml" rel="self" type="application/rss+xml" />
${blogPosts
  .slice(0, 50)
  .map((post) => {
    const postUrl = `${DOMAIN}/blog/${post.slug}`;
    const pubDate = new Date(post.published_at || post.created_at || Date.now()).toUTCString();
    const desc = post.seo_description || post.excerpt || post.subtitle || '';
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(postUrl)}</link>
      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>
      <pubDate>${pubDate}</pubDate>
      <author>${escapeXml(post.author_name || 'Anil Shrestha')}</author>
      <category>${escapeXml(post.category || 'Tips & Tricks')}</category>
      <description>${escapeXml(desc)}</description>
    </item>`;
  })
  .join('\n')}
  </channel>
</rss>`;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.header('Content-Type', 'application/rss+xml; charset=utf-8');
    return res.send(rssXml);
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

// ---------------------------------------------------------------------------
// Secure Arcade Reverse Proxy (/api/arcade/proxy)
// Strips X-Frame-Options / CSP frame-ancestors so external tools embed cleanly,
// with strict SSRF protection and zero credential/cookie leakage.
// ---------------------------------------------------------------------------
function isBlockedProxyIp(rawIp: string): boolean {
  let ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  const v4Match = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4Match) {
    const a = Number(v4Match[1]);
    const b = Number(v4Match[2]);
    const c = Number(v4Match[3]);
    const d = Number(v4Match[4]);
    if ([a, b, c, d].some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // Link-local & cloud metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  // IPv6 checks
  const stripped = ip.replace(/^\[|\]$/g, '');
  if (!stripped || stripped === '::' || stripped === '::1' || stripped === '0:0:0:0:0:0:0:1') {
    return true;
  }
  const firstHextet = stripped.split(':')[0] || '';
  if (firstHextet.startsWith('fc') || firstHextet.startsWith('fd')) return true; // ULA fc00::/7
  if (/^fe[89ab][0-9a-f]?$/i.test(firstHextet)) return true; // Link-local fe80::/10
  if (firstHextet.startsWith('ff')) return true; // Multicast
  return false;
}

async function validatePublicProxyTarget(rawUrl: string): Promise<URL> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new Error('Missing or oversized target URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not permitted.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    throw new Error('Private or internal hostnames cannot be proxied.');
  }
  if (net.isIP(host)) {
    if (isBlockedProxyIp(host)) {
      throw new Error('Private or loopback IP addresses cannot be proxied.');
    }
    return parsed;
  }
  const resolved = await dns.promises.lookup(host, { all: true });
  if (!resolved || resolved.length === 0) {
    throw new Error('Unable to resolve target hostname.');
  }
  for (const entry of resolved) {
    if (isBlockedProxyIp(entry.address)) {
      throw new Error('Target resolves to a restricted private IP address.');
    }
  }
  return parsed;
}

function escapeProxyAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildArcadeProxyBridgeHtml(targetUrl: string, proxyEndpointAbs: string): string {
  const safeBase = escapeProxyAttr(targetUrl);
  const safeTargetJson = JSON.stringify(targetUrl).replace(/<\//g, '<\\/');
  const safeEndpointJson = JSON.stringify(proxyEndpointAbs).replace(/<\//g, '<\\/');

  return `<base href="${safeBase}">
<script data-arcade-proxy-bridge="1">
(function () {
  var TARGET_URL = ${safeTargetJson};
  var PROXY_ENDPOINT = ${safeEndpointJson};

  function makeMemoryStorage() {
    var store = Object.create(null);
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, String(k)) ? store[String(k)] : null; },
      setItem: function (k, v) { store[String(k)] = String(v); },
      removeItem: function (k) { delete store[String(k)]; },
      clear: function () { store = Object.create(null); },
      key: function (i) { var ks = Object.keys(store); return ks[i] || null; },
      get length() { return Object.keys(store).length; }
    };
  }

  try { var _t = window.localStorage.length; } catch (e) {
    try { Object.defineProperty(window, 'localStorage', { configurable: true, value: makeMemoryStorage() }); } catch (_) {}
  }
  try { var _s = window.sessionStorage.length; } catch (e) {
    try { Object.defineProperty(window, 'sessionStorage', { configurable: true, value: makeMemoryStorage() }); } catch (_) {}
  }

  function resolveUrl(input) {
    try {
      return new URL(String(input), TARGET_URL).toString();
    } catch (_) {
      return null;
    }
  }

  function toProxiedUrl(absUrl) {
    return PROXY_ENDPOINT + '?url=' + encodeURIComponent(absUrl);
  }

  // Wrap fetch so API calls inside proxied tools bypass cross-origin blocks seamlessly
  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        var raw = typeof input === 'string' ? input : (input && input.url) || '';
        if (raw && !raw.startsWith('data:') && !raw.startsWith('blob:') && raw.indexOf('/api/arcade/proxy') === -1) {
          var resolved = resolveUrl(raw);
          if (resolved && /^https?:/i.test(resolved)) {
            var proxied = toProxiedUrl(resolved);
            if (typeof input === 'string') {
              return origFetch(proxied, init);
            }
            var cloned = new Request(proxied, input);
            return origFetch(cloned, init);
          }
        }
      } catch (_) {}
      return origFetch(input, init);
    };
  }

  // Wrap XHR so legacy tools also route through proxy seamlessly
  if (window.XMLHttpRequest && window.XMLHttpRequest.prototype) {
    var origOpen = window.XMLHttpRequest.prototype.open;
    window.XMLHttpRequest.prototype.open = function (method, url) {
      var args = Array.prototype.slice.call(arguments);
      try {
        var raw = String(url || '');
        if (raw && !raw.startsWith('data:') && !raw.startsWith('blob:') && raw.indexOf('/api/arcade/proxy') === -1) {
          var resolved = resolveUrl(raw);
          if (resolved && /^https?:/i.test(resolved)) {
            args[1] = toProxiedUrl(resolved);
          }
        }
      } catch (_) {}
      return origOpen.apply(this, args);
    };
  }

  // Intercept history.pushState/replaceState so sandboxed SPA routers never throw SecurityError
  try {
    var origPush = window.history.pushState.bind(window.history);
    var origReplace = window.history.replaceState.bind(window.history);
    window.history.pushState = function (state, title, url) {
      try { return origPush(state, title, url); } catch (_) { return undefined; }
    };
    window.history.replaceState = function (state, title, url) {
      try { return origReplace(state, title, url); } catch (_) { return undefined; }
    };
  } catch (_) {}

  // Keep link clicks & GET forms inside our proxy iframe
  document.addEventListener('click', function (e) {
    var target = e.target;
    while (target && target.tagName !== 'A') target = target.parentElement;
    if (!target) return;
    var href = target.getAttribute('href');
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href) || target.hasAttribute('download')) return;
    if ((target.getAttribute('target') || '').toLowerCase() === '_blank') return;
    var resolved = resolveUrl(href);
    if (resolved && /^https?:/i.test(resolved)) {
      e.preventDefault();
      window.location.href = toProxiedUrl(resolved);
    }
  }, true);

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    var action = form.getAttribute('action') || TARGET_URL;
    var resolved = resolveUrl(action);
    if (!resolved || !/^https?:/i.test(resolved)) return;
    if (method === 'GET') {
      e.preventDefault();
      try {
        var u = new URL(resolved);
        var fd = new FormData(form);
        fd.forEach(function (v, k) {
          if (typeof v === 'string') u.searchParams.set(k, v);
        });
        window.location.href = toProxiedUrl(u.toString());
      } catch (_) {}
    } else {
      form.setAttribute('action', toProxiedUrl(resolved));
    }
  }, true);
})();
</script>`;
}

  app.options('/api/arcade/proxy', (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Range');
    return res.status(204).end();
  });

  app.all('/api/arcade/proxy', async (req: Request, res: Response) => {
    const rawTarget = typeof req.query.url === 'string' ? req.query.url : '';
    const MAX_REDIRECTS = 4;
    const MAX_BYTES = 10 * 1024 * 1024; // 10 MB cap

    try {
      let currentUrl = await validatePublicProxyTarget(rawTarget);
      let method = (req.method || 'GET').toUpperCase();
      if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
      }

      let bodyPayload: BodyInit | undefined = undefined;
      if (!['GET', 'HEAD'].includes(method) && req.body !== undefined) {
        if (Buffer.isBuffer(req.body)) {
          bodyPayload = new Uint8Array(req.body);
        } else if (typeof req.body === 'string') {
          bodyPayload = req.body;
        } else if (typeof req.body === 'object' && Object.keys(req.body).length > 0) {
          bodyPayload = JSON.stringify(req.body);
        }
      }

      let upstreamRes: globalThis.Response | null = null;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const forwardHeaders: Record<string, string> = {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept:
            (typeof req.headers.accept === 'string' && req.headers.accept) ||
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language':
            (typeof req.headers['accept-language'] === 'string' && req.headers['accept-language']) ||
            'en-US,en;q=0.9',
          Referer: `${currentUrl.origin}/`,
        };
        if (typeof req.headers['content-type'] === 'string' && !['GET', 'HEAD'].includes(method)) {
          forwardHeaders['Content-Type'] = req.headers['content-type'];
        }
        if (typeof req.headers.range === 'string') {
          forwardHeaders.Range = req.headers.range;
        }

        const fetched = await fetch(currentUrl.toString(), {
          method,
          headers: forwardHeaders,
          body: bodyPayload,
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
        });

        if ([301, 302, 303, 307, 308].includes(fetched.status)) {
          const location = fetched.headers.get('location');
          if (!location) {
            upstreamRes = fetched;
            break;
          }
          const nextUrlStr = new URL(location, currentUrl).toString();
          currentUrl = await validatePublicProxyTarget(nextUrlStr);
          if (fetched.status === 303 || (fetched.status !== 307 && fetched.status !== 308 && method === 'POST')) {
            method = 'GET';
            bodyPayload = undefined;
          }
          continue;
        }

        upstreamRes = fetched;
        break;
      }

      if (!upstreamRes) {
        return res.status(502).json({ success: false, error: 'Too many redirects from target site.' });
      }

      const contentType = upstreamRes.headers.get('content-type') || 'application/octet-stream';
      const contentLenHeader = Number(upstreamRes.headers.get('content-length') || '0');
      if (Number.isFinite(contentLenHeader) && contentLenHeader > MAX_BYTES) {
        return res.status(413).json({ success: false, error: 'Target response exceeds 10 MB proxy limit.' });
      }

      const rawBuffer = method === 'HEAD' ? Buffer.alloc(0) : Buffer.from(await upstreamRes.arrayBuffer());
      if (rawBuffer.byteLength > MAX_BYTES) {
        return res.status(413).json({ success: false, error: 'Target response exceeds 10 MB proxy limit.' });
      }

      // Copy safe response headers & strip frame-blocking / cookie / CORS-breaking headers
      const blockedResponseHeaders = new Set([
        'x-frame-options',
        'content-security-policy',
        'content-security-policy-report-only',
        'cross-origin-opener-policy',
        'cross-origin-embedder-policy',
        'cross-origin-resource-policy',
        'set-cookie',
        'set-cookie2',
        'content-encoding',
        'content-length',
        'transfer-encoding',
        'strict-transport-security',
        'connection',
        'keep-alive',
      ]);

      upstreamRes.headers.forEach((val, key) => {
        if (!blockedResponseHeaders.has(key.toLowerCase())) {
          try {
            res.setHeader(key, val);
          } catch {
            // ignore invalid header values
          }
        }
      });

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');

      const isHtml = /\btext\/html\b|\bapplication\/xhtml\+xml\b/i.test(contentType);
      const isCss = /\btext\/css\b/i.test(contentType);

      if (method === 'HEAD') {
        return res.status(upstreamRes.status).end();
      }

      if (isHtml) {
        let html = rawBuffer.toString('utf8');

        // Strip meta CSP and X-Frame-Options tags
        html = html
          .replace(/<meta[^>]+http-equiv\s*=\s*["']?\s*(?:content-security-policy|x-frame-options)\s*["']?[^>]*>/gi, '')
          .replace(/<base\b[^>]*>/gi, '')
          .replace(/\btarget\s*=\s*["']?\s*(?:_top|_parent)\s*["']?/gi, 'target="_self"');

        const hostHeader = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
        const protoHeader = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
        const proxyEndpointAbs = `${protoHeader}://${hostHeader}/api/arcade/proxy`;
        const bridge = buildArcadeProxyBridgeHtml(currentUrl.toString(), proxyEndpointAbs);

        if (/<head\b[^>]*>/i.test(html)) {
          html = html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${bridge}`);
        } else if (/<html\b[^>]*>/i.test(html)) {
          html = html.replace(/<html\b[^>]*>/i, (match) => `${match}\n<head>${bridge}</head>`);
        } else {
          html = `${bridge}\n${html}`;
        }

        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(upstreamRes.status).send(html);
      }

      if (isCss) {
        let css = rawBuffer.toString('utf8');
        css = css.replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi, (_m, q, assetRef) => {
          if (!assetRef || /^(data:|blob:|https?:|#)/i.test(assetRef)) {
            return `url(${q}${assetRef}${q})`;
          }
          try {
            const abs = new URL(assetRef, currentUrl).toString();
            return `url(${q}${abs}${q})`;
          } catch {
            return `url(${q}${assetRef}${q})`;
          }
        });
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.setHeader('Content-Type', contentType);
        return res.status(upstreamRes.status).send(css);
      }

      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('Content-Type', contentType);
      return res.status(upstreamRes.status).send(rawBuffer);
    } catch (err: any) {
      const message = err?.message || 'Unable to proxy target URL.';
      const status =
        /private|internal|not permitted|loopback|resolve/i.test(message) ? 403 : /invalid|missing|oversized/i.test(message) ? 400 : 502;
      return res.status(status).json({
        success: false,
        error: message,
      });
    }
  });

  // 404 handler for unmatched API routes (prevents SPA HTML fallback for API endpoints)
  app.all('/api/*', (_req: Request, res: Response) => {
    return res.status(404).json({ success: false, error: 'API endpoint not found' });
  });

  // Structured JSON error handler for API requests (e.g., payload limits, malformed JSON)
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof err?.status === 'number' ? err.status : typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const message =
      status === 413
        ? 'Sync payload exceeds upload size limit. Try uploading large media files individually instead of inline.'
        : err?.message || 'Internal server error';
    console.error(`[Server] API middleware error (${status}):`, message);
    return res.status(status).json({ success: false, error: message });
  });

  return app;
}

let cachedApp: express.Express | null = null;
export function getApiApp(): express.Express {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}
