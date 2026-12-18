export interface Profile {
  id: string;
  user_id?: string;
  name: string;
  profession: string;
  headline: string;
  short_bio: string;
  long_bio: string;
  location: string;
  email: string;
  availability: string;
  profile_image_url: string;
  hero_heading: string;
  hero_description: string;
  primary_cta_label: string;
  primary_cta_url: string;
  secondary_cta_label: string;
  secondary_cta_url: string;
  resume_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProcessStep {
  title: string;
  description: string;
  image?: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  category: string;
  subcategory?: string;
  tags?: string[];
  description: string;
  shortDescription?: string;
  fullDescription?: string;
  year: string;
  client?: string;
  role?: string;
  services: string[];
  tools: string[];
  challenge?: string;
  solution?: string;
  approach?: string;
  result?: string;
  quote?: string;
  processSteps?: ProcessStep[];
  cover_image_url: string;
  gallery_urls: string[];
  project_url?: string;
  featured: boolean;
  published: boolean;
  sort_order: number;
  seo_title?: string;
  seo_description?: string;
  og_image_url?: string;
  alt_text?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Service {
  id: string;
  title: string;
  description: string;
  icon?: string;
  custom_icon_url?: string;
  deliverables?: string[];
  featured: boolean;
  sort_order: number;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  sort_order: number;
  custom_icon_url?: string;
  created_at?: string;
}

export interface Experience {
  id: string;
  company: string;
  position: string;
  description?: string;
  start_date: string;
  end_date?: string;
  current: boolean;
  location?: string;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface SocialLink {
  id: string;
  platform: 'Instagram' | 'Facebook' | 'LinkedIn' | 'Behance' | 'Dribbble' | 'GitHub' | 'TikTok' | 'X' | 'YouTube' | string;
  url: string;
  sort_order: number;
  active: boolean;
  custom_icon_url?: string;
  created_at?: string;
}

export interface MediaItem {
  id: string;
  filename: string;
  original_name: string;
  url: string;
  file_size: number;
  mime_type: string;
  dimensions?: string;
  alt_text?: string;
  created_at: string;
}

export interface PageMetaItem {
  title?: string;
  description?: string;
  og_image?: string;
}

export type HomeSectionId =
  | 'hero'
  | 'marquee'
  | 'socials'
  | 'projects'
  | 'blog'
  | 'testimonials'
  | 'resume';

export type SiteAnimationStyle = 'editorial' | 'crisp' | 'bouncy' | 'minimal' | 'none';

export type ThemeToggleAnimationStyle =
  | 'circle-reveal'
  | 'crossfade'
  | 'vertical-curtain'
  | 'diagonal-sweep'
  | 'diamond'
  | 'instant';

export type ThemeToggleButtonStyle = 'icon' | 'label' | 'segmented';

export type BuiltinArcadeKey =
  | 'PALETTE'
  | 'REACTION'
  | 'PIXEL'
  | 'TICTACTOE'
  | 'FLEXBOX'
  | 'DINO'
  | 'SNAKE'
  | 'DATE';

export interface ArcadeToolItem {
  id: string;
  slug?: string;
  kind: 'builtin' | 'link' | 'embed';
  builtinKey?: BuiltinArcadeKey;
  label: string;
  shortLabel?: string;
  subtitle?: string;
  description?: string;
  icon?: string;
  customIconUrl?: string;
  url?: string;
  embedMode?: 'proxy' | 'direct';
  category?: 'Tool' | 'Game';
  badgeText?: string;
  enabled: boolean;
  sort_order: number;
}

export type BlogPostStatus = 'draft' | 'published' | 'scheduled' | 'archived';

export type BlogCalloutVariant = 'tip' | 'note' | 'warning' | 'info' | 'important';

export type BlogBlockType =
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'blockquote'
  | 'callout'
  | 'code'
  | 'table'
  | 'divider'
  | 'image'
  | 'gallery'
  | 'video'
  | 'comparison'
  | 'cta'
  | 'accordion'
  | 'tabs'
  | 'file_download'
  | 'footnote';

export interface BlogGalleryImage {
  url: string;
  alt?: string;
  caption?: string;
  credit?: string;
  focalPoint?: string;
}

export interface BlogBlock {
  id: string;
  type: BlogBlockType;
  align?: 'left' | 'center' | 'right' | 'justify';
  // Heading / Paragraph / Quote / Callout
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  text?: string;
  citation?: string;
  variant?: BlogCalloutVariant;
  title?: string;
  // List
  listStyle?: 'unordered' | 'ordered' | 'checklist';
  items?: string[];
  // Code
  language?: string;
  filename?: string;
  code?: string;
  // Table
  headers?: string[];
  rows?: string[][];
  // Image
  url?: string;
  alt?: string;
  caption?: string;
  credit?: string;
  width?: 'standard' | 'wide' | 'full';
  aspectRatio?: 'auto' | '16/9' | '4/3' | '1/1' | '3/2';
  focalPoint?: string;
  // Gallery
  galleryLayout?: 'grid' | 'masonry';
  columns?: 2 | 3;
  images?: BlogGalleryImage[];
  // Video
  videoUrl?: string;
  // Before/After Comparison
  beforeUrl?: string;
  afterUrl?: string;
  beforeLabel?: string;
  afterLabel?: string;
  // CTA
  buttonLabel?: string;
  buttonUrl?: string;
  ctaStyle?: 'primary' | 'outline';
  // Accordion / Tabs
  sections?: { title: string; body: string }[];
  // File download
  fileSize?: string;
  fileDescription?: string;
  // Footnote
  footnoteId?: string;
}

export interface BlogDisplayOptions {
  show_read_time?: boolean;
  show_published_date?: boolean;
  show_publish_time?: boolean;
  show_updated_date?: boolean;
  show_author?: boolean;
  show_author_bio?: boolean;
  show_views?: boolean;
  show_toc?: boolean;
  show_tags?: boolean;
  show_share?: boolean;
  show_bookmark?: boolean;
  show_excerpt?: boolean;
  show_cover_image?: boolean;
  show_related?: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  content: string;
  content_blocks?: BlogBlock[];
  editor_mode?: 'visual' | 'markdown';
  category: string;
  category_slug?: string;
  tags: string[];
  cover_image_url?: string;
  cover_image_caption?: string;
  cover_image_credit?: string;
  cover_focal_point?: string;
  alt_text?: string;
  author_name: string;
  author_slug?: string;
  author_bio?: string;
  author_avatar_url?: string;
  reading_time: number;
  word_count?: number;
  featured: boolean;
  published: boolean;
  status?: BlogPostStatus;
  published_at?: string;
  scheduled_at?: string;
  archived_at?: string;
  deleted_at?: string | null;
  sort_order: number;
  seo_title?: string;
  seo_description?: string;
  canonical_url?: string;
  og_image_url?: string;
  social_title?: string;
  social_description?: string;
  comments_enabled?: boolean;
  views_count?: number;
  previous_slugs?: string[];
  display_options?: BlogDisplayOptions;
  created_at?: string;
  updated_at?: string;
}

export interface BlogCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color?: string;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface BlogTag {
  id: string;
  name: string;
  slug: string;
  description?: string;
  created_at?: string;
}

export interface BlogPostTag {
  post_id: string;
  tag_id: string;
  created_at?: string;
}

export interface BlogMediaItem {
  id: string;
  filename: string;
  original_name: string;
  url: string;
  storage_path?: string;
  file_size: number;
  mime_type: string;
  width?: number;
  height?: number;
  aspect_ratio?: string;
  focal_point?: string;
  alt_text?: string;
  caption?: string;
  credit?: string;
  folder: string;
  used_in_post_ids?: string[];
  created_at: string;
  updated_at?: string;
}

export interface BlogRevision {
  id: string;
  post_id: string;
  title: string;
  subtitle?: string;
  excerpt?: string;
  content: string;
  content_blocks?: BlogBlock[];
  status: BlogPostStatus;
  revision_note?: string;
  author_name?: string;
  created_at: string;
}

export interface BlogComment {
  id: string;
  post_id: string;
  author_name: string;
  author_email?: string;
  body: string;
  approved: boolean;
  created_at: string;
}

export interface BlogBookmark {
  id: string;
  post_id: string;
  visitor_key: string;
  created_at: string;
}

export interface NavItemConfig {
  id: string;
  label: string;
  to: string;
  icon?: string;
  visible: boolean;
  sort_order: number;
}

export interface HomeSectionConfig {
  id: HomeSectionId;
  label: string;
  visible: boolean;
  sort_order: number;
}

export interface HeroToolBadge {
  id: string;
  label: string;
  fullName: string;
  linkTo: string;
  visible: boolean;
  sort_order: number;
}

export interface SiteCopyConfig {
  // Hero & Marquee
  hero_highlight_word: string;
  hero_card_subtitle: string;
  hero_stats_projects_label: string;
  hero_stats_services_label: string;
  hero_stats_skills_label: string;
  show_hero_stats: boolean;
  show_hero_scroll_cue: boolean;
  marquee_items: string[];
  // Home Section Headers & CTAs
  socials_eyebrow: string;
  socials_heading: string;
  socials_subtitle: string;
  socials_visit_label: string;
  projects_eyebrow: string;
  projects_heading: string;
  projects_subtitle: string;
  projects_view_all_label: string;
  projects_preview_label: string;
  projects_case_study_label: string;
  testimonials_eyebrow: string;
  testimonials_heading: string;
  testimonials_subtitle: string;
  resume_cta_eyebrow: string;
  resume_cta_heading: string;
  resume_cta_subtitle: string;
  resume_cta_primary_label: string;
  resume_cta_secondary_label: string;
  // Navigation & Footer
  nav_cta_label: string;
  nav_cta_url: string;
  mobile_drawer_cta_label: string;
  footer_nav_heading: string;
  footer_connect_heading: string;
  footer_copyright: string;
  // Work Page
  work_eyebrow: string;
  work_heading: string;
  work_subtitle: string;
  // Services Page
  services_eyebrow: string;
  services_heading: string;
  services_subtitle: string;
  services_card_footer_label: string;
  services_card_cta_label: string;
  // Skills Page
  skills_eyebrow: string;
  skills_heading: string;
  skills_subtitle: string;
  skills_card_badge_label: string;
  // About Page
  about_eyebrow_prefix: string;
  about_details_heading: string;
  about_bio_heading: string;
  about_focus_heading: string;
  about_focus_items: string[];
  about_standards_heading: string;
  about_standards_items: string[];
  about_timeline_heading: string;
  // Contact Page
  contact_eyebrow: string;
  contact_heading: string;
  contact_subtitle: string;
  contact_form_heading: string;
  contact_security_badge: string;
  contact_service_options: string[];
  contact_timeline_options: string[];
  contact_submit_label: string;
  contact_whatsapp_label: string;
  // Arcade Page
  arcade_eyebrow: string;
  arcade_heading: string;
  arcade_subtitle: string;
  // Blog Page & Home Journal Section
  blog_eyebrow: string;
  blog_heading: string;
  blog_subtitle: string;
  home_blog_eyebrow: string;
  home_blog_heading: string;
  home_blog_subtitle: string;
  home_blog_view_all_label: string;
  // Loading & Empty Messages
  empty_loading_text: string;
  empty_stay_tuned_projects: string;
  empty_stay_tuned_socials: string;
  empty_stay_tuned_testimonials: string;
  empty_stay_tuned_blog: string;
}

export interface SiteSettings {
  id: string;
  site_name: string;
  logo_url?: string;
  logo_text?: string;
  fav_icon_url?: string;
  fav_name?: string;
  theme_color?: string;
  meta_title?: string;
  meta_description?: string;
  footer_text?: string;
  ga_id?: string;
  google_site_verification?: string;
  contact_email: string;
  allow_indexing: boolean;
  maintenance_mode: boolean;
  page_meta?: Record<string, PageMetaItem>;
  nav_items?: NavItemConfig[];
  home_sections?: HomeSectionConfig[];
  hero_tools?: HeroToolBadge[];
  arcade_tools?: ArcadeToolItem[];
  site_copy?: Partial<SiteCopyConfig>;
  extended_settings?: Record<string, any>;
  updated_at?: string;
  // Inquiry Forwarding & Direct Messaging Options:
  enable_gmail_inquiry?: boolean;
  gmail_inquiry_email?: string;
  enable_whatsapp_inquiry?: boolean;
  whatsapp_number?: string;
  whatsapp_target?: string;
}

export interface Testimonial {
  id: string;
  client_name: string;
  client_role: string;
  company: string;
  quote: string;
  avatar_url?: string;
  rating: number; // 1 to 5
  project_title?: string;
  project_url?: string;
  featured: boolean;
  published: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  services?: string[];
  budget?: string;
  timeline?: string;
  status: 'unread' | 'read' | 'replied' | 'archived';
  created_at: string;
}

export interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  preferences: boolean;
  marketing: boolean;
  hasConsented: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  role: 'admin';
}

export interface ActivityLogEntry {
  id: string;
  action: 'create' | 'update' | 'delete' | 'publish' | 'backup' | 'sync';
  entity:
    | 'project'
    | 'service'
    | 'profile'
    | 'skill'
    | 'experience'
    | 'social'
    | 'media'
    | 'settings'
    | 'testimonial'
    | 'blog'
    | 'arcade';
  title: string;
  details?: string;
  timestamp: string;
  user?: string;
}

export interface DatabaseSnapshot {
  version: string;
  exportedAt: string;
  system: string;
  author: string;
  stats: {
    projectsCount: number;
    servicesCount: number;
    skillsCount: number;
    experienceCount: number;
    socialLinksCount: number;
    mediaCount: number;
    testimonialsCount?: number;
    blogPostsCount?: number;
  };
  data: {
    profile: Profile;
    projects: Project[];
    services: Service[];
    skills: Skill[];
    experience: Experience[];
    socialLinks: SocialLink[];
    media: MediaItem[];
    siteSettings: SiteSettings;
    testimonials?: Testimonial[];
    blogPosts?: BlogPost[];
    activityLogs?: ActivityLogEntry[];
  };
}

