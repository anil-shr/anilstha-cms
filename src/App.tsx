import React, { useState, useEffect, Suspense } from 'react';
import { MotionConfig, AnimatePresence } from 'motion/react';
import { useRouter } from './lib/router';
import { useData } from './context/DataContext';
import { initGA } from './lib/analytics';
import { updateSEOByRoute } from './lib/seo';
import { getMotionSettingsFromSite, persistMotionSettings } from './lib/motionConfig';

// Core Eager Shell & Home Route (Fast Initial Paint)
import { Navbar } from './components/public/Navbar';
import { Footer } from './components/public/Footer';
import { CookieBanner } from './components/public/CookieBanner';
import { ScrollProgressBar, PageTransition } from './components/public/MotionPrimitives';
import { HomePage } from './pages/public/HomePage';

function lazyNamed<T extends Record<string, React.ComponentType<any>>, K extends keyof T>(
  loader: () => Promise<T>,
  key: K
): React.LazyExoticComponent<T[K]> {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[key] };
  });
}

const CommandPalette = lazyNamed(() => import('./components/public/CommandPalette'), 'CommandPalette');

// Lazy-loaded Public Pages
const AboutPage = lazyNamed(() => import('./pages/public/AboutPage'), 'AboutPage');
const WorkPage = lazyNamed(() => import('./pages/public/WorkPage'), 'WorkPage');
const ProjectDetailPage = lazyNamed(() => import('./pages/public/ProjectDetailPage'), 'ProjectDetailPage');
const ServicesPage = lazyNamed(() => import('./pages/public/ServicesPage'), 'ServicesPage');
const SkillsPage = lazyNamed(() => import('./pages/public/SkillsPage'), 'SkillsPage');
const ArcadePage = lazyNamed(() => import('./pages/public/ArcadePage'), 'ArcadePage');
const ContactPage = lazyNamed(() => import('./pages/public/ContactPage'), 'ContactPage');
const PrivacyPolicyPage = lazyNamed(() => import('./pages/public/PrivacyPolicyPage'), 'PrivacyPolicyPage');
const CookiePolicyPage = lazyNamed(() => import('./pages/public/CookiePolicyPage'), 'CookiePolicyPage');
const TermsPage = lazyNamed(() => import('./pages/public/TermsPage'), 'TermsPage');
const NotFoundPage = lazyNamed(() => import('./pages/public/NotFoundPage'), 'NotFoundPage');
const SitemapPage = lazyNamed(() => import('./pages/public/SitemapPage'), 'SitemapPage');
const RobotsPage = lazyNamed(() => import('./pages/public/RobotsPage'), 'RobotsPage');
const ResumePage = lazyNamed(() => import('./pages/public/ResumePage'), 'ResumePage');
const BlogPage = lazyNamed(() => import('./pages/public/BlogPage'), 'BlogPage');
const BlogPostDetailPage = lazyNamed(() => import('./pages/public/BlogPostDetailPage'), 'BlogPostDetailPage');
const RssPage = lazyNamed(() => import('./pages/public/RssPage'), 'RssPage');

// Lazy-loaded Admin Pages (Kept out of initial public bundle)
const AdminLoginPage = lazyNamed(() => import('./pages/admin/AdminLoginPage'), 'AdminLoginPage');
const DashboardPage = lazyNamed(() => import('./pages/admin/DashboardPage'), 'DashboardPage');
const ProfileEditorPage = lazyNamed(() => import('./pages/admin/ProfileEditorPage'), 'ProfileEditorPage');
const ProjectsListPage = lazyNamed(() => import('./pages/admin/ProjectsListPage'), 'ProjectsListPage');
const ProjectFormPage = lazyNamed(() => import('./pages/admin/ProjectFormPage'), 'ProjectFormPage');
const ServicesManagerPage = lazyNamed(() => import('./pages/admin/ServicesManagerPage'), 'ServicesManagerPage');
const SkillsManagerPage = lazyNamed(() => import('./pages/admin/SkillsManagerPage'), 'SkillsManagerPage');
const ExperienceManagerPage = lazyNamed(() => import('./pages/admin/ExperienceManagerPage'), 'ExperienceManagerPage');
const SocialLinksPage = lazyNamed(() => import('./pages/admin/SocialLinksPage'), 'SocialLinksPage');
const MediaLibraryPage = lazyNamed(() => import('./pages/admin/MediaLibraryPage'), 'MediaLibraryPage');
const SettingsPage = lazyNamed(() => import('./pages/admin/SettingsPage'), 'SettingsPage');
const AnalyticsDashboardPage = lazyNamed(() => import('./pages/admin/AnalyticsDashboardPage'), 'AnalyticsDashboardPage');
const InquiriesPage = lazyNamed(() => import('./pages/admin/InquiriesPage'), 'InquiriesPage');
const TestimonialsManagerPage = lazyNamed(() => import('./pages/admin/TestimonialsManagerPage'), 'TestimonialsManagerPage');
const SiteContentManagerPage = lazyNamed(() => import('./pages/admin/SiteContentManagerPage'), 'SiteContentManagerPage');
const BlogManagerPage = lazyNamed(() => import('./pages/admin/BlogManagerPage'), 'BlogManagerPage');
const ArcadeManagerPage = lazyNamed(() => import('./pages/admin/ArcadeManagerPage'), 'ArcadeManagerPage');

