import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { updateGAConsent } from '../../lib/analytics';
import { X } from 'lucide-react';
import { playClick, playModal } from '../../lib/soundEffects';
import { EASE_EDITORIAL } from './MotionPrimitives';

export const CookieBanner: React.FC<{
  isOpenDirectly?: boolean;
  onCloseDirectly?: () => void;
}> = ({ isOpenDirectly = false, onCloseDirectly }) => {
  const { cookieConsent, saveCookieConsent } = useData();
  const [showModal, setShowModal] = useState(isOpenDirectly);
  const [prefs, setPrefs] = useState({
    necessary: true,
    analytics: cookieConsent.analytics,
    preferences: cookieConsent.preferences,
    marketing: cookieConsent.marketing,
  });

  const showBanner = !cookieConsent.hasConsented && !isOpenDirectly;

  const handleAcceptAll = () => {
    playClick();
    const allAllowed = {
      necessary: true,
      analytics: true,
      preferences: true,
      marketing: true,
      hasConsented: true,
    };
    saveCookieConsent(allAllowed);
    updateGAConsent(true);
    if (onCloseDirectly) onCloseDirectly();
  };

  const handleRejectOptional = () => {
    playClick();
    const onlyNecessary = {
      necessary: true,
      analytics: false,
      preferences: false,
      marketing: false,
      hasConsented: true,
    };
    saveCookieConsent(onlyNecessary);
    updateGAConsent(false);
    if (onCloseDirectly) onCloseDirectly();
  };

  const handleSaveCustom = () => {
    playClick();
    saveCookieConsent({
      ...prefs,
      necessary: true,
      hasConsented: true,
    });
    updateGAConsent(prefs.analytics);
    setShowModal(false);
    if (onCloseDirectly) onCloseDirectly();
  };

  if (!showBanner && !showModal && !isOpenDirectly) return null;

  return (
    <>
      <AnimatePresence>
        {showBanner && !showModal && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
            role="region"
            aria-label="Cookie and Privacy Consent"
            className="fixed bottom-3 left-3 right-3 sm:bottom-0 sm:left-0 sm:right-0 z-50 rounded-2xl sm:rounded-none bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-xl text-zinc-900 dark:text-zinc-200 border sm:border-x-0 sm:border-b-0 border-zinc-200 dark:border-white/10 px-4 sm:px-6 py-3 sm:py-4 shadow-xl"
          >
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4">
              <div className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400 leading-snug sm:leading-relaxed max-w-2xl">
                <span className="font-semibold text-zinc-950 dark:text-white inline sm:block mr-1.5 sm:mr-0 sm:mb-0.5">
                  Privacy &amp; Cookies:
                </span>
                Essential storage keeps the site running smoothly, while optional analytics help improve performance.
              </div>

              <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={handleRejectOptional}
                  className="min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-zinc-700 dark:text-zinc-300 rounded-lg border border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Essential
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playModal();
                    setShowModal(true);
                  }}
                  className="min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors underline cursor-pointer"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors cursor-pointer"
                >
                  Accept All
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(showModal || isOpenDirectly) && (
        <div
          role="dialog"
          aria-labelledby="cookie-modal-title"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="bg-white dark:bg-[#18181b] text-zinc-800 dark:text-zinc-200 max-w-lg w-full p-6 md:p-8 rounded-2xl border border-zinc-200 dark:border-white/10 shadow-2xl relative text-left"
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-white/10">
              <h2
                id="cookie-modal-title"
                className="text-base font-bold text-zinc-950 dark:text-white tracking-tight"
              >
                Cookie Preferences
              </h2>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowModal(false);
                  if (onCloseDirectly) onCloseDirectly();
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-4 leading-relaxed">
              Select which categories you permit. You can update these preferences anytime from the footer.
            </p>

            <div className="mt-5 space-y-3">
              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-950 dark:text-white">
                      Strictly Necessary
                    </span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-white/10 text-zinc-700 dark:text-zinc-300">
                      Required
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                    Essential for navigation, session integrity, and theme state.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={true}
                  disabled
                  aria-label="Strictly Necessary Cookies"
                  className="mt-1 h-4 w-4 rounded accent-blue-600 opacity-60 cursor-not-allowed"
                />
              </div>

              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-950 dark:text-white">
                      Performance &amp; Analytics
                    </span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-blue-50 dark:bg-sky-950/60 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-sky-800/40">
                      Anonymous
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                    Helps measure aggregate traffic without personal tracking.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.analytics}
                  onChange={(e) => setPrefs({ ...prefs, analytics: e.target.checked })}
                  aria-label="Performance and Analytics Cookies"
                  className="mt-1 h-4 w-4 rounded accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10">
                <div>
                  <span className="text-xs font-bold text-zinc-950 dark:text-white">
                    Functional Preferences
                  </span>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                    Remembers audio preferences and interactive arcade settings.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.preferences}
                  onChange={(e) => setPrefs({ ...prefs, preferences: e.target.checked })}
                  aria-label="Functional Preference Cookies"
                  className="mt-1 h-4 w-4 rounded accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="mt-7 pt-4 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleRejectOptional}
                className="min-h-[42px] px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="min-h-[42px] px-5 py-2 text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
};
