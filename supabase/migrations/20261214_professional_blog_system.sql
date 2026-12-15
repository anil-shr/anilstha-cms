-- ==============================================================================
-- PROFESSIONAL BLOG SYSTEM MIGRATION (NON-DESTRUCTIVE & IDEMPOTENT)
-- Project: Anil Shrestha Portfolio & CMS (https://anilshrestha11.com.np)
-- Version: 20261214_professional_blog_system
--
-- Preserves all existing tables, records, auth, and RLS policies while adding:
--   - Extended blog_posts columns (status, scheduled_at, content_blocks, SEO, etc.)
--   - blog_categories, blog_tags, blog_post_tags
--   - blog_media (folders, focal point, dimensions, usage tracking)
--   - blog_revisions (admin-only version history)
--   - blog_comments & blog_bookmarks (optional community/reader tables)
--   - Storage bucket MIME updates & Realtime publication membership
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 0. Shared updated_at Trigger Function (safe idempotent create)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ==============================================================================
-- 1. Extend existing blog_posts table non-destructively
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Tips & Tricks',
  tags TEXT[] DEFAULT '{}',
  cover_image_url TEXT,
  alt_text TEXT,
  author_name TEXT NOT NULL DEFAULT 'Anil Shrestha',
  reading_time INT NOT NULL DEFAULT 3,
  featured BOOLEAN NOT NULL DEFAULT false,
  published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  sort_order INT NOT NULL DEFAULT 0,
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS subtitle TEXT DEFAULT '';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS editor_mode TEXT NOT NULL DEFAULT 'visual';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS author_slug TEXT NOT NULL DEFAULT 'anil-shrestha';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS author_bio TEXT DEFAULT '';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS author_avatar_url TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS category_slug TEXT DEFAULT 'tips-tricks';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS cover_image_caption TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS cover_image_credit TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS cover_focal_point TEXT DEFAULT '50% 50%';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS canonical_url TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS social_title TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS social_description TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS comments_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS views_count INT NOT NULL DEFAULT 0;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS word_count INT NOT NULL DEFAULT 0;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS previous_slugs TEXT[] DEFAULT '{}';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS display_options JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Backfill status coherently for any pre-existing rows without overwriting custom statuses
UPDATE public.blog_posts
SET status = CASE WHEN published = true THEN 'published' ELSE 'draft' END
WHERE status IS NULL OR status NOT IN ('draft', 'published', 'scheduled', 'archived');

CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON public.blog_posts(status);
CREATE INDEX IF NOT EXISTS idx_blog_posts_category_slug ON public.blog_posts(category_slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_author_slug ON public.blog_posts(author_slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_scheduled_at ON public.blog_posts(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_blog_posts_deleted_at ON public.blog_posts(deleted_at);
CREATE INDEX IF NOT EXISTS idx_blog_posts_views_count ON public.blog_posts(views_count DESC);

-- ==============================================================================
-- 2. Blog Categories Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_categories (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  color TEXT DEFAULT '#2563eb',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_categories_slug ON public.blog_categories(slug);
CREATE INDEX IF NOT EXISTS idx_blog_categories_sort_order ON public.blog_categories(sort_order);

-- ==============================================================================
-- 3. Blog Tags & Post Tags Junction Tables
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_tags (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_tags_slug ON public.blog_tags(slug);

CREATE TABLE IF NOT EXISTS public.blog_post_tags (
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_blog_post_tags_tag_id ON public.blog_post_tags(tag_id);

-- ==============================================================================
-- 4. Blog Media Table (Folders, Aspect Ratio, Focal Point, Usage Tracking)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_media (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  url TEXT NOT NULL,
  storage_path TEXT,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  width INT,
  height INT,
  aspect_ratio TEXT,
  focal_point TEXT DEFAULT '50% 50%',
  alt_text TEXT DEFAULT '',
  caption TEXT DEFAULT '',
  credit TEXT DEFAULT '',
  folder TEXT NOT NULL DEFAULT 'general',
  used_in_post_ids TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_media_folder ON public.blog_media(folder);
CREATE INDEX IF NOT EXISTS idx_blog_media_created_at ON public.blog_media(created_at DESC);

-- ==============================================================================
-- 5. Blog Revisions Table (Admin-Only Revision History)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_revisions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  excerpt TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft',
  revision_note TEXT DEFAULT '',
  author_name TEXT DEFAULT 'Anil Shrestha',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_revisions_post_id ON public.blog_revisions(post_id, created_at DESC);

-- ==============================================================================
-- 6. Optional Tables: Blog Comments & Blog Bookmarks
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.blog_comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT,
  body TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_comments_post_id ON public.blog_comments(post_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.blog_bookmarks (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  visitor_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, visitor_key)
);

CREATE INDEX IF NOT EXISTS idx_blog_bookmarks_visitor ON public.blog_bookmarks(visitor_key);

-- ==============================================================================
-- 7. Triggers for updated_at
-- ==============================================================================
DROP TRIGGER IF EXISTS trg_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER trg_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_blog_categories_updated_at ON public.blog_categories;
CREATE TRIGGER trg_blog_categories_updated_at
  BEFORE UPDATE ON public.blog_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_blog_media_updated_at ON public.blog_media;
CREATE TRIGGER trg_blog_media_updated_at
  BEFORE UPDATE ON public.blog_media
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 8. Seed Default Blog Categories safely (ON CONFLICT DO NOTHING)
-- ==============================================================================
INSERT INTO public.blog_categories (id, name, slug, description, sort_order) VALUES
  ('cat-tips-tricks', 'Tips & Tricks', 'tips-tricks', 'Practical design shortcuts, software workflows, and studio tips.', 1),
  ('cat-news-updates', 'News & Updates', 'news-updates', 'Announcements, studio releases, and creative industry highlights.', 2),
  ('cat-design-process', 'Design Process', 'design-process', 'Behind-the-scenes breakdowns of research, wireframing, and systems.', 3),
  ('cat-ui-ux', 'UI/UX', 'ui-ux', 'Interface architecture, usability principles, and design systems.', 4),
  ('cat-branding', 'Branding', 'branding', 'Visual identity craft, typography pairing, and brand guidelines.', 5),
  ('cat-print-packaging', 'Print & Packaging', 'print-packaging', 'CMYK pre-press checklists, dielines, and print production guides.', 6),
  ('cat-tutorials', 'Tutorials', 'tutorials', 'Step-by-step walkthroughs for designers and front-end builders.', 7)
ON CONFLICT (slug) DO NOTHING;

-- ==============================================================================
-- 9. Row Level Security (RLS) & Least-Privilege Grants
-- ==============================================================================
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_bookmarks ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.blog_posts, public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_comments TO anon, authenticated;
GRANT INSERT ON public.blog_comments, public.blog_bookmarks TO anon, authenticated;
GRANT SELECT, DELETE ON public.blog_bookmarks TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.blog_posts, public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_revisions, public.blog_comments, public.blog_bookmarks TO authenticated;
GRANT ALL ON public.blog_posts, public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_revisions, public.blog_comments, public.blog_bookmarks TO service_role;

-- Replace blog_posts public read policy to strictly protect drafts, future scheduled, archived, and trashed posts
DROP POLICY IF EXISTS "Public Read Published Blog Posts" ON public.blog_posts;
CREATE POLICY "Public Read Published Blog Posts" ON public.blog_posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND (
      (published = true AND (status IS NULL OR status = 'published'))
      OR (status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW())
    )
  );

DROP POLICY IF EXISTS "Admin Manage Blog Posts" ON public.blog_posts;
CREATE POLICY "Admin Manage Blog Posts" ON public.blog_posts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_categories
DROP POLICY IF EXISTS "Public Read Blog Categories" ON public.blog_categories;
CREATE POLICY "Public Read Blog Categories" ON public.blog_categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin Manage Blog Categories" ON public.blog_categories;
CREATE POLICY "Admin Manage Blog Categories" ON public.blog_categories
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_tags
DROP POLICY IF EXISTS "Public Read Blog Tags" ON public.blog_tags;
CREATE POLICY "Public Read Blog Tags" ON public.blog_tags
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin Manage Blog Tags" ON public.blog_tags;
CREATE POLICY "Admin Manage Blog Tags" ON public.blog_tags
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_post_tags (only visible publicly when linked to a live published post)
DROP POLICY IF EXISTS "Public Read Blog Post Tags" ON public.blog_post_tags;
CREATE POLICY "Public Read Blog Post Tags" ON public.blog_post_tags
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.blog_posts bp
      WHERE bp.id = blog_post_tags.post_id
        AND bp.deleted_at IS NULL
        AND (
          (bp.published = true AND (bp.status IS NULL OR bp.status = 'published'))
          OR (bp.status = 'scheduled' AND bp.scheduled_at IS NOT NULL AND bp.scheduled_at <= NOW())
        )
    )
  );

DROP POLICY IF EXISTS "Admin Manage Blog Post Tags" ON public.blog_post_tags;
CREATE POLICY "Admin Manage Blog Post Tags" ON public.blog_post_tags
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_media
DROP POLICY IF EXISTS "Public Read Blog Media" ON public.blog_media;
CREATE POLICY "Public Read Blog Media" ON public.blog_media
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin Manage Blog Media" ON public.blog_media;
CREATE POLICY "Admin Manage Blog Media" ON public.blog_media
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_revisions (strictly admin-only)
DROP POLICY IF EXISTS "Admin Manage Blog Revisions" ON public.blog_revisions;
CREATE POLICY "Admin Manage Blog Revisions" ON public.blog_revisions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_comments
DROP POLICY IF EXISTS "Public Read Approved Blog Comments" ON public.blog_comments;
CREATE POLICY "Public Read Approved Blog Comments" ON public.blog_comments
  FOR SELECT USING (
    approved = true
    AND EXISTS (
      SELECT 1 FROM public.blog_posts bp
      WHERE bp.id = blog_comments.post_id
        AND bp.deleted_at IS NULL
        AND bp.comments_enabled = true
        AND (
          (bp.published = true AND (bp.status IS NULL OR bp.status = 'published'))
          OR (bp.status = 'scheduled' AND bp.scheduled_at IS NOT NULL AND bp.scheduled_at <= NOW())
        )
    )
  );

DROP POLICY IF EXISTS "Public Submit Blog Comments" ON public.blog_comments;
CREATE POLICY "Public Submit Blog Comments" ON public.blog_comments
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(trim(author_name)) >= 2
    AND length(trim(body)) >= 2
    AND EXISTS (
      SELECT 1 FROM public.blog_posts bp
      WHERE bp.id = blog_comments.post_id
        AND bp.deleted_at IS NULL
        AND bp.comments_enabled = true
        AND (
          (bp.published = true AND (bp.status IS NULL OR bp.status = 'published'))
          OR (bp.status = 'scheduled' AND bp.scheduled_at IS NOT NULL AND bp.scheduled_at <= NOW())
        )
    )
  );

DROP POLICY IF EXISTS "Admin Manage Blog Comments" ON public.blog_comments;
CREATE POLICY "Admin Manage Blog Comments" ON public.blog_comments
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- blog_bookmarks (scoped by anonymous visitor UUID header; admins manage all)
DROP POLICY IF EXISTS "Public Manage Own Bookmarks" ON public.blog_bookmarks;
DROP POLICY IF EXISTS "Public Read Bookmarks" ON public.blog_bookmarks;
DROP POLICY IF EXISTS "Public Insert Bookmarks" ON public.blog_bookmarks;
DROP POLICY IF EXISTS "Public Delete Own Bookmarks" ON public.blog_bookmarks;
DROP POLICY IF EXISTS "Admin Manage Bookmarks" ON public.blog_bookmarks;

CREATE POLICY "Public Read Bookmarks" ON public.blog_bookmarks
  FOR SELECT USING (
    public.is_admin() OR
    visitor_key = COALESCE(current_setting('request.headers', true)::json ->> 'x-visitor-key', '')
  );

CREATE POLICY "Public Insert Bookmarks" ON public.blog_bookmarks
  FOR INSERT TO anon, authenticated
  WITH CHECK (length(trim(visitor_key)) >= 8);

CREATE POLICY "Public Delete Own Bookmarks" ON public.blog_bookmarks
  FOR DELETE TO anon, authenticated
  USING (
    public.is_admin() OR
    visitor_key = COALESCE(current_setting('request.headers', true)::json ->> 'x-visitor-key', '')
  );

CREATE POLICY "Admin Manage Bookmarks" ON public.blog_bookmarks
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Safe view counter RPC callable publicly only for published posts
CREATE OR REPLACE FUNCTION public.increment_blog_view(target_post_id TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.blog_posts
  SET views_count = COALESCE(views_count, 0) + 1
  WHERE id = target_post_id
    AND deleted_at IS NULL
    AND (
      (published = true AND (status IS NULL OR status = 'published'))
      OR (status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW())
    );
$$;

REVOKE ALL ON FUNCTION public.increment_blog_view(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_blog_view(TEXT) TO anon, authenticated, service_role;

-- ==============================================================================
-- 10. Storage Bucket MIME Alignment (allow AVIF alongside JPG/PNG/WebP/GIF/SVG/PDF)
-- ==============================================================================
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
  'application/pdf'
]
WHERE id = 'portfolio-media';

-- ==============================================================================
-- 11. Realtime Publication Membership
-- ==============================================================================
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_posts; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_categories; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_tags; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_post_tags; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_media; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_comments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';