const PageLoadFallback: React.FC = () => (
  <div className="min-h-[65vh] py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-6 animate-pulse">
    <div className="h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
    <div className="h-10 w-2/3 max-w-lg rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
      <div className="h-44 rounded-2xl bg-zinc-200/80 dark:bg-zinc-800/70" />
      <div className="h-44 rounded-2xl bg-zinc-200/80 dark:bg-zinc-800/70" />
      <div className="h-44 rounded-2xl bg-zinc-200/80 dark:bg-zinc-800/70 hidden md:block" />
    </div>
  </div>
);

const AdminLoadFallback: React.FC = () => (
  <div className="min-h-screen bg-[#f8fafc] dark:bg-[#111113] flex items-center justify-center p-6">
    <div className="w-full max-w-md space-y-3 animate-pulse">
      <div className="h-4 w-28 rounded bg-slate-200 dark:bg-zinc-800 mx-auto" />
      <div className="h-10 rounded-xl bg-slate-200 dark:bg-zinc-800" />
      <div className="h-32 rounded-xl bg-slate-200/80 dark:bg-zinc-800/70" />
    </div>
  </div>
);

export default function App() {
  const { path } = useRouter();
  const { siteSettings, cookieConsent } = useData();
  const [cookieSettingsModalOpen, setCookieSettingsModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const normalizedPath = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  const isAdminRoute = normalizedPath.startsWith('/admin');

  // Dynamically update SEO meta tags on every route transition & siteSettings change
  useEffect(() => {
    updateSEOByRoute(path, undefined, siteSettings?.page_meta);
  }, [path, siteSettings?.page_meta]);

  // Sync admin-selected animation & theme toggle style across the entire app
  useEffect(() => {
    if (!siteSettings) return;
    persistMotionSettings(getMotionSettingsFromSite(siteSettings));
  }, [
    siteSettings?.extended_settings?.animation_style,
    siteSettings?.extended_settings?.theme_toggle_animation,
    siteSettings?.extended_settings?.theme_toggle_button_style,
  ]);

  const routeTransitionKey =
    normalizedPath === '/arcade' ||
    normalizedPath.startsWith('/arcade/') ||
    normalizedPath === '/converter' ||
    normalizedPath === '/date-converter'
      ? '/arcade'
      : normalizedPath;

  // Smooth scroll to top when switching public routes (unless hash anchor exists or switching arcade tabs)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [routeTransitionKey]);

  // Global Keyboard Shortcut: Cmd/Ctrl + K opens Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initialize GA4 if measurement ID exists and user consented
  useEffect(() => {
    const gaId =
      siteSettings.ga_id ||
      (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_GA_ID) ||
      import.meta.env.VITE_GA_ID;
    if (gaId) {
      initGA(gaId, cookieConsent.analytics);
    }
  }, [siteSettings.ga_id, cookieConsent.analytics]);

  // Render Admin application routes
  if (isAdminRoute) {
    const renderAdminPage = () => {
      if (normalizedPath === '/admin' || normalizedPath === '/admin/login') {
        return <AdminLoginPage />;
      }
      if (normalizedPath === '/admin/dashboard') {
        return <DashboardPage />;
      }
      if (normalizedPath === '/admin/profile') {
        return <ProfileEditorPage />;
      }
      if (normalizedPath === '/admin/projects') {
        return <ProjectsListPage />;
      }
      if (normalizedPath === '/admin/projects/new' || normalizedPath.startsWith('/admin/projects/')) {
        return <ProjectFormPage />;
      }
      if (normalizedPath === '/admin/services') {
        return <ServicesManagerPage />;
      }
      if (normalizedPath === '/admin/skills') {
        return <SkillsManagerPage />;
      }
      if (normalizedPath === '/admin/experience') {
        return <ExperienceManagerPage />;
      }
      if (normalizedPath === '/admin/social-links') {
        return <SocialLinksPage />;
      }
      if (normalizedPath === '/admin/inquiries' || normalizedPath === '/admin/messages') {
        return <InquiriesPage />;
      }
      if (normalizedPath === '/admin/testimonials') {
        return <TestimonialsManagerPage />;
      }
      if (normalizedPath === '/admin/media') {
        return <MediaLibraryPage />;
      }
      if (normalizedPath === '/admin/content') {
        return <SiteContentManagerPage />;
      }
      if (normalizedPath === '/admin/arcade') {
        return <ArcadeManagerPage />;
      }
      if (
        normalizedPath === '/admin/blog' ||
        normalizedPath === '/admin/blog/new' ||
        normalizedPath.startsWith('/admin/blog/')
      ) {
        return <BlogManagerPage />;
      }
      if (normalizedPath === '/admin/settings') {
        return <SettingsPage />;
      }
      if (normalizedPath === '/admin/analytics') {
        return <AnalyticsDashboardPage />;
      }
      return <NotFoundPage />;
    };

    return <Suspense fallback={<AdminLoadFallback />}>{renderAdminPage()}</Suspense>;
  }

  // Raw XML & text endpoints
  if (normalizedPath === '/sitemap.xml') {
    return (
      <Suspense fallback={null}>
        <SitemapPage />
      </Suspense>
    );
  }
  if (normalizedPath === '/rss.xml') {
    return (
      <Suspense fallback={null}>
        <RssPage />
      </Suspense>
    );
  }
  if (normalizedPath === '/robots.txt') {
    return (
      <Suspense fallback={null}>
        <RobotsPage />
      </Suspense>
    );
  }

  // Render Public Website routes (Resume sits seamlessly inside the site shell)
  const renderPublicPage = () => {
    if (normalizedPath === '/') return <HomePage />;
    if (normalizedPath === '/about') return <AboutPage />;
    if (normalizedPath === '/work') return <WorkPage />;
    if (normalizedPath.startsWith('/work/')) return <ProjectDetailPage />;
    if (normalizedPath === '/resume') return <ResumePage />;
    if (
      normalizedPath === '/blog' ||
      normalizedPath === '/blog/search' ||
      normalizedPath.startsWith('/blog/category/') ||
      normalizedPath.startsWith('/blog/tag/') ||
      normalizedPath.startsWith('/blog/author/')
    ) {
      return <BlogPage />;
    }
    if (normalizedPath.startsWith('/blog/')) return <BlogPostDetailPage />;
    if (normalizedPath === '/services') return <ServicesPage />;
    if (normalizedPath === '/skills') return <SkillsPage />;
    if (
      normalizedPath === '/arcade' ||
      normalizedPath.startsWith('/arcade/') ||
      normalizedPath === '/converter' ||
      normalizedPath === '/date-converter'
    ) {
      return <ArcadePage />;
    }
    if (normalizedPath === '/contact') return <ContactPage />;
    if (normalizedPath === '/privacy') return <PrivacyPolicyPage />;
    if (normalizedPath === '/cookies') {
      return (
        <CookiePolicyPage
          onOpenCookieSettings={() => setCookieSettingsModalOpen(true)}
        />
      );
    }
    if (normalizedPath === '/terms') return <TermsPage />;
    return <NotFoundPage />;
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col min-h-screen bg-[#fafafa] dark:bg-[#111113] text-zinc-950 dark:text-zinc-100 selection:bg-blue-600 selection:text-white relative transition-colors duration-200 print:bg-white print:text-black">
        <ScrollProgressBar />
        <Navbar onOpenCommandPalette={() => setCommandPaletteOpen(true)} />
        <main className="flex-1 relative z-10">
          <AnimatePresence mode="wait">
            <PageTransition key={routeTransitionKey}>
              <Suspense fallback={<PageLoadFallback />}>{renderPublicPage()}</Suspense>
            </PageTransition>
          </AnimatePresence>
        </main>
        <Footer onOpenCookieSettings={() => setCookieSettingsModalOpen(true)} />
        <CookieBanner
          isOpenDirectly={cookieSettingsModalOpen}
          onCloseDirectly={() => setCookieSettingsModalOpen(false)}
        />
        {commandPaletteOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              isOpen={commandPaletteOpen}
              onClose={() => setCommandPaletteOpen(false)}
            />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
