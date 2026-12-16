import {
  ArcadeToolItem,
  HeroToolBadge,
  HomeSectionConfig,
  NavItemConfig,
  SiteCopyConfig,
  SiteSettings,
} from '../types/database';

export const DEFAULT_NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', label: 'Home', to: '/', icon: 'home', visible: true, sort_order: 1 },
  { id: 'work', label: 'Work', to: '/work', icon: 'briefcase', visible: true, sort_order: 2 },
  { id: 'services', label: 'Services', to: '/services', icon: 'layers', visible: true, sort_order: 3 },
  { id: 'skills', label: 'Skills', to: '/skills', icon: 'wrench', visible: true, sort_order: 4 },
  { id: 'about', label: 'About', to: '/about', icon: 'user', visible: true, sort_order: 5 },
  { id: 'blog', label: 'Blog', to: '/blog', icon: 'book', visible: true, sort_order: 6 },
  { id: 'arcade', label: 'Arcade', to: '/arcade', icon: 'gamepad', visible: true, sort_order: 7 },
  { id: 'resume', label: 'Resume', to: '/resume', icon: 'file', visible: true, sort_order: 8 },
  { id: 'contact', label: 'Contact', to: '/contact', icon: 'mail', visible: true, sort_order: 9 },
];

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { id: 'hero', label: 'Hero 3D Studio Stage & Counters', visible: true, sort_order: 1 },
  { id: 'marquee', label: 'Scrolling Capabilities Marquee', visible: true, sort_order: 2 },
  { id: 'socials', label: 'Portfolios & Social Channels Grid', visible: true, sort_order: 3 },
  { id: 'projects', label: 'Featured Design Case Studies', visible: true, sort_order: 4 },
  { id: 'blog', label: 'Latest Blog News, Tips & Tricks', visible: true, sort_order: 5 },
  { id: 'testimonials', label: 'Client Feedback Slider', visible: true, sort_order: 6 },
  { id: 'resume', label: 'Curriculum Vitae / Resume Callout', visible: true, sort_order: 7 },
];

export const DEFAULT_HERO_TOOLS: HeroToolBadge[] = [
  { id: 'ps', label: 'Ps', fullName: 'Adobe Photoshop', linkTo: '/skills', visible: true, sort_order: 1 },
  { id: 'ai', label: 'Ai', fullName: 'Adobe Illustrator', linkTo: '/skills', visible: true, sort_order: 2 },
  { id: 'id', label: 'Id', fullName: 'Adobe InDesign', linkTo: '/skills', visible: true, sort_order: 3 },
  { id: 'ae', label: 'Ae', fullName: 'Adobe After Effects', linkTo: '/skills', visible: true, sort_order: 4 },
  { id: 'figma', label: 'Figma', fullName: 'Figma UI/UX', linkTo: '/skills', visible: true, sort_order: 5 },
];

export const BUILTIN_ARCADE_SLUGS: Record<NonNullable<ArcadeToolItem['builtinKey']>, string> = {
  PALETTE: 'color-palette-studio',
  REACTION: 'reaction-rush',
  PIXEL: 'pixel-art-creator',
  TICTACTOE: 'tic-tac-toe',
  FLEXBOX: 'flexbox-challenge',
  DINO: 'chrome-dino-runner',
  SNAKE: 'snake-arcade',
  DATE: 'nepal-bs-date-converter',
};

