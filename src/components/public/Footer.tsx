import React, { useState, useEffect } from 'react';
import { Link } from '../../lib/router';
import { useData } from '../../context/DataContext';
import { SocialIcon } from './SocialIcon';
import { Mail, MapPin, ArrowUpRight, Volume2, VolumeX } from 'lucide-react';
import { isSoundEnabled, setSoundEnabled, playToggle, playNav } from '../../lib/soundEffects';

export const Footer: React.FC<{ onOpenCookieSettings?: () => void }> = ({
  onOpenCookieSettings,
}) => {
  const { profile, socialLinks, siteSettings, isLoading } = useData();
  const currentYear = new Date().getFullYear();
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<{ enabled: boolean }>;
      if (custom.detail) setSoundOn(custom.detail.enabled);
    };
    window.addEventListener('sound-toggle-changed', handleSync);
    return () => window.removeEventListener('sound-toggle-changed', handleSync);
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) {
      playToggle();
    }
  };

  const activeSocials = socialLinks.filter((s) => s.active);
  const brandName = siteSettings?.fav_name || profile.name || 'Anil Shrestha';
  const contactEmail = profile.email || siteSettings?.contact_email || 'inquiry@anilshrestha11.com.np';

  return (
    <footer className="mt-20 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#111113] text-zinc-600 dark:text-zinc-400 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-zinc-200/80 dark:border-white/10">
          {/* Brand & Designer Info */}
          <div className="md:col-span-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              {siteSettings?.logo_url ? (
                <img
                  src={siteSettings.logo_url}
                  alt={brandName}
                  className="w-8 h-8 rounded-lg object-cover border border-zinc-200 dark:border-white/10 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-bold text-xs tracking-tight shrink-0">
                  {siteSettings?.logo_text || 'AS'}
                </div>
              )}
              <span className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                {brandName}
              </span>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-sm">
              {profile.headline
                ? profile.headline
                : isLoading
                ? 'Studio details are loading...'
                : 'Graphic Designer & UI/UX Specialist crafting brand systems and digital products.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                <span>{profile.location || 'Pokhara, Nepal'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                <a
                  href={`mailto:${contactEmail}`}
                  className="hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  {contactEmail}
                </a>
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-200">
              Navigation
            </h4>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-2 text-xs">
              <li>
                <Link to="/" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/work" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Selected Work
                </Link>
              </li>
              <li>
                <Link to="/services" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/skills" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Skills & Tools
                </Link>
              </li>
              <li>
                <Link to="/about" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/arcade" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Arcade & Tools
                </Link>
              </li>
              <li>
                <Link to="/resume" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Resume
                </Link>
              </li>
              <li>
                <Link to="/contact" onClick={() => playNav()} className="inline-flex py-1 hover:text-blue-600 dark:hover:text-sky-400 transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Social Profiles */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-200">
              Connect
            </h4>
            {activeSocials.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {activeSocials.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#18181b] hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10 transition-colors inline-flex items-center gap-1.5 group"
                  >
                    <SocialIcon
                      platform={link.platform}
                      customIconUrl={link.custom_icon_url}
                      className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400"
                    />
                    <span>{link.platform}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-50 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isLoading
                  ? 'Data is still loading...'
                  : 'Stay tuned — social links are being updated.'}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Legal & Audio Controls Row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            © {currentYear} {brandName}. All rights reserved.
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/privacy" className="py-1 hover:text-zinc-900 dark:hover:text-white transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="py-1 hover:text-zinc-900 dark:hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/cookies" className="py-1 hover:text-zinc-900 dark:hover:text-white transition-colors">
              Cookies
            </Link>
            {onOpenCookieSettings && (
              <button
                type="button"
                onClick={onOpenCookieSettings}
                className="py-1 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Preferences
              </button>
            )}
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Sitemap
            </a>
            <button
              type="button"
              onClick={handleToggleSound}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-200/70 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title={soundOn ? 'Sound Effects On (Click to Mute)' : 'Sound Effects Off (Click to Enable)'}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundOn ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                  <span>Audio: On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Audio: Off</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
