import React, { useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { updateSEO } from '../../lib/seo';
import { Link } from '../../lib/router';
import { playClick } from '../../lib/soundEffects';
import portraitImg from '../../assets/images/anil_portrait_1791182391937.jpg';
import { Download, ArrowLeft, Printer, Mail, MapPin, Globe } from 'lucide-react';

export const ResumePage: React.FC = () => {
  const { profile, skills, experience, isLoading } = useData();

  useEffect(() => {
    updateSEO({
      title: `${profile.name || 'Anil Shrestha'} — Resume / CV`,
      description: 'Official curriculum vitae of Anil Shrestha.',
      noindex: true,
    });
  }, [profile]);

  const handlePrint = () => {
    playClick();
    window.print();
  };

  const resumeUrl = profile.resume_url || '';
  const hasUploadedPdf =
    Boolean(resumeUrl) &&
    resumeUrl !== '/resume' &&
    (resumeUrl.endsWith('.pdf') ||
      resumeUrl.startsWith('data:application/pdf') ||
      resumeUrl.includes('drive.google') ||
      resumeUrl.includes('dropbox'));

  const sortedExperience = [...(experience || [])].sort(
    (a, b) => (a.sort_order || 0) - (b.sort_order || 0)
  );

  const groupedSkills = (skills || []).reduce<Record<string, string[]>>((acc, item) => {
    const cat = item.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item.name);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-[#fafafa] dark:bg-[#111113] py-6 sm:py-10 px-4 sm:px-6 print:p-0 print:bg-white text-zinc-800 dark:text-zinc-200">
      {/* Top Action Bar (Hidden on Print) */}
      <div className="max-w-4xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/"
          onClick={() => playClick()}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#18181b] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Portfolio</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUploadedPdf && (
            <a
              href={profile.resume_url}
              download="Anil_Shrestha_Resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playClick()}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF File</span>
            </a>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-zinc-900 dark:bg-sky-400 dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-sky-300 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Save PDF / Print</span>
          </button>
        </div>
      </div>

      {/* Main Printable Document */}
      <div className="max-w-4xl mx-auto bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 p-6 sm:p-12 rounded-2xl print:rounded-none print:shadow-none print:border-none print:p-6 print:text-black text-left">
        <header className="border-b border-zinc-200 dark:border-white/10 pb-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 print:border-zinc-300">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-[#111113] border border-zinc-200 dark:border-white/10 shrink-0 print:w-16 print:h-16">
              <img
                src={profile.profile_image_url || portraitImg}
                alt={profile.name || 'Anil Shrestha'}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white print:text-black">
                {profile.name || 'Anil Shrestha'}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-sky-400 mt-0.5 font-mono uppercase tracking-wider print:text-blue-900">
                {profile.profession || 'Graphic Designer & UI/UX Specialist'}
              </p>
              {profile.availability && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {profile.availability}
                </p>
              )}
            </div>
          </div>

          <div className="text-xs space-y-1.5 text-zinc-600 dark:text-zinc-400 print:text-zinc-700 sm:text-right font-mono min-w-0">
            <p className="flex items-center sm:justify-end gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
              <span>{profile.location || 'Pokhara, Nepal'}</span>
            </p>
            <p className="flex items-center sm:justify-end gap-1.5">
              <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
              <span className="break-all">{profile.email || 'inquiry@anilshrestha11.com.np'}</span>
            </p>
            <p className="flex items-center sm:justify-end gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
              <span>anilshrestha11.com.np</span>
            </p>
          </div>
        </header>

        {/* Summary */}
        <section className="mb-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 font-mono mb-2.5 print:text-blue-900">
            Professional Summary
          </h2>
          {profile.long_bio || profile.short_bio ? (
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 print:text-black whitespace-pre-line">
              {profile.long_bio || profile.short_bio}
            </p>
          ) : isLoading ? (
            <p className="text-xs font-mono text-zinc-500">Data is still loading...</p>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Stay tuned — summary information is being updated in the CMS.
            </p>
          )}
        </section>

        {/* Experience */}
        <section className="mb-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 font-mono mb-4 print:text-blue-900">
            Work Experience
          </h2>
          {isLoading && sortedExperience.length === 0 ? (
            <p className="text-xs font-mono text-zinc-500">Data is still loading...</p>
          ) : sortedExperience.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Stay tuned — career timeline entries are being updated.
            </p>
          ) : (
            <div className="space-y-5">
              {sortedExperience.map((exp) => (
                <div
                  key={exp.id}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/10 print:border-zinc-300 print:bg-white space-y-1"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-sm gap-1">
                    <h3 className="font-bold text-zinc-950 dark:text-white print:text-black">
                      {exp.position}
                    </h3>
                    <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {exp.start_date} – {exp.end_date || (exp.current ? 'Present' : '')}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-blue-600 dark:text-sky-400">
                    {exp.company} {exp.location ? `• ${exp.location}` : ''}
                  </p>
                  {exp.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed pt-1 print:text-zinc-800">
                      {exp.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Skills */}
        <section className="mb-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 font-mono mb-4 print:text-blue-900">
            Skills &amp; Toolkit
          </h2>
          {isLoading && skills.length === 0 ? (
            <p className="text-xs font-mono text-zinc-500">Data is still loading...</p>
          ) : skills.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Stay tuned — design skills &amp; software proficiencies are being updated.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {Object.entries(groupedSkills).map(([category, items]) => (
                <div
                  key={category}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-[#111113] border border-zinc-200 dark:border-white/10 print:border-zinc-300 print:bg-white"
                >
                  <h3 className="font-bold text-zinc-950 dark:text-white print:text-black mb-2">
                    {category}
                  </h3>
                  <ul className="space-y-1 text-zinc-700 dark:text-zinc-300 print:text-black">
                    {items.map((skillName, idx) => (
                      <li key={idx}>• {skillName}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="pt-6 border-t border-zinc-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-2 print:border-zinc-300">
          <span>
            Curriculum Vitae — {profile.name || 'Anil Shrestha'} •{' '}
            {profile.location || 'Pokhara, Nepal'}
          </span>
          <span className="font-mono tabular-nums">Updated {new Date().getFullYear()}</span>
        </footer>
      </div>
    </div>
  );
};