export function slugifyArcadeText(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function getArcadeToolSlug(tool: ArcadeToolItem, allTools?: ArcadeToolItem[]): string {
  const builtinSlug = tool.builtinKey ? BUILTIN_ARCADE_SLUGS[tool.builtinKey] : '';
  const rawSlug =
    slugifyArcadeText(tool.slug || '') ||
    builtinSlug ||
    slugifyArcadeText(tool.shortLabel || tool.label || tool.id) ||
    slugifyArcadeText(tool.id) ||
    'tool';

  if (!Array.isArray(allTools) || allTools.length === 0) {
    return rawSlug;
  }

  const seen = new Map<string, number>();
  for (const item of allTools) {
    const itemBuiltinSlug = item.builtinKey ? BUILTIN_ARCADE_SLUGS[item.builtinKey] : '';
    const base =
      slugifyArcadeText(item.slug || '') ||
      itemBuiltinSlug ||
      slugifyArcadeText(item.shortLabel || item.label || item.id) ||
      slugifyArcadeText(item.id) ||
      'tool';
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    const resolved = count === 0 ? base : `${base}-${count + 1}`;
    if (item.id === tool.id) return resolved;
  }
  return rawSlug;
}

export function findArcadeToolByIdentifier(
  tools: ArcadeToolItem[],
  rawIdentifier?: string | null
): ArcadeToolItem | undefined {
  if (!Array.isArray(tools) || tools.length === 0 || !rawIdentifier) return undefined;
  const clean = decodeURIComponent(String(rawIdentifier)).trim().toLowerCase();
  if (!clean) return undefined;

  const bySlug = tools.find((t) => getArcadeToolSlug(t, tools).toLowerCase() === clean);
  if (bySlug) return bySlug;

  const byId = tools.find((t) => t.id.toLowerCase() === clean);
  if (byId) return byId;

  const byKey = tools.find((t) => t.builtinKey?.toLowerCase() === clean);
  if (byKey) return byKey;

  const aliasMap: Record<string, NonNullable<ArcadeToolItem['builtinKey']>> = {
    palette: 'PALETTE',
    'color-palette': 'PALETTE',
    reaction: 'REACTION',
    pixel: 'PIXEL',
    'pixel-art': 'PIXEL',
    tictactoe: 'TICTACTOE',
    'tic-tac-toe': 'TICTACTOE',
    flexbox: 'FLEXBOX',
    dino: 'DINO',
    'dino-runner': 'DINO',
    snake: 'SNAKE',
    date: 'DATE',
    converter: 'DATE',
    'date-converter': 'DATE',
    'bs-date': 'DATE',
  };
  const aliasKey = aliasMap[clean];
  if (aliasKey) {
    const byAlias = tools.find((t) => t.builtinKey === aliasKey);
    if (byAlias) return byAlias;
  }

  return tools.find((t) => clean.includes(t.id.toLowerCase()));
}

export const DEFAULT_ARCADE_TOOLS: ArcadeToolItem[] = [
  {
    id: 'tool-palette',
    slug: 'color-palette-studio',
    kind: 'builtin',
    builtinKey: 'PALETTE',
    label: 'Color Palette Studio',
    shortLabel: 'Color Palette',
    subtitle: 'Generate harmonious color palettes & inspect WCAG contrast ratios.',
    icon: 'palette',
    category: 'Tool',
    enabled: true,
    sort_order: 1,
  },
  {
    id: 'game-reaction',
    slug: 'reaction-rush',
    kind: 'builtin',
    builtinKey: 'REACTION',
    label: 'Reaction Rush',
    shortLabel: 'Reaction Rush',
    subtitle: 'Test visual reflex latency down to the millisecond across 5 rounds.',
    icon: 'zap',
    category: 'Game',
    enabled: true,
    sort_order: 2,
  },
  {
    id: 'tool-pixel',
    slug: 'pixel-art-creator',
    kind: 'builtin',
    builtinKey: 'PIXEL',
    label: 'Pixel Art Creator',
    shortLabel: 'Pixel Art',
    subtitle: 'Sketch crisp sprites with flood-fill, palettes & lossless PNG export.',
    icon: 'grid',
    category: 'Tool',
    enabled: true,
    sort_order: 3,
  },
  {
    id: 'game-tictactoe',
    slug: 'tic-tac-toe',
    kind: 'builtin',
    builtinKey: 'TICTACTOE',
    label: 'Tic-Tac-Toe',
    shortLabel: 'Tic-Tac-Toe',
    subtitle: 'Play 2-player local matches or challenge an unbeatable Minimax AI.',
    icon: 'swords',
    category: 'Game',
    enabled: true,
    sort_order: 4,
  },
  {
    id: 'tool-flexbox',
    slug: 'flexbox-challenge',
    kind: 'builtin',
    builtinKey: 'FLEXBOX',
    label: 'Flexbox Challenge',
    shortLabel: 'Flexbox Lab',
    subtitle: 'Interactive CSS layout puzzles for aligning UI containers in real time.',
    icon: 'code',
    category: 'Tool',
    enabled: true,
    sort_order: 5,
  },
  {
    id: 'game-dino',
    slug: 'chrome-dino-runner',
    kind: 'builtin',
    builtinKey: 'DINO',
    label: 'Chrome Dino Runner',
    shortLabel: 'Dino Runner',
    subtitle: 'Endless desert runner with Classic, Minimal, Retro & Cyberpunk themes.',
    icon: 'trophy',
    category: 'Game',
    enabled: true,
    sort_order: 6,
  },
  {
    id: 'game-snake',
    slug: 'snake-arcade',
    kind: 'builtin',
    builtinKey: 'SNAKE',
    label: 'Snake Arcade',
    shortLabel: 'Snake Arcade',
    subtitle: 'Multi-theme retro grid arcade with responsive D-pad & keyboard play.',
    icon: 'gamepad',
    category: 'Game',
    enabled: true,
    sort_order: 7,
  },
  {
    id: 'tool-date',
    slug: 'nepal-bs-date-converter',
    kind: 'builtin',
    builtinKey: 'DATE',
    label: 'Nepal BS Date',
    shortLabel: 'BS Date Tool',
    subtitle: 'Convert Bikram Sambat (B.S.) and Gregorian (A.D.) dates instantly.',
    icon: 'calendar',
    category: 'Tool',
    enabled: true,
    sort_order: 8,
  },
];

export const DEFAULT_SITE_COPY: SiteCopyConfig = {
  // Hero & Marquee
  hero_highlight_word: 'visual',
  hero_card_subtitle: 'GRAPHIC DESIGNER',
  hero_stats_projects_label: 'Published Works',
  hero_stats_services_label: 'Core Services',
  hero_stats_skills_label: 'Design Tools',
  show_hero_stats: true,
  show_hero_scroll_cue: true,
  marquee_items: [
    'ART DIRECTION',
    'TYPOGRAPHY',
    'EDITORIAL DESIGN',
    'BRAND SYSTEMS',
    'PACKAGING DIELINES',
    'UI/UX PROTOTYPING',
    'DESIGN SYSTEMS',
    'PRINT PRODUCTION',
  ],
  // Home Section Headers & CTAs
  socials_eyebrow: 'Connect Online',
  socials_heading: 'Portfolios & Channels',
  socials_subtitle: 'Explore live shots, case studies, and design work across creative platforms.',
  socials_visit_label: 'Visit',
  projects_eyebrow: 'Selected Portfolio',
  projects_heading: 'Design Case Studies',
  projects_subtitle:
    'Visual brand identities, digital interfaces, packaging systems, and editorial print work.',
  projects_view_all_label: 'View All Projects',
  projects_preview_label: 'Preview',
  projects_case_study_label: 'Case Study',
  testimonials_eyebrow: 'Client Proof',
  testimonials_heading: 'Client Feedback',
  testimonials_subtitle: 'Perspectives from founders, product teams, and creative collaborators.',
  resume_cta_eyebrow: 'Curriculum Vitae',
  resume_cta_heading: 'Looking for my full design background?',
  resume_cta_subtitle:
    'Open the print-ready CV sheet outlining design disciplines, tools, career timeline, and studio credentials.',
  resume_cta_primary_label: 'View Interactive Resume',
  resume_cta_secondary_label: 'Read Biography',
  // Navigation & Footer
  nav_cta_label: "Let's Work",
  nav_cta_url: '/contact',
  mobile_drawer_cta_label: 'Start a Project',
  footer_nav_heading: 'Navigation',
  footer_connect_heading: 'Connect',
  footer_copyright: 'All rights reserved.',
  // Work Page
  work_eyebrow: 'Design Archive & Case Studies',
  work_heading: 'Selected Design Work',
  work_subtitle:
    'Brand identity systems, tactile packaging, cultural event posters, and intuitive UI/UX design.',
  // Services Page
  services_eyebrow: 'Capabilities & Scope',
  services_heading: 'Graphic Design & Creative Services',
  services_subtitle:
    'From brand identity architecture and packaging to intuitive web & mobile interfaces, delivered end-to-end.',
  services_card_footer_label: 'Custom Scope & Timeline',
  services_card_cta_label: 'Start Inquiry',
  // Skills Page
  skills_eyebrow: 'Disciplines & Toolkit',
  skills_heading: 'Skills & Creative Software',
  skills_subtitle:
    'Tools and workflows across brand identity, packaging dielines, editorial layout, Figma prototyping, and responsive front-end engineering.',
  skills_card_badge_label: 'Production Ready',
  // About Page
  about_eyebrow_prefix: 'About',
  about_details_heading: 'Studio Details',
  about_bio_heading: 'Biography & Design Philosophy',
  about_focus_heading: 'Creative Focus',
  about_focus_items: [
    'Brand Identity: Monograms, typography systems & guidelines.',
    'Packaging & Print: Label architecture, dielines & pre-press.',
    'UI/UX Systems: Responsive product interfaces & prototypes.',
  ],
  about_standards_heading: 'Delivery Standards',
  about_standards_items: [
    'Structured layout rhythm, clear hierarchy & accessibility.',
    'Print-verified CMYK separation & vector fidelity.',
    'Collaborative sprints for local and remote partners.',
  ],
  about_timeline_heading: 'Career Timeline',
  // Contact Page
  contact_eyebrow: 'Studio Inquiries',
  contact_heading: "Let's Start a Conversation",
  contact_subtitle:
    'Have an upcoming design project, brand inquiry, or opportunity? Send your brief directly or start a WhatsApp chat.',
  contact_form_heading: 'Project Brief',
  contact_security_badge: 'Private & Secure',
  contact_service_options: [
    'Brand Identity & Logo Design',
    'Packaging & Dieline Production',
    'UI/UX & Mobile Interface Design',
    'Editorial, Poster & Print Collateral',
    'Other Design Consultation',
  ],
  contact_timeline_options: [
    'Immediate (1–2 weeks)',
    'Within 1 month',
    'Within 2–3 months',
    'Flexible',
  ],
  contact_submit_label: 'Send Inquiry',
  contact_whatsapp_label: 'Send via WhatsApp',
  // Arcade Page
  arcade_eyebrow: 'Interactive Designer Arcade & Tools',
  arcade_heading: 'Games & Creative Tools',
  arcade_subtitle:
    'Take a creative break. Explore responsive browser mini-games with authentic themes, pixel art creation, flexbox challenges, color design utilities, and regional date converters.',
  // Blog Page & Home Journal Section
  blog_eyebrow: 'Design Journal & Playbook',
  blog_heading: 'News, Tips & Creative Tricks',
  blog_subtitle:
    'Practical branding workflows, typography insights, print pre-press checklists, UI/UX lessons, and studio updates.',
  home_blog_eyebrow: 'Notes & Resources',
  home_blog_heading: 'Latest Tips, Tricks & News',
  home_blog_subtitle:
    'Short field guides on graphic craft, Figma shortcuts, packaging precision, and studio releases.',
  home_blog_view_all_label: 'Read All Articles',
  // Loading & Empty Messages
  empty_loading_text: 'Data is still loading...',
  empty_stay_tuned_projects: 'Stay tuned — portfolio pieces are coming soon.',
  empty_stay_tuned_socials: 'Stay tuned — social links will appear here soon.',
  empty_stay_tuned_testimonials: 'Stay tuned — client feedback will appear here soon.',
  empty_stay_tuned_blog: 'Stay tuned — new articles, tips, and tricks are coming soon.',
};

export function getNavItems(siteSettings?: SiteSettings | null): NavItemConfig[] {
  const custom = siteSettings?.nav_items;
  if (Array.isArray(custom) && custom.length > 0) {
    return [...custom].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }
  return DEFAULT_NAV_ITEMS;
}

export function getHomeSections(siteSettings?: SiteSettings | null): HomeSectionConfig[] {
  const custom = siteSettings?.home_sections;
  if (Array.isArray(custom) && custom.length > 0) {
    // Ensure any newly introduced section IDs aren't accidentally dropped
    const existingIds = new Set(custom.map((s) => s.id));
    const merged = [
      ...custom,
      ...DEFAULT_HOME_SECTIONS.filter((def) => !existingIds.has(def.id)),
    ];
    return merged.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }
  return DEFAULT_HOME_SECTIONS;
}

export function getHeroTools(siteSettings?: SiteSettings | null): HeroToolBadge[] {
  const custom = siteSettings?.hero_tools;
  if (Array.isArray(custom) && custom.length > 0) {
    return [...custom].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }
  return DEFAULT_HERO_TOOLS;
}

export function getArcadeTools(siteSettings?: SiteSettings | null): ArcadeToolItem[] {
  const custom = siteSettings?.arcade_tools;
  if (Array.isArray(custom) && custom.length > 0) {
    const existingKeys = new Set(
      custom.map((t) => t.builtinKey).filter((k): k is NonNullable<typeof k> => Boolean(k))
    );
    const missingBuiltins = DEFAULT_ARCADE_TOOLS.filter(
      (def) => def.builtinKey && !existingKeys.has(def.builtinKey)
    );
    return [...custom, ...missingBuiltins].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
  }
  return DEFAULT_ARCADE_TOOLS;
}

export function getSiteCopy(siteSettings?: SiteSettings | null): SiteCopyConfig {
  const custom = siteSettings?.site_copy || {};
  return {
    ...DEFAULT_SITE_COPY,
    ...custom,
    marquee_items:
      Array.isArray(custom.marquee_items) && custom.marquee_items.length > 0
        ? custom.marquee_items
        : DEFAULT_SITE_COPY.marquee_items,
    about_focus_items:
      Array.isArray(custom.about_focus_items) && custom.about_focus_items.length > 0
        ? custom.about_focus_items
        : DEFAULT_SITE_COPY.about_focus_items,
    about_standards_items:
      Array.isArray(custom.about_standards_items) && custom.about_standards_items.length > 0
        ? custom.about_standards_items
        : DEFAULT_SITE_COPY.about_standards_items,
    contact_service_options:
      Array.isArray(custom.contact_service_options) && custom.contact_service_options.length > 0
        ? custom.contact_service_options
        : DEFAULT_SITE_COPY.contact_service_options,
    contact_timeline_options:
      Array.isArray(custom.contact_timeline_options) && custom.contact_timeline_options.length > 0
        ? custom.contact_timeline_options
        : DEFAULT_SITE_COPY.contact_timeline_options,
  };
}
