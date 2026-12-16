// Secure, Idempotent Database Migration & Verification SQL for Supabase SQL Editor
// Project: Anil Shrestha Portfolio & CMS (https://anilshrestha11.com.np)
// Version: 20261213_complete_cms_repair

export const MASTER_MIGRATION_SQL = `-- ==============================================================================
-- MASTER SUPABASE DATABASE SCHEMA, BACKEND LINK & RLS SECURITY MIGRATION
-- Project: Anil Shrestha Portfolio & CMS (https://anilshrestha11.com.np)
-- Version: 20261213_complete_cms_repair
-- 100% IDEMPOTENT & NON-DESTRUCTIVE: Safe to run on existing database
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 0. Shared updated_at Trigger Function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id UUID,
  name TEXT NOT NULL DEFAULT 'Anil Shrestha',
  profession TEXT NOT NULL DEFAULT 'Graphic Designer & UI/UX Specialist',
  headline TEXT NOT NULL DEFAULT 'Creative designer turning ideas into visual experiences.',
  short_bio TEXT DEFAULT 'Crafting meaningful visual identities, intuitive web & mobile interfaces, marketing collateral, and precision print solutions.',
  long_bio TEXT DEFAULT 'Creative designer with specialized experience in visual communication, branding systems, and intuitive UI/UX design. Based in Pokhara, Nepal.',
  location TEXT DEFAULT 'Pokhara, Nepal',
  email TEXT DEFAULT 'inquiry@anilshrestha11.com.np',
  availability TEXT DEFAULT 'Available for Hire & Projects',
  profile_image_url TEXT,
  hero_heading TEXT DEFAULT 'Creative designer turning ideas into visual experiences.',
  hero_description TEXT DEFAULT 'Crafting meaningful visual identities, intuitive web & mobile interfaces, marketing collateral, and precision print solutions.',
  primary_cta_label TEXT DEFAULT 'Explore My Work',
  primary_cta_url TEXT DEFAULT '/work',
  secondary_cta_label TEXT DEFAULT 'View Services',
  secondary_cta_url TEXT DEFAULT '/services',
  resume_url TEXT DEFAULT '/resume',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT 'Anil Shrestha';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profession TEXT NOT NULL DEFAULT 'Graphic Designer & UI/UX Specialist';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS headline TEXT NOT NULL DEFAULT 'Creative designer turning ideas into visual experiences.';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS short_bio TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS long_bio TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS location TEXT DEFAULT 'Pokhara, Nepal';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT DEFAULT 'inquiry@anilshrestha11.com.np';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT 'Available for Hire & Projects';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_image_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS hero_heading TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS hero_description TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS primary_cta_label TEXT DEFAULT 'Explore My Work';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS primary_cta_url TEXT DEFAULT '/work';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS secondary_cta_label TEXT DEFAULT 'View Services';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS secondary_cta_url TEXT DEFAULT '/services';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS resume_url TEXT DEFAULT '/resume';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 2. Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'Brand Identity',
  subcategory TEXT,
  tags TEXT[] DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  short_description TEXT,
  full_description TEXT,
  year TEXT NOT NULL DEFAULT '2026',
  client TEXT,
  role TEXT DEFAULT 'Lead Graphic Designer',
  services TEXT[] DEFAULT '{}',
  tools TEXT[] DEFAULT '{}',
  challenge TEXT,
  solution TEXT,
  result TEXT,
  approach TEXT,
  cover_image_url TEXT,
  gallery_urls TEXT[] DEFAULT '{}',
  project_url TEXT,
  featured BOOLEAN NOT NULL DEFAULT false,
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  alt_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS subcategory TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS short_description TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS full_description TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS year TEXT DEFAULT '2026';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS client TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'Lead Graphic Designer';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS services TEXT[] DEFAULT '{}';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS tools TEXT[] DEFAULT '{}';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS challenge TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS solution TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS result TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS approach TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] DEFAULT '{}';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS project_url TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS seo_title TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS seo_description TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS og_image_url TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS alt_text TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_projects_slug ON public.projects(slug);
CREATE INDEX IF NOT EXISTS idx_projects_published ON public.projects(published);
CREATE INDEX IF NOT EXISTS idx_projects_featured ON public.projects(featured);
CREATE INDEX IF NOT EXISTS idx_projects_sort_order ON public.projects(sort_order);

-- 3. Services Table
CREATE TABLE IF NOT EXISTS public.services (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT DEFAULT 'layout',
  custom_icon_url TEXT,
  deliverables TEXT[] DEFAULT '{}',
  featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT 'layout';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS custom_icon_url TEXT;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS deliverables TEXT[] DEFAULT '{}';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_services_sort_order ON public.services(sort_order);

-- 4. Skills Table
CREATE TABLE IF NOT EXISTS public.skills (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Graphic Design',
  proficiency INT DEFAULT 90,
  icon TEXT,
  custom_icon_url TEXT,
  featured BOOLEAN DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS proficiency INT DEFAULT 90;
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS custom_icon_url TEXT;
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT true;
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_skills_sort_order ON public.skills(sort_order);

-- 5. Experience Table
CREATE TABLE IF NOT EXISTS public.experience (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  company TEXT NOT NULL,
  position TEXT NOT NULL,
  role TEXT,
  company_url TEXT,
  period TEXT,
  description TEXT,
  start_date TEXT NOT NULL DEFAULT '2024',
  end_date TEXT,
  current BOOLEAN NOT NULL DEFAULT false,
  location TEXT DEFAULT 'Nepal',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS role TEXT;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS company_url TEXT;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS period TEXT;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS end_date TEXT;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS current BOOLEAN DEFAULT false;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS location TEXT DEFAULT 'Nepal';
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.experience ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_experience_sort_order ON public.experience(sort_order);

-- 6. Social Links Table
CREATE TABLE IF NOT EXISTS public.social_links (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  platform TEXT NOT NULL,
  url TEXT NOT NULL,
  custom_icon_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.social_links ADD COLUMN IF NOT EXISTS custom_icon_url TEXT;
ALTER TABLE public.social_links ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.social_links ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;
ALTER TABLE public.social_links ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_social_links_sort_order ON public.social_links(sort_order);

-- 7. Media Library Table
CREATE TABLE IF NOT EXISTS public.media (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  url TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  dimensions TEXT DEFAULT 'Standard',
  alt_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.media ADD COLUMN IF NOT EXISTS dimensions TEXT DEFAULT 'Standard';
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS alt_text TEXT;
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 8. Site Settings, Dynamic Branding, Navigation Order, Section Order & Site Copy Table
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'settings-1',
  site_name TEXT NOT NULL DEFAULT 'Anil Shrestha Portfolio & CMS',
  ga_id TEXT,
  google_site_verification TEXT,
  contact_email TEXT DEFAULT 'inquiry@anilshrestha11.com.np',
  allow_indexing BOOLEAN NOT NULL DEFAULT true,
  maintenance_mode BOOLEAN NOT NULL DEFAULT false,
  logo_url TEXT,
  logo_text TEXT DEFAULT 'AS',
  fav_icon_url TEXT,
  fav_name TEXT DEFAULT 'Anil Shrestha Portfolio & CMS',
  theme_color TEXT DEFAULT '#3b82f6',
  meta_title TEXT,
  meta_description TEXT,
  footer_text TEXT,
  enable_gmail_inquiry BOOLEAN DEFAULT true,
  gmail_inquiry_email TEXT DEFAULT 'inquiry@anilshrestha11.com.np',
  enable_whatsapp_inquiry BOOLEAN NOT NULL DEFAULT true,
  whatsapp_number TEXT DEFAULT 'https://wa.me/anilstha.pkr',
  whatsapp_target TEXT DEFAULT 'https://wa.me/anilstha.pkr',
  page_meta JSONB DEFAULT '{}'::jsonb,
  extended_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS logo_text TEXT DEFAULT 'AS';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS fav_icon_url TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS fav_name TEXT DEFAULT 'Anil Shrestha Portfolio & CMS';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS theme_color TEXT DEFAULT '#3b82f6';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS meta_title TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS meta_description TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS footer_text TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS enable_gmail_inquiry BOOLEAN DEFAULT true;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS gmail_inquiry_email TEXT DEFAULT 'inquiry@anilshrestha11.com.np';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS enable_whatsapp_inquiry BOOLEAN DEFAULT true;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS whatsapp_number TEXT DEFAULT 'https://wa.me/anilstha.pkr';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS whatsapp_target TEXT DEFAULT 'https://wa.me/anilstha.pkr';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS contact_email TEXT DEFAULT 'inquiry@anilshrestha11.com.np';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS page_meta JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS extended_settings JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 9. Contact Messages Table (Protected Inquiries)
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  services TEXT,
  status TEXT NOT NULL DEFAULT 'unread',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS services TEXT;
ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'unread';
ALTER TABLE public.contact_messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 10. Testimonials Table
CREATE TABLE IF NOT EXISTS public.testimonials (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  client_name TEXT NOT NULL,
  client_role TEXT NOT NULL DEFAULT 'Client',
  company TEXT NOT NULL DEFAULT 'Company',
  quote TEXT NOT NULL,
  avatar_url TEXT,
  rating INT NOT NULL DEFAULT 5,
  project_title TEXT,
  project_url TEXT,
  featured BOOLEAN NOT NULL DEFAULT true,
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS rating INT DEFAULT 5;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS project_title TEXT;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS project_url TEXT;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT true;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_testimonials_sort_order ON public.testimonials(sort_order);

-- 11. Blog Posts Table (News, Tips & Tricks)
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

ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS excerpt TEXT NOT NULL DEFAULT '';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT '';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Tips & Tricks';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS alt_text TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS author_name TEXT NOT NULL DEFAULT 'Anil Shrestha';
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS reading_time INT NOT NULL DEFAULT 3;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS published BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS seo_title TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS seo_description TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS og_image_url TEXT;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON public.blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON public.blog_posts(published);
CREATE INDEX IF NOT EXISTS idx_blog_posts_featured ON public.blog_posts(featured);
CREATE INDEX IF NOT EXISTS idx_blog_posts_sort_order ON public.blog_posts(sort_order);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_at ON public.blog_posts(published_at DESC);

-- 12. Automatic updated_at Triggers
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_experience_updated_at ON public.experience;
CREATE TRIGGER trg_experience_updated_at BEFORE UPDATE ON public.experience FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_testimonials_updated_at ON public.testimonials;
CREATE TRIGGER trg_testimonials_updated_at BEFORE UPDATE ON public.testimonials FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER trg_blog_posts_updated_at BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. ROW LEVEL SECURITY (RLS) HARDENING
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

-- Clean drop ALL previous policies across the 11 CMS tables (prevents stale/restrictive policies from blocking writes)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'profiles', 'projects', 'services', 'skills', 'experience',
        'social_links', 'media', 'site_settings', 'contact_messages', 'testimonials', 'blog_posts'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- Ensure baseline table privileges exist alongside RLS policies
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.profiles, public.projects, public.services, public.skills, public.experience, public.social_links, public.media, public.site_settings, public.testimonials, public.blog_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.profiles, public.projects, public.services, public.skills, public.experience, public.social_links, public.media, public.site_settings, public.testimonials, public.blog_posts TO authenticated;
GRANT INSERT ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_messages TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

CREATE POLICY "Public Read Profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Public Read Published Projects" ON public.projects FOR SELECT USING (published = true);
CREATE POLICY "Public Read Active Services" ON public.services FOR SELECT USING (active = true);
CREATE POLICY "Public Read Skills" ON public.skills FOR SELECT USING (true);
CREATE POLICY "Public Read Experience" ON public.experience FOR SELECT USING (true);
CREATE POLICY "Public Read Active Social" ON public.social_links FOR SELECT USING (active = true);
CREATE POLICY "Public Read Media" ON public.media FOR SELECT USING (true);
CREATE POLICY "Public Read Settings" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Public Read Published Testimonials" ON public.testimonials FOR SELECT USING (published = true);
CREATE POLICY "Public Read Published Blog Posts" ON public.blog_posts FOR SELECT USING (published = true);

CREATE POLICY "Public Submit Contact Inquiries" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(trim(name)) >= 2 AND
    (length(trim(COALESCE(email, ''))) >= 5 OR length(trim(COALESCE(phone, ''))) >= 6) AND
    length(trim(message)) >= 5
  );

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT (
    auth.role() = 'service_role' OR
    (
      auth.role() = 'authenticated' AND (
        lower(COALESCE(auth.jwt() ->> 'email', '')) IN (
          'anya.24x7@gmail.com',
          'anya24x77@gmail.com',
          'anilshr76@gmail.com',
          'inquiry@anilshrestha11.com.np'
        ) OR
        lower(COALESCE(auth.jwt() ->> 'email', '')) IN (
          SELECT lower(trim(p.email)) FROM public.profiles p WHERE p.email IS NOT NULL AND trim(p.email) <> ''
        ) OR
        auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
      )
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon, service_role;

CREATE POLICY "Admin Manage Profiles" ON public.profiles FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Projects" ON public.projects FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Services" ON public.services FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Skills" ON public.skills FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Experience" ON public.experience FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Social" ON public.social_links FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Media" ON public.media FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Settings" ON public.site_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Inquiries" ON public.contact_messages FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Testimonials" ON public.testimonials FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin Manage Blog Posts" ON public.blog_posts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 14. Storage Bucket & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-media',
  'portfolio-media',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml', 'application/pdf'];

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (
        COALESCE(qual, '') ILIKE '%portfolio-media%' OR
        COALESCE(with_check, '') ILIKE '%portfolio-media%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Public Read Media Storage" ON storage.objects FOR SELECT USING (bucket_id = 'portfolio-media');
CREATE POLICY "Admin Upload Media Storage" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'portfolio-media' AND public.is_admin());
CREATE POLICY "Admin Update Media Storage" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'portfolio-media' AND public.is_admin()) WITH CHECK (bucket_id = 'portfolio-media' AND public.is_admin());
CREATE POLICY "Admin Delete Media Storage" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'portfolio-media' AND public.is_admin());

-- 15. Realtime Publication
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.projects; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.services; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.skills; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.experience; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.social_links; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.media; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.site_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.testimonials; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_posts; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 16. Extended Professional Blog System Schema (Idempotent)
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

UPDATE public.blog_posts
SET status = CASE WHEN published = true THEN 'published' ELSE 'draft' END
WHERE status IS NULL OR status NOT IN ('draft', 'published', 'scheduled', 'archived');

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

CREATE TABLE IF NOT EXISTS public.blog_tags (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blog_post_tags (
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, tag_id)
);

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

CREATE TABLE IF NOT EXISTS public.blog_comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT,
  body TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blog_bookmarks (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  post_id TEXT NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  visitor_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, visitor_key)
);

INSERT INTO public.blog_categories (id, name, slug, description, sort_order) VALUES
  ('cat-tips-tricks', 'Tips & Tricks', 'tips-tricks', 'Practical design shortcuts, software workflows, and studio tips.', 1),
  ('cat-news-updates', 'News & Updates', 'news-updates', 'Announcements, studio releases, and creative industry highlights.', 2),
  ('cat-design-process', 'Design Process', 'design-process', 'Behind-the-scenes breakdowns of research, wireframing, and systems.', 3),
  ('cat-ui-ux', 'UI/UX', 'ui-ux', 'Interface architecture, usability principles, and design systems.', 4),
  ('cat-branding', 'Branding', 'branding', 'Visual identity craft, typography pairing, and brand guidelines.', 5),
  ('cat-print-packaging', 'Print & Packaging', 'print-packaging', 'CMYK pre-press checklists, dielines, and print production guides.', 6),
  ('cat-tutorials', 'Tutorials', 'tutorials', 'Step-by-step walkthroughs for designers and front-end builders.', 7)
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_bookmarks ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_comments TO anon, authenticated;
GRANT INSERT ON public.blog_comments, public.blog_bookmarks TO anon, authenticated;
GRANT SELECT, DELETE ON public.blog_bookmarks TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_revisions, public.blog_comments, public.blog_bookmarks TO authenticated;
GRANT ALL ON public.blog_categories, public.blog_tags, public.blog_post_tags, public.blog_media, public.blog_revisions, public.blog_comments, public.blog_bookmarks TO service_role;

DROP POLICY IF EXISTS "Public Read Published Blog Posts" ON public.blog_posts;
CREATE POLICY "Public Read Published Blog Posts" ON public.blog_posts FOR SELECT USING (
  deleted_at IS NULL AND ((published = true AND (status IS NULL OR status = 'published')) OR (status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW()))
);

DROP POLICY IF EXISTS "Public Read Blog Categories" ON public.blog_categories;
CREATE POLICY "Public Read Blog Categories" ON public.blog_categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin Manage Blog Categories" ON public.blog_categories;
CREATE POLICY "Admin Manage Blog Categories" ON public.blog_categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public Read Blog Tags" ON public.blog_tags;
CREATE POLICY "Public Read Blog Tags" ON public.blog_tags FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin Manage Blog Tags" ON public.blog_tags;
CREATE POLICY "Admin Manage Blog Tags" ON public.blog_tags FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public Read Blog Post Tags" ON public.blog_post_tags;
CREATE POLICY "Public Read Blog Post Tags" ON public.blog_post_tags FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.blog_posts bp WHERE bp.id = blog_post_tags.post_id AND bp.deleted_at IS NULL AND ((bp.published = true AND (bp.status IS NULL OR bp.status = 'published')) OR (bp.status = 'scheduled' AND bp.scheduled_at IS NOT NULL AND bp.scheduled_at <= NOW())))
);
DROP POLICY IF EXISTS "Admin Manage Blog Post Tags" ON public.blog_post_tags;
CREATE POLICY "Admin Manage Blog Post Tags" ON public.blog_post_tags FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public Read Blog Media" ON public.blog_media;
CREATE POLICY "Public Read Blog Media" ON public.blog_media FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin Manage Blog Media" ON public.blog_media;
CREATE POLICY "Admin Manage Blog Media" ON public.blog_media FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin Manage Blog Revisions" ON public.blog_revisions;
CREATE POLICY "Admin Manage Blog Revisions" ON public.blog_revisions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public Read Approved Blog Comments" ON public.blog_comments;
CREATE POLICY "Public Read Approved Blog Comments" ON public.blog_comments FOR SELECT USING (approved = true);
DROP POLICY IF EXISTS "Public Submit Blog Comments" ON public.blog_comments;
CREATE POLICY "Public Submit Blog Comments" ON public.blog_comments FOR INSERT TO anon, authenticated WITH CHECK (length(trim(author_name)) >= 2 AND length(trim(body)) >= 2);
DROP POLICY IF EXISTS "Admin Manage Blog Comments" ON public.blog_comments;
CREATE POLICY "Admin Manage Blog Comments" ON public.blog_comments FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public Read Bookmarks" ON public.blog_bookmarks;
CREATE POLICY "Public Read Bookmarks" ON public.blog_bookmarks FOR SELECT USING (public.is_admin() OR visitor_key = COALESCE(current_setting('request.headers', true)::json ->> 'x-visitor-key', ''));
DROP POLICY IF EXISTS "Public Insert Bookmarks" ON public.blog_bookmarks;
CREATE POLICY "Public Insert Bookmarks" ON public.blog_bookmarks FOR INSERT TO anon, authenticated WITH CHECK (length(trim(visitor_key)) >= 8);
DROP POLICY IF EXISTS "Public Delete Own Bookmarks" ON public.blog_bookmarks;
CREATE POLICY "Public Delete Own Bookmarks" ON public.blog_bookmarks FOR DELETE TO anon, authenticated USING (public.is_admin() OR visitor_key = COALESCE(current_setting('request.headers', true)::json ->> 'x-visitor-key', ''));
DROP POLICY IF EXISTS "Admin Manage Bookmarks" ON public.blog_bookmarks;
CREATE POLICY "Admin Manage Bookmarks" ON public.blog_bookmarks FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.increment_blog_view(target_post_id TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.blog_posts SET views_count = COALESCE(views_count, 0) + 1
  WHERE id = target_post_id AND deleted_at IS NULL AND ((published = true AND (status IS NULL OR status = 'published')) OR (status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW()));
$$;
REVOKE ALL ON FUNCTION public.increment_blog_view(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_blog_view(TEXT) TO anon, authenticated, service_role;

UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml', 'application/pdf']
WHERE id = 'portfolio-media';

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_categories; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_tags; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_post_tags; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_media; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.blog_comments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 17. Reload PostgREST Schema Cache immediately
NOTIFY pgrst, 'reload schema';
`;

export const VERIFICATION_SQL = `-- READ-ONLY SCHEMA, COLUMNS, RLS & REALTIME AUDIT SCRIPT

-- 1. Check all CMS & Blog tables & RLS status
SELECT
  schemaname,
  tablename,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles', 'projects', 'services', 'skills', 'experience',
    'social_links', 'media', 'site_settings', 'contact_messages', 'testimonials',
    'blog_posts', 'blog_categories', 'blog_tags', 'blog_post_tags',
    'blog_media', 'blog_revisions', 'blog_comments', 'blog_bookmarks'
  )
ORDER BY tablename;

-- 2. Verify JSONB columns on site_settings for editable site copy, nav order & section order
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'site_settings'
  AND column_name IN ('extended_settings', 'page_meta', 'logo_url', 'fav_icon_url', 'fav_name');

-- 3. Verify least-privilege RLS policies
SELECT
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 4. Verify portfolio-media storage bucket
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'portfolio-media';

-- 5. Verify Realtime publication membership
SELECT tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND schemaname = 'public'
ORDER BY tablename;
`;
