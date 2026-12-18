import React, { useState, useRef, useEffect } from 'react';
import { Link } from '../../lib/router';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import { getSupabaseClient, getSupabaseCredentials } from '../../lib/supabase';
import { InlineImageUpload } from '../../components/admin/InlineImageUpload';
import { SocialIcon } from '../../components/public/SocialIcon';
import { resolveWhatsAppUrl } from '../../lib/whatsapp';
import { MASTER_MIGRATION_SQL, VERIFICATION_SQL } from '../../lib/migrationSql';
import {
  SITE_ANIMATION_OPTIONS,
  THEME_TOGGLE_ANIMATION_OPTIONS,
  THEME_TOGGLE_BUTTON_OPTIONS,
  getMotionSettingsFromSite,
  persistMotionSettings,
} from '../../lib/motionConfig';
import type {
  SiteAnimationStyle,
  ThemeToggleAnimationStyle,
  ThemeToggleButtonStyle,
} from '../../types/database';
import {
  Check,
  Database,
  Globe,
  Cloud,
  ShieldCheck,
  UploadCloud,
  DownloadCloud,
  RefreshCw,
  Copy,
  AlertCircle,
  ExternalLink,
  Key,
  Server,
  FileJson,
  Download,
  Upload,
  Eye,
  X,
  FileCheck,
  Home,
  Briefcase,
  User,
  Layers,
  Wrench,
  Sparkles,
  Mail,
  FileText,
  Image as ImageIcon,
  Sliders,
  Monitor,
  Palette,
  MessageSquare,
  MessageCircle,
  Phone,
  Activity,
  Code2,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const {
    siteSettings,
    updateSiteSettings,
    isCloudConnected,
    pushAllToSupabase,
    pullFromSupabase,
    syncAllWithSupabase,
    configureSupabase,
    isLoading,
    projects,
    services,
    skills,
    experience,
    socialLinks,
    media,
    blogPosts,
    testimonials,
    profile,
    user,
    createDatabaseSnapshot,
    restoreDatabaseSnapshot,
    autoUpdateSupabaseSchema,
  } = useData();

  const { toggleTheme, theme } = useTheme();
  const [formData, setFormData] = useState(siteSettings);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [selectedPageMetaPath, setSelectedPageMetaPath] = useState('/');
  const motionValues = getMotionSettingsFromSite(formData);

  const updateMotionField = <K extends 'animation_style' | 'theme_toggle_animation' | 'theme_toggle_button_style'>(
    key: K,
    value: K extends 'animation_style'
      ? SiteAnimationStyle
      : K extends 'theme_toggle_animation'
      ? ThemeToggleAnimationStyle
      : ThemeToggleButtonStyle
  ) => {
    setFormData((prev) => {
      const nextExtended = {
        ...(prev.extended_settings || {}),
        [key]: value,
      };
      const next = { ...prev, extended_settings: nextExtended };
      // Apply live immediately for instant preview!
      persistMotionSettings(getMotionSettingsFromSite(next));
      return next;
    });
  };

  useEffect(() => {
    setFormData(siteSettings);
  }, [siteSettings]);

  // Supabase live configuration state
  const initialCreds = getSupabaseCredentials();
  const [supabaseUrl, setSupabaseUrl] = useState(initialCreds.url);
  const [supabaseKey, setSupabaseKey] = useState(initialCreds.key);
  const [testingConnection, setTestingConnection] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [connectionNotice, setConnectionNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedVerificationSql, setCopiedVerificationSql] = useState(false);
  const [sqlViewerTab, setSqlViewerTab] = useState<'migration' | 'verification'>('migration');
  const [showSqlViewer, setShowSqlViewer] = useState(true);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [schemaHealth, setSchemaHealth] = useState<{
    connected?: boolean;
    supabaseUrl?: string;
    apiEndpointReachable?: boolean;
    serviceRoleConfigured?: boolean;
    serviceRoleKeyRole?: 'service_role' | 'anon' | 'missing' | 'invalid';
    serviceRoleVerified?: boolean;
    isAdminRlsReady?: boolean | null;
    rlsDiagnosticError?: string | null;
    authMode?: 'service_role' | 'jwt_forwarded';
    envFlags?: {
      hasSupabaseUrl?: boolean;
      hasAnonKey?: boolean;
      hasServiceRoleKey?: boolean;
      hasAdminEmail?: boolean;
    };
    autoUpdater?: {
      projectRef: string | null;
      hasAccessToken: boolean;
      hasDbUrl: boolean;
      autoModeAvailable: boolean;
    };
    extendedSettingsColumnReady?: boolean;
    extendedColumnError?: string | null;
    tables?: Record<string, { ok: boolean; count: number | null; error?: string }>;
    checkedAt?: string;
    error?: string;
  } | null>(null);

  // In-memory only credentials for one-click schema auto-updater (never persisted to localStorage)
  const [autoCredMode, setAutoCredMode] = useState<'token' | 'dbUrl'>('token');
  const [oneTimeToken, setOneTimeToken] = useState('');
  const [oneTimeDbUrl, setOneTimeDbUrl] = useState('');
  const [pushAfterSchemaUpdate, setPushAfterSchemaUpdate] = useState(true);
  const [runningAutoUpdate, setRunningAutoUpdate] = useState(false);
  const [autoUpdateResult, setAutoUpdateResult] = useState<{
    success: boolean;
    message: string;
    method?: string;
  } | null>(null);

  // Manual Database Snapshot State
  const [snapshotSuccess, setSnapshotSuccess] = useState<string | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [copiedPreview, setCopiedPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadSnapshot = () => {
    setIsExporting(true);
    setSnapshotSuccess(null);
    setSnapshotError(null);
    try {
      const snapshot = createDatabaseSnapshot();
      const jsonString = JSON.stringify(snapshot, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
      const fileName = `anil-portfolio-snapshot-${dateStr}.json`;

      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const sizeKb = (blob.size / 1024).toFixed(1);
      setSnapshotSuccess(
        `Database snapshot "${fileName}" (${sizeKb} KB) successfully downloaded! Contains ${snapshot.stats.projectsCount} projects, ${snapshot.stats.servicesCount} services, and current portfolio state.`
      );
    } catch (err: any) {
      setSnapshotError(err.message || 'Failed to generate snapshot');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePreviewSnapshot = () => {
    try {
      const snapshot = createDatabaseSnapshot();
      setPreviewContent(JSON.stringify(snapshot, null, 2));
      setShowJsonPreview(true);
    } catch (err: any) {
      setSnapshotError(err.message || 'Failed to preview snapshot');
    }
  };

  const handleImportSnapshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSnapshotSuccess(null);
    setSnapshotError(null);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = JSON.parse(text);
        const res = await restoreDatabaseSnapshot(parsed);
        if (res.success) {
          setSnapshotSuccess(res.message);
        } else {
          setSnapshotError(res.message);
        }
      } catch (err: any) {
        setSnapshotError(`Invalid JSON snapshot file: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectionNotice(null);
    const ok = await updateSiteSettings(formData);
    if (ok) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } else {
      setConnectionNotice({
        type: 'error',
        message:
          'Failed to publish settings to Supabase. Changes were reverted so the live site stays consistent — check the Cloud Sync Warning above, run Master SQL Migration in Supabase SQL Editor, and verify SUPABASE_SERVICE_ROLE_KEY on your server.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleConnectSupabase = async () => {
    setTestingConnection(true);
    setConnectionNotice(null);
    try {
      const res = await configureSupabase(supabaseUrl, supabaseKey);
      if (res.success) {
        setConnectionNotice({
          type: 'success',
          message: 'Connected to Supabase! You can now push all your local changes to the live site.',
        });
      } else {
        setConnectionNotice({
          type: 'error',
          message: res.message,
        });
      }
    } catch (err: any) {
      setConnectionNotice({
        type: 'error',
        message: err.message || 'Connection failed.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handlePushAll = async () => {
    setSyncingCloud(true);
    setConnectionNotice(null);
    try {
      const res = await pushAllToSupabase();
      if (res.success) {
        setConnectionNotice({
          type: 'success',
          message: res.message,
        });
      } else {
        setConnectionNotice({
          type: 'error',
          message: res.message,
        });
      }
    } catch (err: any) {
      setConnectionNotice({
        type: 'error',
        message: err.message || 'Push to Supabase failed.',
      });
    } finally {
      setSyncingCloud(false);
    }
  };

  const handlePullAll = async () => {
    setSyncingCloud(true);
    setConnectionNotice(null);
    try {
      const res = await pullFromSupabase();
      if (res.success) {
        setConnectionNotice({
          type: 'success',
          message: res.message,
        });
      } else {
        setConnectionNotice({
          type: 'error',
          message: res.message,
        });
      }
    } catch (err: any) {
      setConnectionNotice({
        type: 'error',
        message: err.message || 'Failed to pull from Supabase.',
      });
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleRelinkAndSyncAll = async () => {
    setSyncingCloud(true);
    setConnectionNotice(null);
    try {
      const res = await syncAllWithSupabase();
      if (res.success) {
        setConnectionNotice({
          type: 'success',
          message: res.message,
        });
      } else {
        setConnectionNotice({
          type: 'error',
          message: res.message,
        });
      }
    } catch (err: any) {
      setConnectionNotice({
        type: 'error',
        message: err.message || 'Relink and synchronization failed.',
      });
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleCopySqlSetup = () => {
    navigator.clipboard.writeText(MASTER_MIGRATION_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const handleCopyVerificationSql = () => {
    navigator.clipboard.writeText(VERIFICATION_SQL);
    setCopiedVerificationSql(true);
    setTimeout(() => setCopiedVerificationSql(false), 3000);
  };

  const handleDownloadSql = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCheckSchemaHealth = async () => {
    setCheckingHealth(true);
    const probeDirectly = async () => {
      const client = getSupabaseClient();
      if (!client) {
        setSchemaHealth({ connected: false, error: 'Supabase client is not configured.' });
        return;
      }
      const tables = [
        'profiles',
        'projects',
        'services',
        'skills',
        'experience',
        'social_links',
        'media',
        'site_settings',
        'contact_messages',
        'testimonials',
        'blog_posts',
        'blog_categories',
        'blog_tags',
        'blog_post_tags',
        'blog_media',
        'blog_revisions',
        'blog_comments',
        'blog_bookmarks',
      ];
      const tableResults: Record<string, { ok: boolean; count: number | null; error?: string }> = {};
      await Promise.all(
        tables.map(async (table) => {
          const { count, error } = await client.from(table).select('*', { count: 'exact', head: true });
          tableResults[table] = {
            ok: !error,
            count: count ?? null,
            ...(error ? { error: error.message } : {}),
          };
        })
      );
      const { error: extColErr } = await client
        .from('site_settings')
        .select('id, extended_settings, page_meta, fav_icon_url, logo_url, theme_color')
        .limit(1);
      const { data: rlsOk, error: rlsErr } = await client.rpc('is_admin');
      setSchemaHealth({
        connected: true,
        supabaseUrl,
        apiEndpointReachable: false,
        authMode: 'jwt_forwarded',
        serviceRoleConfigured: false,
        serviceRoleVerified: false,
        isAdminRlsReady: rlsErr ? false : Boolean(rlsOk),
        rlsDiagnosticError: rlsErr
          ? rlsErr.message
          : !rlsOk
          ? 'public.is_admin() returned false for this account.'
          : null,
        extendedSettingsColumnReady: !extColErr,
        extendedColumnError: extColErr?.message || null,
        tables: tableResults,
        checkedAt: new Date().toISOString(),
      });
    };

    try {
      const client = getSupabaseClient();
      const sessionRes = client ? await client.auth.getSession() : null;
      let token = sessionRes?.data?.session?.access_token;
      let res = await fetch('/api/admin/schema-health', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401 && client) {
        const refreshed = await client.auth.refreshSession();
        token = refreshed?.data?.session?.access_token;
        if (token) {
          res = await fetch('/api/admin/schema-health', {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (res.status === 404 || !contentType.includes('application/json')) {
        await probeDirectly();
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setSchemaHealth({ connected: false, apiEndpointReachable: true, error: json.error || `HTTP ${res.status}` });
      } else {
        setSchemaHealth({ ...json, apiEndpointReachable: true });
      }
    } catch {
      await probeDirectly().catch((err: any) => {
        setSchemaHealth({ connected: false, error: err?.message || 'Failed to inspect backend schema' });
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (user) {
      void handleCheckSchemaHealth();
    }
  }, [user?.id]);

  const handleRunAutoSchemaUpdate = async () => {
    setRunningAutoUpdate(true);
    setAutoUpdateResult(null);
    setConnectionNotice(null);
    try {
      const tokenToSend = autoCredMode === 'token' ? oneTimeToken.trim() : '';
      const dbUrlToSend = autoCredMode === 'dbUrl' ? oneTimeDbUrl.trim() : '';
      const res = await autoUpdateSupabaseSchema({
        accessToken: tokenToSend || undefined,
        dbUrl: dbUrlToSend || undefined,
        pushAfter: pushAfterSchemaUpdate,
      });
      // Immediately scrub one-time credentials from component memory
      setOneTimeToken('');
      setOneTimeDbUrl('');
      setAutoUpdateResult({
        success: res.success,
        message: res.message,
        method: res.method,
      });
      if (res.tables) {
        setSchemaHealth((prev) => ({
          ...prev,
          connected: true,
          tables: res.tables,
        }));
      }
      await handleCheckSchemaHealth();
    } catch (err: any) {
      setOneTimeToken('');
      setOneTimeDbUrl('');
      setAutoUpdateResult({
        success: false,
        message: err?.message || 'Automatic schema update failed.',
      });
    } finally {
      setRunningAutoUpdate(false);
    }
  };

  return (
    <AdminLayout
      title="Settings & Live Cloud Sync"
      actionButton={
        <button
          type="submit"
          form="settings-form"
          className="min-h-[38px] px-3.5 sm:px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-blue-600/25 whitespace-nowrap"
        >
          {saveSuccess && <Check className="w-3.5 h-3.5 text-white" />}
          <span>{saveSuccess ? 'Saved ✓' : 'Save Settings'}</span>
        </button>
      }
    >
      <div className="space-y-6 sm:space-y-8 max-w-4xl text-left">
        {/* Flash Message Banner */}
        {connectionNotice && (
          <div
            className={`p-4 rounded-2xl border text-xs flex items-start gap-3 shadow-sm ${
              connectionNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/40 text-red-800 dark:text-red-300'
            }`}
          >
            {connectionNotice.type === 'success' ? (
              <Check className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            )}
            <div className="space-y-1">
              <span className="font-bold block">
                {connectionNotice.type === 'success' ? 'Cloud Sync Status' : 'Attention Required'}
              </span>
              <p className="leading-relaxed">{connectionNotice.message}</p>
            </div>
          </div>
        )}

        {/* Quick Link Banner to Site Words, Menu & Section Order Editor */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-600/10 via-sky-500/5 to-transparent border border-blue-200 dark:border-blue-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-sky-300">
                Total CMS Control
              </span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Want to reorder homepage sections, rename navbar links, customize hero floating tools, or edit headings &amp; button labels on any page?
            </p>
          </div>
          <Link
            to="/admin/content"
            className="min-h-[40px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
          >
            <span>Open Site Words &amp; Order Editor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 1. Supabase Cloud Sync Center (The Core Fix) */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Live Supabase & Public Site Synchronization
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Connect your cloud database so any update made in this admin panel reflects everywhere in real-time.
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold self-start sm:self-auto ${
                isCloudConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCloudConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              <span>{isCloudConnected ? 'Cloud Active & Synced' : 'Local Storage Mode'}</span>
            </span>
          </div>

          {/* Connection inputs */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Server className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span>Supabase Project URL</span>
              </label>
              <input
                type="url"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://your-project-id.supabase.co"
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span>Supabase Anon / Public Key</span>
              </label>
              <input
                type="password"
                value={supabaseKey}
                onChange={(e) => setSupabaseKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                disabled={testingConnection || !supabaseUrl.trim() || !supabaseKey.trim()}
                onClick={handleConnectSupabase}
                className="min-h-[42px] px-4 sm:px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                {testingConnection ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                <span>{testingConnection ? 'Testing...' : 'Connect to Supabase'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopySqlSetup}
                className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl border border-slate-200 dark:border-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                title="Copies /supabase/migrations/20261028_master_security_repair.sql for Supabase SQL Editor"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Migration SQL Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Master SQL Migration</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyVerificationSql}
                className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl border border-slate-200 dark:border-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                title="Copies /supabase/migrations/verify_schema_and_policies.sql (Read-Only audit)"
              >
                {copiedVerificationSql ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Verification SQL Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Verification Script (Read-Only)</span>
                  </>
                )}
              </button>
            </div>

            {/* 6-Step Production Migration Checklist */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Production Database Migration Checklist (Safe &amp; Non-Destructive)
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  Order: 1 &rarr; 6
                </span>
              </div>
              <ol className="space-y-1.5 list-decimal list-inside text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">1. Backup First:</strong> Click <em>Export Backup JSON</em> below to preserve all current state before running any SQL.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">2. Inspect Existing Schema:</strong> Click <em>Copy Verification Script</em> &rarr; Paste into Supabase SQL Editor &rarr; Run to check current tables and columns.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">3. Run Master Migration:</strong> Click <em>Copy Master SQL Migration</em> &rarr; Paste into Supabase SQL Editor &rarr; Run. (100% idempotent, enables RLS, creates <code className="px-1 py-0.5 bg-black/5 dark:bg-black/30 rounded text-[10px]">public.is_admin()</code>, locks contact messages, secures storage).
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">4. Configure Server Secrets:</strong> Set <code className="px-1 py-0.5 bg-black/5 dark:bg-black/30 rounded text-[10px]">SUPABASE_SERVICE_ROLE_KEY</code> and <code className="px-1 py-0.5 bg-black/5 dark:bg-black/30 rounded text-[10px]">ADMIN_EMAIL=anya.24x7@gmail.com</code> in server env vars (never in client bundle).
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">5. Authorize Admin Account:</strong> Ensure an admin user with email <code className="px-1 py-0.5 bg-black/5 dark:bg-black/30 rounded text-[10px]">anya.24x7@gmail.com</code> exists in Supabase Authentication.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">6. Verify &amp; Deploy:</strong> Re-run the read-only verification script and click <em>Inspect Backend Tables</em> below to ensure all 11 tables are RLS-enabled and Realtime is active.
                </li>
              </ol>
            </div>

            {/* 1-Click Automatic Supabase Schema Updater & Public Sync */}
            <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-emerald-50/80 via-blue-50/50 to-transparent dark:from-emerald-950/30 dark:via-blue-950/20 dark:to-transparent border border-emerald-200 dark:border-emerald-800/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      1-Click Automatic Supabase Schema Updater &amp; Public Sync
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        schemaHealth?.autoUpdater?.autoModeAvailable
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
                      }`}
                    >
                      {schemaHealth?.autoUpdater?.autoModeAvailable
                        ? 'Server Auto-Updater Ready'
                        : 'Needs One-Time Credential or Env Var'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Automatically creates any missing Supabase tables (including <code className="font-mono">blog_posts</code> &amp; <code className="font-mono">extended_settings</code>), adds new columns when CMS features grow, repairs RLS policies, reloads PostgREST schema cache, and pushes updates live.
                  </p>
                </div>
              </div>

              {!schemaHealth?.autoUpdater?.autoModeAvailable && (
                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-[#121212]/90 border border-slate-200 dark:border-white/10 space-y-3">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Server env <code className="font-mono">SUPABASE_ACCESS_TOKEN</code> or <code className="font-mono">SUPABASE_DB_URL</code> is not set yet. To run the schema updater once right now without opening the SQL Editor, provide a one-time credential below (used in server memory for this single run and never stored in browser storage):
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoCredMode('token')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        autoCredMode === 'token'
                          ? 'bg-slate-900 dark:bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Supabase Access Token (sbp_...)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoCredMode('dbUrl')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        autoCredMode === 'dbUrl'
                          ? 'bg-slate-900 dark:bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Postgres Database URI
                    </button>
                  </div>

                  {autoCredMode === 'token' ? (
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                        One-Time Supabase Personal Access Token (Account &rarr; Access Tokens)
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={oneTimeToken}
                        onChange={(e) => setOneTimeToken(e.target.value)}
                        placeholder="sbp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-xl focus:border-emerald-500 focus:outline-none font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                        One-Time Postgres Direct URI (Database Settings &rarr; Connection string)
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={oneTimeDbUrl}
                        onChange={(e) => setOneTimeDbUrl(e.target.value)}
                        placeholder={`postgresql://postgres:PASSWORD@db.${schemaHealth?.autoUpdater?.projectRef || 'fkkrbhljgknkabanfagt'}.supabase.co:5432/postgres`}
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-xl focus:border-emerald-500 focus:outline-none font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pushAfterSchemaUpdate}
                    onChange={(e) => setPushAfterSchemaUpdate(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Push all current CMS data publicly right after creating tables</span>
                </label>

                <button
                  type="button"
                  disabled={
                    runningAutoUpdate ||
                    (!schemaHealth?.autoUpdater?.autoModeAvailable &&
                      !(autoCredMode === 'token' ? oneTimeToken.trim() : oneTimeDbUrl.trim()))
                  }
                  onClick={handleRunAutoSchemaUpdate}
                  className="w-full sm:w-auto min-h-[42px] px-4 sm:px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
                >
                  {runningAutoUpdate ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {runningAutoUpdate
                      ? 'Updating Supabase Schema...'
                      : 'Auto-Update Tables & Push All Publicly'}
                  </span>
                </button>
              </div>

              {autoUpdateResult && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    autoUpdateResult.success
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {autoUpdateResult.success ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="space-y-0.5">
                    <span className="font-bold block">
                      {autoUpdateResult.success
                        ? `Schema Updated${autoUpdateResult.method ? ` (${autoUpdateResult.method})` : ''}`
                        : 'Schema Auto-Update Error'}
                    </span>
                    <p className="leading-relaxed text-[11px]">{autoUpdateResult.message}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Live Schema & Backend Link Health Diagnostics */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Live Schema &amp; Backend Link Health Diagnostics
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Inspect remote Supabase tables, row counts, and <code className="font-mono">site_settings.extended_settings</code> readiness via authenticated server probe.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCheckSchemaHealth}
                  disabled={checkingHealth}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                  <span>{checkingHealth ? 'Checking Schema...' : 'Inspect Backend Tables'}</span>
                </button>
              </div>

              {schemaHealth && (
                <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  {schemaHealth.error ? (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{schemaHealth.error}</span>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10">
                          <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                            Endpoint URL
                          </span>
                          <span className="font-mono text-slate-900 dark:text-slate-100 truncate block mt-0.5">
                            {schemaHealth.supabaseUrl || supabaseUrl}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                              Server Write Auth Mode
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                              {schemaHealth.serviceRoleVerified
                                ? 'Service Role Key (Verified)'
                                : schemaHealth.serviceRoleKeyRole === 'anon'
                                ? 'Warning: Anon Key pasted as Service Role!'
                                : schemaHealth.serviceRoleKeyRole === 'invalid'
                                ? 'Warning: Invalid Service Role Key!'
                                : schemaHealth.isAdminRlsReady === false
                                ? 'Blocked: Needs Master SQL or Service Role'
                                : schemaHealth.apiEndpointReachable === false
                                ? 'Direct Client JWT (API 404)'
                                : 'Admin JWT Forwarded (RLS Ready)'}
                            </span>
                          </div>
                          {schemaHealth.serviceRoleVerified || (schemaHealth.isAdminRlsReady === true && schemaHealth.apiEndpointReachable !== false) ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : schemaHealth.serviceRoleKeyRole === 'anon' || schemaHealth.serviceRoleKeyRole === 'invalid' || schemaHealth.isAdminRlsReady === false ? (
                            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 flex items-center justify-between">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                              Extended Settings JSONB
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                              {schemaHealth.extendedSettingsColumnReady ? 'Ready in DB' : 'Needs Migration SQL'}
                            </span>
                          </div>
                          {schemaHealth.extendedSettingsColumnReady ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                        </div>
                      </div>

                      {(schemaHealth.apiEndpointReachable === false ||
                        (schemaHealth.serviceRoleVerified === false && schemaHealth.isAdminRlsReady === false)) && (
                        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-900 dark:text-rose-200 space-y-2">
                          <div className="flex items-center gap-2 font-bold">
                            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            <span>
                              {schemaHealth.apiEndpointReachable === false
                                ? 'Live Host Action Required: Serverless /api/* Routes Returned 404'
                                : 'Supabase RLS Migration Required for External Host Writes'}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed">
                            Writes work inside Google AI Studio because its dev server injects{' '}
                            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>. Outside AI Studio (Vercel / custom domain), your requests use your signed-in admin JWT
                            {schemaHealth.rlsDiagnosticError ? ` (${schemaHealth.rlsDiagnosticError})` : ''}. To fix both blog/settings saves and media uploads permanently:
                          </p>
                          <ol className="list-decimal list-inside text-[11px] space-y-1 leading-relaxed">
                            <li>
                              Click <strong>Copy Master SQL Migration</strong> below &rarr; open <strong>Supabase Dashboard &rarr; SQL Editor</strong> &rarr; paste &amp; click <strong>Run</strong> once (repairs <code className="font-mono">public.is_admin()</code>, table RLS, and <code className="font-mono">portfolio-media</code> storage policies).
                            </li>
                            <li>
                              Push the latest repo (<code className="font-mono">api/index.ts</code> + <code className="font-mono">vercel.json</code>) to GitHub/Vercel and add <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> &amp; <code className="font-mono">ADMIN_EMAIL=anya.24x7@gmail.com</code> in <strong>Vercel &rarr; Settings &rarr; Environment Variables</strong>, then redeploy.
                            </li>
                          </ol>
                        </div>
                      )}

                      {schemaHealth.tables && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                          {Object.entries(schemaHealth.tables).map(([tableName, info]) => (
                            <div
                              key={tableName}
                              className={`p-2.5 rounded-lg border text-[11px] ${
                                info.ok
                                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/40'
                                  : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {tableName}
                                </span>
                                {info.ok ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                ) : (
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 font-mono">
                                {info.ok ? `${info.count ?? 0} rows` : info.error || 'Missing/Blocked'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Embedded Master Backend Link SQL Viewer & Downloader */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#121212]">
              <div className="p-3.5 bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Master Backend Link &amp; Schema SQL
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setSqlViewerTab('migration');
                        setShowSqlViewer(true);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        sqlViewerTab === 'migration'
                          ? 'bg-white dark:bg-[#1e1e1e] text-blue-600 dark:text-sky-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Master Migration SQL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSqlViewerTab('verification');
                        setShowSqlViewer(true);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        sqlViewerTab === 'verification'
                          ? 'bg-white dark:bg-[#1e1e1e] text-blue-600 dark:text-sky-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Verification SQL
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      sqlViewerTab === 'migration' ? handleCopySqlSetup() : handleCopyVerificationSql()
                    }
                    className="min-h-[34px] px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>
                      {sqlViewerTab === 'migration'
                        ? copiedSql
                          ? 'Copied!'
                          : 'Copy'
                        : copiedVerificationSql
                        ? 'Copied!'
                        : 'Copy'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadSql(
                        sqlViewerTab === 'migration'
                          ? '20261213_complete_cms_repair.sql'
                          : 'verify_schema_and_policies.sql',
                        sqlViewerTab === 'migration' ? MASTER_MIGRATION_SQL : VERIFICATION_SQL
                      )
                    }
                    className="min-h-[34px] px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-800/40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download .sql</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSqlViewer((prev) => !prev)}
                    className="min-h-[34px] px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    {showSqlViewer ? 'Hide SQL' : 'Show SQL'}
                  </button>
                </div>
              </div>

              {showSqlViewer && (
                <div className="max-h-72 overflow-y-auto bg-slate-950 text-slate-200 p-4 font-mono text-[11px] leading-relaxed">
                  <pre className="whitespace-pre-wrap break-words">
                    {sqlViewerTab === 'migration' ? MASTER_MIGRATION_SQL : VERIFICATION_SQL}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Sync Action Buttons */}
          <div className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Data Synchronization Actions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Push all current projects, services, bio, and settings to Supabase so visitors on the live site see your newest changes instantly.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                disabled={syncingCloud || isLoading}
                onClick={handleRelinkAndSyncAll}
                className="w-full sm:w-auto min-h-[42px] px-4 sm:px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                title="Relink Supabase and synchronize all content, settings, and client inquiries"
              >
                {syncingCloud ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>Relink &amp; Sync All (Inquiries + Content)</span>
              </button>

              <button
                type="button"
                disabled={syncingCloud || isLoading}
                onClick={handlePushAll}
                className="w-full sm:w-auto min-h-[42px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {syncingCloud ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                <span>Push All Changes to Supabase</span>
              </button>

              <button
                type="button"
                disabled={syncingCloud || isLoading}
                onClick={handlePullAll}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl border border-slate-200 dark:border-white/10 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Pull from Cloud Database</span>
              </button>
            </div>
          </div>

          {/* AI Studio <-> Supabase Connection Checklist */}
          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 text-xs text-slate-700 dark:text-slate-300 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-blue-700 dark:text-sky-300">
              <Cloud className="w-4 h-4" />
              <span>AI Studio &amp; Production Environment Checklist</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              Add these environment variables / secrets in <strong>Vercel &rarr; Project Settings &rarr; Environment Variables</strong> and <strong>AI Studio Secrets</strong>, and run <code className="font-mono">20261213_complete_cms_repair.sql</code> once in your Supabase SQL Editor so public visitors &amp; admin edits sync globally across all devices:
            </p>
            <div className="font-mono text-[10px] space-y-1 bg-white/80 dark:bg-black/40 p-2.5 rounded-lg border border-blue-200/60 dark:border-white/10 overflow-x-auto">
              <p>VITE_SUPABASE_URL = {supabaseUrl || 'https://fkkrbhljgknkabanfagt.supabase.co'}</p>
              <p>VITE_SUPABASE_ANON_KEY = {supabaseKey ? '••••••••••••••••••••••••' : 'your-supabase-anon-key'}</p>
              <p>SUPABASE_SERVICE_ROLE_KEY = your-server-only-service-role-key (Server Secret)</p>
              <p>SUPABASE_ACCESS_TOKEN = sbp_... (Optional Server Secret — enables 1-click &amp; auto-heal schema migrations)</p>
              <p>SUPABASE_DB_URL = postgresql://postgres:...@db.{schemaHealth?.autoUpdater?.projectRef || 'fkkrbhljgknkabanfagt'}.supabase.co:5432/postgres (Alternative Server Secret)</p>
              <p>ADMIN_EMAIL = anya.24x7@gmail.com</p>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Also verify in <strong>Supabase Dashboard &rarr; Authentication &rarr; URL Configuration</strong> that your live domain &amp; AI Studio preview URL are added to <em>Redirect URLs</em>.
            </p>
          </div>
        </div>

        {/* Database Snapshot & State Backup (Manual Database Snapshot feature to back up current portfolio state to JSON file) */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <FileJson className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Manual Database Snapshot & Backup
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 border border-blue-200 dark:border-blue-800/40">
                  JSON Export
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Download a complete, offline JSON snapshot of your current portfolio state (projects, services, profile, skills, experience, media metadata, and settings) for disaster recovery and version backups.
              </p>
            </div>
          </div>

          {/* Snapshot Feedback Notices */}
          {snapshotSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <FileCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <p className="leading-relaxed font-medium">{snapshotSuccess}</p>
              </div>
              <button
                type="button"
                onClick={() => setSnapshotSuccess(null)}
                className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {snapshotError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-300 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <p className="leading-relaxed font-medium">{snapshotError}</p>
              </div>
              <button
                type="button"
                onClick={() => setSnapshotError(null)}
                className="text-rose-600 hover:text-rose-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Current State Content Summary Pills */}
          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 block">
              Entities Included in Snapshot
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5 tabular-nums">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {projects.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Projects</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {blogPosts.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Blog Posts</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {services.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Services</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {skills.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Skills</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {experience.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Experience</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {testimonials.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Testimonials</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {media.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Media Files</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center">
                <span className="text-xl font-mono font-bold text-slate-900 dark:text-white block">
                  {socialLinks.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Social Links</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadSnapshot}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Generating...' : 'Download JSON Snapshot'}</span>
            </button>

            <button
              type="button"
              onClick={handlePreviewSnapshot}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl border border-slate-200 dark:border-white/10 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-4 h-4" />
              <span>Preview Raw JSON</span>
            </button>

            {/* Hidden file input for restore */}
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,application/json"
              onChange={handleImportSnapshot}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl border border-slate-200 dark:border-white/10 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              title="Restore state from an earlier exported JSON snapshot"
            >
              <Upload className="w-4 h-4" />
              <span>Restore from Snapshot (.json)</span>
            </button>
          </div>
        </div>

        {/* JSON Snapshot Raw Preview Modal */}
        {showJsonPreview && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/15 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Database Snapshot Payload Preview
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(previewContent);
                      setCopiedPreview(true);
                      setTimeout(() => setCopiedPreview(false), 2000);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedPreview ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPreview ? 'Copied!' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowJsonPreview(false)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 overflow-y-auto flex-1 bg-slate-900 text-slate-100 font-mono text-xs rounded-b-xl">
                <pre className="whitespace-pre-wrap break-words">{previewContent}</pre>
              </div>
            </div>
          </div>
        )}

        {/* 2. Brand Logo & Favicon Customization Form */}
        <form id="settings-form" onSubmit={handleSubmit} className="space-y-6">
          {/* Motion & Theme Toggle Experience Settings */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                    Site Animation &amp; Dark/Light Toggle Style
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Customize motion feel across the whole site, pick how Dark/Light mode transitions, and choose the toggle button design. Changes preview instantly — click Save Settings to publish live.
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => toggleTheme(e, motionValues.themeToggleAnimation)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-sky-400 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Test {theme === 'dark' ? 'Light' : 'Dark'} Transition</span>
              </button>
            </div>

            {/* 1. Whole-site animation style */}
            <div className="space-y-2.5">
              <label className="text-[11px] uppercase tracking-wider font-bold text-slate-700 dark:text-slate-300 block">
                1. Whole-Site Animation Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {SITE_ANIMATION_OPTIONS.map((opt) => {
                  const active = motionValues.animationStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateMotionField('animation_style', opt.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        active
                          ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-500 dark:border-sky-400 text-blue-900 dark:text-sky-100'
                          : 'bg-slate-50/70 dark:bg-[#141416] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-blue-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold">{opt.label}</span>
                        <span className="text-[10px] font-mono opacity-70">{opt.durationLabel}</span>
                      </div>
                      <p className="text-[11px] leading-snug opacity-80">{opt.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Dark / Light mode toggle transition */}
            <div className="space-y-2.5">
              <label className="text-[11px] uppercase tracking-wider font-bold text-slate-700 dark:text-slate-300 block">
                2. Dark / Light Mode Toggle Animation
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {THEME_TOGGLE_ANIMATION_OPTIONS.map((opt) => {
                  const active = motionValues.themeToggleAnimation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        updateMotionField('theme_toggle_animation', opt.id);
                        toggleTheme(e, opt.id);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-500 dark:border-sky-400 text-blue-900 dark:text-sky-100'
                          : 'bg-slate-50/70 dark:bg-[#141416] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-blue-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] leading-snug opacity-80">{opt.description}</p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-400">
                Tip: Clicking any animation card switches theme immediately so you can feel it live.
              </p>
            </div>

            {/* 3. Toggle button visual options */}
            <div className="space-y-2.5">
              <label className="text-[11px] uppercase tracking-wider font-bold text-slate-700 dark:text-slate-300 block">
                3. Theme Toggle Button Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {THEME_TOGGLE_BUTTON_OPTIONS.map((opt) => {
                  const active = motionValues.themeToggleButtonStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateMotionField('theme_toggle_button_style', opt.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-500 dark:border-sky-400 text-blue-900 dark:text-sky-100'
                          : 'bg-slate-50/70 dark:bg-[#141416] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-blue-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] leading-snug opacity-80">{opt.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Logo & Monogram Options */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                    Brand Logo & Monogram Customization
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Upload your primary brand logo or customize the monogram initials displayed in the public header and admin dashboard.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Logo Upload */}
              <div className="space-y-4">
                <InlineImageUpload
                  label="Primary Site Logo"
                  description="Upload SVG, PNG, or WebP. Automatically resized and optimized for high-DPI displays."
                  value={formData.logo_url || ''}
                  onChange={(url) => setFormData({ ...formData, logo_url: url })}
                  maxDimension={600}
                  previewHeightClass="h-28"
                  placeholder="Upload logo directly or paste image URL"
                />

                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                    Fallback Monogram Initials / Text
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={formData.logo_text || ''}
                    onChange={(e) => setFormData({ ...formData, logo_text: e.target.value })}
                    placeholder="AS"
                    className="w-32 px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none uppercase font-bold text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-[10px] text-slate-400 block">
                    Displayed in circle when no logo photo is uploaded (default: "AS").
                  </span>
                </div>
              </div>

              {/* Live Preview Card */}
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Live Navigation Bar Preview
                </span>
                <div className="space-y-2.5 p-4 rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200 dark:border-white/10">
                  {/* Light theme preview */}
                  <div className="p-2.5 rounded-full bg-white border border-slate-200/90 shadow-xs flex items-center gap-3">
                    {formData.logo_url ? (
                      <img
                        src={formData.logo_url}
                        alt="Logo Preview"
                        className="w-8 h-8 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center font-bold text-xs">
                        {formData.logo_text || 'AS'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 truncate block">
                        {formData.fav_name || profile.name || 'Anil Shrestha'}
                      </span>
                      <span className="text-[9px] text-slate-500 uppercase tracking-wider block">
                        Light Mode Header
                      </span>
                    </div>
                  </div>

                  {/* Dark theme preview */}
                  <div className="p-2.5 rounded-full bg-[#18181b] border border-white/10 shadow-xs flex items-center gap-3">
                    {formData.logo_url ? (
                      <img
                        src={formData.logo_url}
                        alt="Logo Preview"
                        className="w-8 h-8 rounded-full object-cover border border-white/10"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-white text-[#111111] flex items-center justify-center font-bold text-xs">
                        {formData.logo_text || 'AS'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white truncate block">
                        {formData.fav_name || profile.name || 'Anil Shrestha'}
                      </span>
                      <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                        Dark Mode Header
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Favicon & Browser Tab Title Customization */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                  Favicon & Browser Tab Branding
                </h2>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Customize the browser tab icon and title displayed on bookmarks and visitor browser windows.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <InlineImageUpload
                  label="Favicon File"
                  description="Upload custom favicon (ICO, PNG, or SVG). Automatically applied to HTML head."
                  value={formData.fav_icon_url || ''}
                  onChange={(url) => setFormData({ ...formData, fav_icon_url: url })}
                  accept="image/x-icon,image/png,image/svg+xml,image/webp"
                  maxDimension={256}
                  previewHeightClass="h-20"
                  placeholder="Upload favicon or paste icon URL"
                />

                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                    Browser Tab Brand Name (Favicon / Title Name)
                  </label>
                  <input
                    type="text"
                    value={formData.fav_name || ''}
                    onChange={(e) => setFormData({ ...formData, fav_name: e.target.value })}
                    placeholder="Anil Shrestha Portfolio & CMS"
                    className="w-full min-h-[42px] px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-[10px] text-slate-400 block">
                    Used as the default browser tab title and OpenGraph site name.
                  </span>
                </div>
              </div>

              {/* Realistic Browser Tab Mockup Preview */}
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Browser Tab Live Simulation
                </span>
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="bg-slate-200 dark:bg-[#252526] rounded-t-lg p-1.5 flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <div className="ml-2 px-3 py-1 bg-white dark:bg-[#1e1e1e] rounded-t-md text-[11px] font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 max-w-[220px] truncate shadow-xs">
                      {formData.fav_icon_url ? (
                        <img
                          src={formData.fav_icon_url}
                          alt="Favicon"
                          className="w-3.5 h-3.5 shrink-0 object-contain"
                        />
                      ) : (
                        <div className="w-3.5 h-3.5 rounded bg-blue-600 text-[8px] text-white flex items-center justify-center font-bold shrink-0">
                          AS
                        </div>
                      )}
                      <span className="truncate">
                        {formData.fav_name || formData.site_name || 'Anil Shrestha Portfolio'}
                      </span>
                      <X className="w-3 h-3 text-slate-400 shrink-0 ml-auto" />
                    </div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#1e1e1e] rounded-b-lg border-t border-slate-200/50 dark:border-white/5 text-center text-[10px] text-slate-400">
                    Live browser tab icon and title update dynamically on save.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Per-Page Metadata Text & Metadata Photo Customization */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                    Per-Page Metadata & Social Share Photos (SEO)
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Customize the title, meta description text, and OpenGraph social share photo for every page individually.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 border border-blue-200 dark:border-blue-800/40 self-start sm:self-auto">
                8 Custom Routes
              </span>
            </div>

            {/* Page Tab Selector */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10 overflow-x-auto no-scrollbar">
              {[
                { path: '/', label: 'Home (/)', icon: Home },
                { path: '/work', label: 'Work & Projects', icon: Briefcase },
                { path: '/about', label: 'About Story', icon: User },
                { path: '/services', label: 'Services', icon: Layers },
                { path: '/skills', label: 'Skills & Tools', icon: Wrench },
                { path: '/arcade', label: 'Arcade & Date Converter', icon: Sparkles },
                { path: '/contact', label: 'Contact', icon: Mail },
                { path: '/resume', label: 'Resume / CV', icon: FileText },
              ].map((p) => {
                const Icon = p.icon;
                const isSelected = selectedPageMetaPath === p.path;
                const hasCustom = Boolean(
                  formData.page_meta?.[p.path]?.title ||
                    formData.page_meta?.[p.path]?.description ||
                    formData.page_meta?.[p.path]?.og_image
                );
                return (
                  <button
                    key={p.path}
                    type="button"
                    onClick={() => setSelectedPageMetaPath(p.path)}
                    className={`min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{p.label}</span>
                    {hasCustom && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Page Metadata Editor */}
            {(() => {
              const currentMeta = formData.page_meta?.[selectedPageMetaPath] || {};
              const pageDefaults: Record<string, { title: string; desc: string }> = {
                '/': {
                  title: 'Anil Shrestha — Graphic Designer & UI/UX Specialist | Pokhara, Nepal',
                  desc: 'Portfolio of Anil Shrestha, a multidisciplinary graphic designer and UI/UX specialist from Pokhara, Nepal crafting brand identities, mobile interfaces, and print collateral.',
                },
                '/work': {
                  title: 'Selected Works & Case Studies — Anil Shrestha Design',
                  desc: 'Explore selected graphic design, branding systems, mobile apps, and packaging case studies by Anil Shrestha.',
                },
                '/about': {
                  title: 'About Anil Shrestha — Creative Vision & Design Philosophy',
                  desc: 'Learn about Anil Shrestha, 3–5 years experienced graphic designer & UI/UX specialist based in Pokhara, Nepal.',
                },
                '/services': {
                  title: 'Design Capabilities & Creative Services — Anil Shrestha',
                  desc: 'Comprehensive design services including Brand Identity, UI/UX Mobile & Web, Print & Packaging, and Marketing Collateral.',
                },
                '/skills': {
                  title: 'Technical Proficiencies & Design Tools — Anil Shrestha',
                  desc: 'Mastered design tools and disciplines: Figma, Adobe Illustrator, Photoshop, InDesign, typography, layout, and UI systems.',
                },
                '/arcade': {
                  title: 'Interactive Designer Arcade & Tools — Anil Shrestha',
                  desc: 'Interactive designer arcade featuring Chrome Dino Runner with classic/minimal/retro/cyberpunk themes, Snake Game, Color Palette Generator, and Nepal BS Date Converter.',
                },
                '/contact': {
                  title: 'Contact & Project Inquiries — Anil Shrestha Design Studio',
                  desc: 'Get in touch with Anil Shrestha for freelance projects, full-time opportunities, branding consultations, and creative collaborations.',
                },
                '/resume': {
                  title: 'Professional Resume & Career Timeline — Anil Shrestha',
                  desc: 'View the complete professional curriculum vitae of Anil Shrestha, Lead Graphic Designer & UI/UX Specialist.',
                },
              };

              const activeDefault = pageDefaults[selectedPageMetaPath] || pageDefaults['/'];
              const activeTitle = currentMeta.title !== undefined ? currentMeta.title : activeDefault.title;
              const activeDesc = currentMeta.description !== undefined ? currentMeta.description : activeDefault.desc;
              const activeOgImage = currentMeta.og_image || '/src/assets/images/anil_portrait_1791182391937.jpg';

              const updateActiveMeta = (field: 'title' | 'description' | 'og_image', val: string) => {
                setFormData((prev) => ({
                  ...prev,
                  page_meta: {
                    ...(prev.page_meta || {}),
                    [selectedPageMetaPath]: {
                      ...(prev.page_meta?.[selectedPageMetaPath] || {}),
                      [field]: val,
                    },
                  },
                }));
              };

              return (
                <div className="space-y-6 pt-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Input Controls */}
                    <div className="space-y-4">
                      {/* Meta Title */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300">
                            Meta Page Title
                          </label>
                          <span className="text-[10px] font-mono text-slate-400">
                            {activeTitle.length} chars (opt. 50-60)
                          </span>
                        </div>
                        <input
                          type="text"
                          value={activeTitle}
                          onChange={(e) => updateActiveMeta('title', e.target.value)}
                          placeholder={activeDefault.title}
                          className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {/* Meta Description */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300">
                            Meta Description Text
                          </label>
                          <span className="text-[10px] font-mono text-slate-400">
                            {activeDesc.length} chars (opt. 120-160)
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={activeDesc}
                          onChange={(e) => updateActiveMeta('description', e.target.value)}
                          placeholder={activeDefault.desc}
                          className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100 resize-y"
                        />
                      </div>

                      {/* Reset to Default */}
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => {
                            const next = { ...(prev.page_meta || {}) };
                            delete next[selectedPageMetaPath];
                            return { ...prev, page_meta: next };
                          });
                        }}
                        className="text-[11px] text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 underline cursor-pointer"
                      >
                        Reset this page to default SEO settings
                      </button>
                    </div>

                    {/* Metadata Photo (OG Image) with direct Inline Upload */}
                    <div className="space-y-4">
                      <InlineImageUpload
                        label={`Metadata Photo for "${selectedPageMetaPath}"`}
                        description="Social media preview image (Facebook, Twitter cards, LinkedIn, WhatsApp). Automatically compressed for fast loading."
                        value={currentMeta.og_image || ''}
                        onChange={(url) => updateActiveMeta('og_image', url)}
                        maxDimension={1200}
                        previewHeightClass="h-32"
                        placeholder="Upload social preview photo directly or paste image URL"
                      />
                    </div>
                  </div>

                  {/* Live Google Search & Social Card Simulation */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {/* Google SERP Preview */}
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 space-y-1.5">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
                        Google Search Snippet Preview
                      </span>
                      <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                        https://anilshrestha11.com.np{selectedPageMetaPath === '/' ? '' : selectedPageMetaPath}
                      </div>
                      <div className="text-sm font-semibold text-blue-700 dark:text-sky-400 hover:underline cursor-pointer line-clamp-1">
                        {activeTitle}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {activeDesc}
                      </div>
                    </div>

                    {/* Social Share Card Preview */}
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 space-y-2">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
                        Social Share Card (Twitter / LinkedIn / WhatsApp)
                      </span>
                      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121212]">
                        <div className="aspect-[1.91/1] w-full bg-slate-200 dark:bg-black/50 overflow-hidden">
                          <img
                            src={activeOgImage}
                            alt="Social Share"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        </div>
                        <div className="p-2.5 space-y-1">
                          <span className="text-[10px] font-mono uppercase text-slate-400 block truncate">
                            anilshrestha11.com.np
                          </span>
                          <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                            {activeTitle}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            {activeDesc}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Site Identity & Email Notifications */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3">
              <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                Site Identity & Notifications
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Site Name
                </label>
                <input
                  type="text"
                  value={formData.site_name}
                  onChange={(e) => setFormData({ ...formData, site_name: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Notification / Inquiries Email
                </label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2 pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={formData.allow_indexing}
                    onChange={(e) =>
                      setFormData({ ...formData, allow_indexing: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Permit Search Engine Indexing (Google, Bing, robots.txt allow)
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Inquiry Delivery Channels (Gmail & WhatsApp) */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                    Contact Inquiry Delivery Channels (Gmail & WhatsApp)
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Enable client options on the Contact page to transmit project inquiries directly to your Gmail inbox and WhatsApp chat in addition to saving in the database.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Gmail Channel Option */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-rose-500" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Gmail Direct Transmission
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={formData.enable_gmail_inquiry !== false}
                      onChange={(e) =>
                        setFormData({ ...formData, enable_gmail_inquiry: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-white/10 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Allows visitors on /contact to transmit their project brief pre-formatted directly via Google Gmail Web compose & email clients.
                </p>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-400 block">
                    Recipient Gmail / Target Email
                  </label>
                  <input
                    type="email"
                    value={formData.gmail_inquiry_email || formData.contact_email || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, gmail_inquiry_email: e.target.value })
                    }
                    placeholder="inquiry@anilshrestha11.com.np"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* WhatsApp Channel Option */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SocialIcon platform="whatsapp" className="w-4 h-4 text-[#25D366]" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      WhatsApp Inquiry Delivery
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={formData.enable_whatsapp_inquiry !== false}
                      onChange={(e) =>
                        setFormData({ ...formData, enable_whatsapp_inquiry: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-white/10 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Adds the &ldquo;Send to WhatsApp &amp; Admin&rdquo; button to the public contact form. Saves the inquiry to Admin panel and opens WhatsApp in one click.
                </p>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-400 block">
                    WhatsApp Destination (wa.me Link, Username, or Phone Number)
                  </label>
                  <input
                    type="text"
                    value={formData.whatsapp_target || formData.whatsapp_number || 'https://wa.me/anilstha.pkr'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData({
                        ...formData,
                        whatsapp_target: val,
                        whatsapp_number: val,
                      });
                    }}
                    placeholder="https://wa.me/anilstha.pkr, anilstha.pkr, or +977 9841234567"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none text-slate-900 dark:text-slate-100 font-mono"
                  />
                  {/* Live Resolved Link Preview & Test Button */}
                  {(() => {
                    const testUrl = resolveWhatsAppUrl(
                      formData.whatsapp_target || formData.whatsapp_number,
                      'Hello Anil, this is a test inquiry message from Admin panel settings.'
                    );
                    return (
                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate max-w-[200px] sm:max-w-[240px] font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                          {resolveWhatsAppUrl(formData.whatsapp_target || formData.whatsapp_number)}
                        </span>
                        <a
                          href={testUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[30px] px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 font-semibold inline-flex items-center gap-1 hover:underline shrink-0 text-[10px]"
                        >
                          <span>Test Link</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Analytics & Search Console Integration */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 shadow-xs">
            <div className="border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
                  Google Analytics 4 & Search Console
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Google Analytics 4 Measurement ID
                </label>
                <input
                  type="text"
                  value={formData.ga_id || ''}
                  onChange={(e) => setFormData({ ...formData, ga_id: e.target.value })}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full min-h-[42px] px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
                  Google Search Console Verification Token
                </label>
                <input
                  type="text"
                  value={formData.google_site_verification || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, google_site_verification: e.target.value })
                  }
                  placeholder="google-site-verification token"
                  className="w-full min-h-[42px] px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl focus:border-blue-500 focus:outline-none font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {saveSuccess && <Check className="w-3.5 h-3.5 text-white" />}
              <span>{saveSuccess ? 'All Settings Saved!' : 'Save All Settings'}</span>
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
};
