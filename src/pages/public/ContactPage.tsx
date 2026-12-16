import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useData } from '../../context/DataContext';
import { updateSEO } from '../../lib/seo';
import { trackEvent } from '../../lib/analytics';
import { Link } from '../../lib/router';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { Reveal, EASE_EDITORIAL } from '../../components/public/MotionPrimitives';
import { playClick, playSuccess } from '../../lib/soundEffects';
import {
  Send,
  Check,
  AlertCircle,
  Mail,
  Phone,
  MapPin,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  Lock,
  X,
  ExternalLink,
} from 'lucide-react';
import { SocialIcon } from '../../components/public/SocialIcon';
import { resolveWhatsAppUrl } from '../../lib/whatsapp';
import { getSiteCopy } from '../../lib/siteDefaults';

export const ContactPage: React.FC = () => {
  const { profile, socialLinks, siteSettings, submitContactMessage, cookieConsent, isLoading } = useData();
  const siteCopy = getSiteCopy(siteSettings);
  const serviceOptions = siteCopy.contact_service_options;
  const timelineOptions = siteCopy.contact_timeline_options;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    service: serviceOptions[0] || 'Brand Identity & Logo Design',
    subject: '',
    timeline: timelineOptions[timelineOptions.length - 1] || 'Flexible',
    message: '',
    honeypot: '',
  });

  const enableWhatsApp = siteSettings?.enable_whatsapp_inquiry !== false;
  const whatsappTarget =
    siteSettings?.whatsapp_target || siteSettings?.whatsapp_number || 'https://wa.me/anilstha.pkr';

  const [lastSubmitted, setLastSubmitted] = useState<typeof formData | null>(null);
  const [lastSentToWhatsApp, setLastSentToWhatsApp] = useState(false);

  const [hasStarted, setHasStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitType, setSubmitType] = useState<'admin' | 'whatsapp' | null>(null);
  const [success, setSuccess] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (toastVisible) {
      const timer = setTimeout(() => setToastVisible(false), 5500);
      return () => clearTimeout(timer);
    }
  }, [toastVisible]);

  useEffect(() => {
    updateSEO({
      title: `Contact — ${profile.name || 'Anil Shrestha'}`,
      description:
        'Start a project inquiry for brand identities, packaging systems, or UI/UX design.',
      canonicalUrl: typeof window !== 'undefined' ? window.location.origin + '/contact' : '',
    });
    trackEvent('page_view', { page_path: '/contact' }, cookieConsent.analytics);
  }, [profile, cookieConsent.analytics]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    if (!hasStarted) {
      setHasStarted(true);
      trackEvent('contact_form_start', {}, cookieConsent.analytics);
    }
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const formatWhatsAppText = (data: typeof formData) => {
    return (
      `*New Design Project Inquiry*\n\n` +
      `*Client:* ${data.name}\n` +
      (data.email.trim() ? `*Email:* ${data.email.trim()}\n` : '') +
      (data.phone.trim() ? `*Phone:* ${data.phone.trim()}\n` : '') +
      `*Service:* ${data.service}\n` +
      `*Timeline:* ${data.timeline}\n` +
      (data.subject.trim() ? `*Subject:* ${data.subject}\n` : '') +
      `\n*Project Scope & Brief:*\n${data.message}\n\n` +
      `_Sent via anilshrestha11.com.np_`
    );
  };

  const handleInquirySubmit = async (sendToWhatsAppToo: boolean) => {
    setErrorMsg(null);
    playClick();

    if (formData.honeypot) {
      setSuccess(true);
      return;
    }

    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim();
    const cleanPhone = formData.phone.trim();
    const cleanMessage = formData.message.trim();

    if (!cleanName || !cleanMessage) {
      setErrorMsg('Please fill in your name and project details.');
      return;
    }

    if (!cleanEmail && !cleanPhone) {
      setErrorMsg('Please provide either an email address or a phone number (or both).');
      return;
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (cleanPhone) {
      const digitsOnly = cleanPhone.replace(/\D/g, '');
      if (!/^[+\d\s().-]{6,32}$/.test(cleanPhone) || digitsOnly.length < 6 || digitsOnly.length > 20) {
        setErrorMsg('Please enter a valid phone number (at least 6 digits).');
        return;
      }
    }

    setSubmitting(true);
    setSubmitType(sendToWhatsAppToo ? 'whatsapp' : 'admin');
    const submittedData = { ...formData };

    try {
      const result = await submitContactMessage({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone || undefined,
        subject:
          submittedData.subject ||
          `Inquiry from ${cleanName} [${submittedData.service}]`,
        message: `Service: ${submittedData.service}\nTimeline: ${submittedData.timeline}\n\n${cleanMessage}`,
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to save inquiry. Please try again.');
      }

      trackEvent(
        'contact_form_submit',
        { service: submittedData.service, via_whatsapp: sendToWhatsAppToo },
        cookieConsent.analytics
      );

      playSuccess();
      setLastSubmitted(submittedData);
      setLastSentToWhatsApp(sendToWhatsAppToo);
      setSuccess(true);
      setToastVisible(true);

      if (sendToWhatsAppToo) {
        const text = formatWhatsAppText(submittedData);
        const waUrl = resolveWhatsAppUrl(whatsappTarget, text);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }

      setFormData({
        name: '',
        email: '',
        phone: '',
        service: serviceOptions[0] || 'Brand Identity & Logo Design',
        subject: '',
        timeline: timelineOptions[timelineOptions.length - 1] || 'Flexible',
        message: '',
        honeypot: '',
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to submit inquiry. Please email directly.');
    } finally {
      setSubmitting(false);
      setSubmitType(null);
    }
  };

  const activeSocials = socialLinks.filter((s) => s.active);
  const directEmail =
    profile.email || siteSettings?.contact_email || 'inquiry@anilshrestha11.com.np';

  return (
    <div className="min-h-screen py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12 text-left">
      <Reveal>
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono uppercase tracking-widest text-blue-600 dark:text-sky-400 font-semibold">
            {siteCopy.contact_eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
            {siteCopy.contact_heading}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {siteCopy.contact_subtitle}
          </p>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7">
          <SpotlightCard className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200/80 dark:border-white/10">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white tracking-tight">
                {siteCopy.contact_form_heading}
              </h2>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{siteCopy.contact_security_badge}</span>
              </span>
            </div>

            {success ? (
              <div className="p-6 sm:p-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-emerald-900 dark:text-emerald-200 space-y-5 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Check className="w-6 h-6 stroke-[2.5]" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                    Inquiry Submitted Successfully
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                    Thank you for reaching out. Your project details have been sent for prompt review.
                  </p>
                </div>

                {lastSentToWhatsApp && lastSubmitted && (
                  <div className="pt-1">
                    <a
                      href={resolveWhatsAppUrl(whatsappTarget, formatWhatsAppText(lastSubmitted))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <SocialIcon
                        platform="whatsapp"
                        className="w-4 h-4 text-white fill-white shrink-0"
                      />
                      <span>Open in WhatsApp Chat</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setSuccess(false);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-lg text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white text-xs font-semibold underline cursor-pointer"
                  >
                    Submit Another Inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleInquirySubmit(false);
                }}
                className="space-y-4"
              >
                <input
                  type="text"
                  name="honeypot"
                  value={formData.honeypot}
                  onChange={handleChange}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-name"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    name="name"
                    required
                    placeholder="e.g. Jane Doe"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400"
                  />
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="contact-email"
                        className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Email Address</span>
                        </span>
                        <span className="text-[10px] font-normal text-zinc-400">
                          {formData.phone.trim() ? 'Optional' : 'Required if no phone'}
                        </span>
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        name="email"
                        placeholder="jane@company.com"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="contact-phone"
                        className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Phone Number</span>
                        </span>
                        <span className="text-[10px] font-normal text-zinc-400">
                          {formData.email.trim() ? 'Optional' : 'Required if no email'}
                        </span>
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        name="phone"
                        placeholder="+977 98XXXXXXXX"
                        value={formData.phone}
                        onChange={handleChange}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    {formData.email.trim() || formData.phone.trim() ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-blue-500 dark:text-sky-400 shrink-0" />
                    )}
                    <span>
                      Provide either your Email or Phone Number — or both if applicable.
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-service"
                      className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Service Interest
                    </label>
                    <select
                      id="contact-service"
                      name="service"
                      value={formData.service}
                      onChange={handleChange}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10"
                    >
                      {serviceOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-timeline"
                      className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Estimated Timeline
                    </label>
                    <select
                      id="contact-timeline"
                      name="timeline"
                      value={formData.timeline}
                      onChange={handleChange}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10"
                    >
                      {timelineOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-subject"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Subject Line
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    placeholder="e.g. Brand Identity System"
                    value={formData.subject}
                    onChange={handleChange}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-message"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Message Details *
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    required
                    rows={5}
                    placeholder="Describe your project goals, deliverables, and references..."
                    value={formData.message}
                    onChange={handleChange}
                    className="w-full px-3.5 py-3 rounded-xl bg-zinc-50 dark:bg-[#111113] text-sm text-zinc-950 dark:text-white border border-zinc-200 dark:border-white/10 placeholder:text-zinc-400 resize-y"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200 dark:border-white/10 text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>Privacy:</strong> Contact details are stored securely only to respond to your inquiry. View{' '}
                    <Link to="/privacy" className="text-blue-600 dark:text-sky-400 underline font-medium">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </div>

                <div
                  className={`grid grid-cols-1 ${enableWhatsApp ? 'sm:grid-cols-2' : ''} gap-3 pt-2`}
                >
                  <button
                    type="button"
                    onClick={() => handleInquirySubmit(false)}
                    disabled={submitting}
                    className="min-h-[48px] w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:text-zinc-950 dark:hover:bg-sky-300 text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>
                      {submitting && submitType === 'admin'
                        ? 'Sending...'
                        : siteCopy.contact_submit_label || 'Send Inquiry'}
                    </span>
                  </button>

                  {enableWhatsApp && (
                    <button
                      type="button"
                      onClick={() => handleInquirySubmit(true)}
                      disabled={submitting}
                      className="min-h-[48px] w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      <SocialIcon
                        platform="whatsapp"
                        className="w-4 h-4 text-white fill-white shrink-0"
                      />
                      <span>
                        {submitting && submitType === 'whatsapp'
                          ? 'Opening WhatsApp...'
                          : siteCopy.contact_whatsapp_label || 'Send via WhatsApp'}
                      </span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </SpotlightCard>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-5 space-y-6">
          <SpotlightCard className="p-6 space-y-4">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Studio Details</h2>
            <div className="space-y-3 text-xs text-zinc-700 dark:text-zinc-300">
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200/80 dark:border-white/10">
                <Mail className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[11px] text-zinc-500 block">Direct Email</span>
                  <a
                    href={`mailto:${directEmail}`}
                    className="text-zinc-950 dark:text-white font-medium hover:underline truncate block"
                  >
                    {directEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200/80 dark:border-white/10">
                <MapPin className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                <div>
                  <span className="text-[11px] text-zinc-500 block">Studio Base</span>
                  <span className="text-zinc-950 dark:text-white font-medium">
                    {profile.location || 'Pokhara, Nepal'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200/80 dark:border-white/10">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="text-[11px] text-zinc-500 block">Availability</span>
                  <span className="text-zinc-950 dark:text-white font-medium">
                    {profile.availability || 'Replies within 24–48 hours'}
                  </span>
                </div>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-6 space-y-3.5">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Social Channels</h2>
            {isLoading && activeSocials.length === 0 ? (
              <p className="text-xs font-mono text-zinc-500">
                {siteCopy.empty_loading_text || 'Data is still loading...'}
              </p>
            ) : activeSocials.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {siteCopy.empty_stay_tuned_socials || 'Stay tuned — social links are being updated.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {activeSocials.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/10 transition-colors inline-flex items-center gap-2 group"
                  >
                    <SocialIcon
                      platform={soc.platform}
                      customIconUrl={soc.custom_icon_url}
                      className="w-4 h-4 text-blue-600 dark:text-sky-400"
                    />
                    <span>{soc.platform}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-50 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                ))}
              </div>
            )}
          </SpotlightCard>
        </div>
      </div>

      {/* Floating Success Toast */}
      <AnimatePresence>
        {toastVisible && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:max-w-sm bg-white dark:bg-[#18181b] border border-emerald-500 rounded-2xl p-4 shadow-2xl flex items-start gap-3.5"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="flex-1 min-w-0 space-y-1 text-left">
              <h4 className="text-sm font-bold text-zinc-950 dark:text-white">Inquiry Received</h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lastSentToWhatsApp
                  ? 'Your brief has been received and prepared for WhatsApp.'
                  : 'Your inquiry has been received safely for prompt review.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastVisible(false)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
