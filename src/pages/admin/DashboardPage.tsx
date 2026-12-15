import React from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { Link } from '../../lib/router';
import { SpotlightCard } from '../../components/public/SpotlightCard';
import { ActivityLog } from '../../components/admin/ActivityLog';
import {
  Briefcase,
  Layers,
  Wrench,
  CheckCircle,
  Eye,
  Clock,
  ArrowUpRight,
  Plus,
  Mail,
  User,
  Quote,
  ExternalLink,
  LayoutList,
  Database,
  BookOpen,
  Gamepad2,
} from 'lucide-react';
import { getArcadeTools } from '../../lib/siteDefaults';

export const DashboardPage: React.FC = () => {
  const { profile, projects, blogPosts, siteSettings, contactMessages, testimonials } = useData();
  const enabledArcadeCount = getArcadeTools(siteSettings).filter((t) => t.enabled).length;

  const totalProjects = projects.length;
  const publishedProjects = projects.filter((p) => p.published).length;
  const draftProjects = totalProjects - publishedProjects;
  const featuredProjects = projects.filter((p) => p.featured).length;

  const profileFields = [
    profile.name,
    profile.profession,
    profile.headline,
    profile.short_bio,
    profile.long_bio,
    profile.location,
    profile.email,
    profile.availability,
    profile.profile_image_url,
    profile.hero_heading,
    profile.hero_description,
    profile.resume_url,
  ];
  const filledFields = profileFields.filter(Boolean).length;
  const profileCompletion = Math.round((filledFields / profileFields.length) * 100);

  const unreadMessages = contactMessages.filter((m) => m.status === 'unread').length;

  return (
    <AdminLayout title="Dashboard Overview">
      <div className="space-y-6 sm:space-y-8 text-left">
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <SpotlightCard className="p-4 sm:p-5 space-y-1.5 sm:space-y-2 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span className="uppercase tracking-wider font-semibold truncate">Projects</span>
              <Briefcase className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">{totalProjects}</p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">{publishedProjects} live</span>
              <span>·</span>
              <span>{draftProjects} drafts</span>
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-4 sm:p-5 space-y-1.5 sm:space-y-2 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span className="uppercase tracking-wider font-semibold truncate">Featured</span>
              <Eye className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">{featuredProjects}</p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              Homepage showcase
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-4 sm:p-5 space-y-1.5 sm:space-y-2 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span className="uppercase tracking-wider font-semibold truncate">Profile</span>
              <User className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">{profileCompletion}%</p>
            <div className="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full overflow-hidden mt-1.5">
              <div
                className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full rounded-full"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-4 sm:p-5 space-y-1.5 sm:space-y-2 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span className="uppercase tracking-wider font-semibold truncate">Inquiries</span>
              <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">{contactMessages.length}</p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{unreadMessages} unread</span>
            </div>
          </SpotlightCard>
        </div>

        {/* Quick Actions Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/admin/projects/new"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-blue-500/40 dark:hover:border-sky-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                Publish New Project
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Add case study with gallery, tags, and tools.</p>
            </div>
            <Plus className="w-5 h-5 text-blue-600 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/testimonials"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-amber-500/40 dark:hover:border-amber-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Client Testimonials
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{testimonials.length} reviews • {testimonials.filter(t => t.published).length} live on homepage.</p>
            </div>
            <Quote className="w-5 h-5 text-amber-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/profile"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-cyan-500/40 dark:hover:border-cyan-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                Update Bio & Headlines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Edit hero text, portrait photo, and availability.</p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-cyan-600 dark:text-cyan-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/content"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-blue-500/40 dark:hover:border-sky-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                Site Words & Section Order
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Reorder homepage sections, menus, hero tools & every page label.</p>
            </div>
            <LayoutList className="w-5 h-5 text-blue-600 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/blog"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-indigo-500/40 dark:hover:border-indigo-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Blog News &amp; Tips
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {blogPosts.filter((b) => b.published).length} published &bull; {blogPosts.filter((b) => !b.published).length} drafts.
              </p>
            </div>
            <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/arcade"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-purple-500/40 dark:hover:border-purple-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                Arcade &amp; Tools
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {enabledArcadeCount} live games &amp; tools &bull; reorder or add custom tools.
              </p>
            </div>
            <Gamepad2 className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            to="/admin/settings"
            className="p-5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 hover:border-emerald-500/40 dark:hover:border-emerald-400/30 transition-all flex items-center justify-between group shadow-xs"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Backend SQL & Cloud Link
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Inspect schema health, copy/run Supabase SQL, and sync branding.</p>
            </div>
            <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        </div>

        {/* Recent Projects List (Mobile Cards + Desktop Table) */}
        <SpotlightCard className="p-4 sm:p-6 space-y-4 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Recent Projects</h2>
            <Link to="/admin/projects" className="text-xs text-blue-600 dark:text-sky-400 hover:underline font-semibold tabular-nums">
              Manage All ({totalProjects}) →
            </Link>
          </div>

          <div className="space-y-2.5 sm:hidden">
            {projects.slice(0, 5).map((project) => (
              <div
                key={project.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121214] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={project.cover_image_url}
                    alt={`Cover thumbnail for ${project.title}`}
                    className="w-11 h-8 object-cover rounded-lg bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{project.title}</p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {project.category} ·{' '}
                      <span className={project.published ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                        {project.published ? 'Live' : 'Draft'}
                      </span>
                    </p>
                  </div>
                </div>
                <Link
                  to={`/admin/projects/${project.id}`}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 text-xs font-semibold inline-flex items-center shrink-0"
                >
                  Edit
                </Link>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold uppercase tracking-wider">Project Title</th>
                  <th className="pb-3 font-semibold uppercase tracking-wider">Category</th>
                  <th className="pb-3 font-semibold uppercase tracking-wider">Status</th>
                  <th className="pb-3 font-semibold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {projects.slice(0, 5).map((project) => (
                  <tr key={project.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 font-semibold text-slate-900 dark:text-white flex items-center gap-3">
                      <img
                        src={project.cover_image_url}
                        alt={`Cover thumbnail for ${project.title}`}
                        className="w-9 h-6 object-cover rounded bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-white/10"
                      />
                      <span>{project.title}</span>
                    </td>
                    <td className="py-3 text-slate-500 dark:text-slate-400">{project.category}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          project.published
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                        }`}
                      >
                        {project.published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        to={`/admin/projects/${project.id}`}
                        className="text-blue-600 dark:text-sky-400 hover:underline font-semibold"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SpotlightCard>

        {/* Real-Time Activity & Accountability Audit Log */}
        <ActivityLog />
      </div>
    </AdminLayout>
  );
};
