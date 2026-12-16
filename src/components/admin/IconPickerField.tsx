import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Upload,
  Globe,
  Sparkles,
  Link2,
  X,
  Loader2,
  Check,
  Palette,
  AlertCircle,
} from 'lucide-react';
import { BUILTIN_ICON_ITEMS, DynamicIcon, isCustomIconRef } from '../common/DynamicIcon';

export interface IconPickerFieldProps {
  label?: string;
  iconValue?: string;
  customIconUrl?: string;
  onChange: (next: { icon: string; customIconUrl?: string }) => void;
  onUploadFile?: (file: File) => Promise<string>;
  defaultSearchQuery?: string;
  allowClearCustom?: boolean;
}

const ICONIFY_QUICK_CATEGORIES = [
  { label: 'UI & Design', query: 'design layout pen' },
  { label: 'Tech & Brands', query: 'logos figma react' },
  { label: 'Games & Arcade', query: 'gamepad arcade trophy' },
  { label: 'Tools & Dev', query: 'code wrench terminal' },
  { label: 'Web & Social', query: 'globe share social' },
];

export const IconPickerField: React.FC<IconPickerFieldProps> = ({
  label = 'Icon & Symbol',
  iconValue = 'sparkles',
  customIconUrl,
  onChange,
  onUploadFile,
  defaultSearchQuery = 'design',
  allowClearCustom = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'builtin' | 'online' | 'custom'>('builtin');
  const [builtinFilter, setBuiltinFilter] = useState('');

  // Online Iconify search state
  const [onlineQuery, setOnlineQuery] = useState(defaultSearchQuery);
  const [onlineResults, setOnlineResults] = useState<string[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [iconifyMode, setIconifyMode] = useState<'mono' | 'color'>('mono');

  // Custom URL / Upload state
  const [customUrlInput, setCustomUrlInput] = useState(customIconUrl || '');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setCustomUrlInput(customIconUrl || (isCustomIconRef(iconValue) ? iconValue : ''));
  }, [customIconUrl, iconValue]);

  const filteredBuiltin = useMemo(() => {
    const q = builtinFilter.trim().toLowerCase();
    if (!q) return BUILTIN_ICON_ITEMS;
    return BUILTIN_ICON_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.tags.toLowerCase().includes(q)
    );
  }, [builtinFilter]);

  const fetchIconifyIcons = async (q: string) => {
    const cleanQ = q.trim();
    if (!cleanQ) return;
    setOnlineLoading(true);
    setOnlineError(null);
    try {
      const res = await fetch(
        `https://api.iconify.design/search?query=${encodeURIComponent(cleanQ)}&limit=48`
      );
      if (!res.ok) {
        throw new Error(`Icon library responded with status ${res.status}`);
      }
      const data = await res.json();
      const icons: string[] = Array.isArray(data?.icons) ? data.icons : [];
      setOnlineResults(icons);
    } catch (err: any) {
      setOnlineError(
        err?.message || 'Unable to reach online icon catalog. Check internet connection or paste a custom URL.'
      );
    } finally {
      setOnlineLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'online' && onlineResults.length === 0 && !onlineLoading) {
      fetchIconifyIcons(onlineQuery || 'design');
    }
  }, [isOpen, activeTab]);

  const handleSelectBuiltin = (key: string) => {
    onChange({ icon: key, customIconUrl: undefined });
    setIsOpen(false);
  };

  const handleSelectIconify = (fullName: string) => {
    const [prefix, ...rest] = fullName.split(':');
    const name = rest.join(':');
    if (!prefix || !name) return;
    const ref =
      iconifyMode === 'mono'
        ? `iconify:mono:${prefix}:${name}`
        : `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`;
    onChange({ icon: iconValue || 'sparkles', customIconUrl: ref });
    setIsOpen(false);
  };

  const handleApplyCustomUrl = () => {
    const clean = customUrlInput.trim();
    if (!clean) return;
    if (
      !clean.startsWith('https://') &&
      !clean.startsWith('http://') &&
      !clean.startsWith('/') &&
      !clean.startsWith('data:image/') &&
      !clean.startsWith('iconify:')
    ) {
      setUploadError('Enter a valid https://, http://, /, or data:image/ URL.');
      return;
    }
    setUploadError(null);
    onChange({ icon: iconValue || 'sparkles', customIconUrl: clean });
    setIsOpen(false);
  };

  const handleFileChange = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      if (onUploadFile) {
        const uploadedUrl = await onUploadFile(file);
        setCustomUrlInput(uploadedUrl);
        onChange({ icon: iconValue || 'sparkles', customIconUrl: uploadedUrl });
        setIsOpen(false);
      } else {
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });
        setCustomUrlInput(dataUrl);
        onChange({ icon: iconValue || 'sparkles', customIconUrl: dataUrl });
        setIsOpen(false);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Icon upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const hasCustom = Boolean((customIconUrl || '').trim() || isCustomIconRef(iconValue));
  const currentSourceLabel = (customIconUrl || '').startsWith('iconify:')
    ? 'Online Iconify (Theme Adaptive)'
    : (customIconUrl || '').includes('api.iconify.design')
    ? 'Online Iconify SVG'
    : customIconUrl
    ? 'Custom Image / URL'
    : `Built-in (${iconValue || 'sparkles'})`;

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-300 block">
          {label}
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10">
        <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#1e1e22] border border-slate-200 dark:border-white/10 flex items-center justify-center text-blue-600 dark:text-sky-400 shrink-0 overflow-hidden p-1.5">
          <DynamicIcon
            icon={iconValue}
            customIconUrl={customIconUrl}
            className="w-6 h-6"
            alt="Selected icon"
          />
        </div>

        <div className="flex-1 min-w-[140px]">
          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {currentSourceLabel}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Pick built-in, browse online library, or upload custom SVG/PNG
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Choose / Browse</span>
          </button>

          {allowClearCustom && hasCustom && (
            <button
              type="button"
              onClick={() => {
                setCustomUrlInput('');
                onChange({
                  icon: isCustomIconRef(iconValue) ? 'sparkles' : iconValue || 'sparkles',
                  customIconUrl: undefined,
                });
              }}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              title="Reset to built-in icon"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose or browse icon"
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#1a1a1d] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] text-left"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-white/10">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Icon Library &amp; Custom Uploader</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Built-in studio icons, 200,000+ online Iconify vector icons, or custom SVG/image files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Close icon picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 dark:border-white/10 px-4 pt-2 gap-1 bg-slate-50 dark:bg-[#141416]">
              {[
                { id: 'builtin', label: 'Built-in Presets', Icon: Palette },
                { id: 'online', label: 'Browse Online Library', Icon: Globe },
                { id: 'custom', label: 'Custom URL / Upload', Icon: Upload },
              ].map((tab) => {
                const TabIcon = tab.Icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`min-h-[38px] px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-600 text-blue-600 dark:text-sky-400 bg-white dark:bg-[#1a1a1d]'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeTab === 'builtin' && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={builtinFilter}
                      onChange={(e) => setBuiltinFilter(e.target.value)}
                      placeholder="Filter built-in icons (e.g. gamepad, palette, code, print)..."
                      className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {filteredBuiltin.map((item) => {
                      const ItemIcon = item.Icon;
                      const selected = !hasCustom && (iconValue || '').toLowerCase() === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSelectBuiltin(item.key)}
                          className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer min-h-[72px] ${
                            selected
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#141416] text-slate-700 dark:text-slate-300 hover:border-blue-400'
                          }`}
                        >
                          <ItemIcon className="w-5 h-5" />
                          <span className="text-[10px] font-medium truncate w-full">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'online' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={onlineQuery}
                        onChange={(e) => setOnlineQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            fetchIconifyIcons(onlineQuery);
                          }
                        }}
                        placeholder="Search 200k+ online icons (figma, controller, camera, palette, snake...)"
                        className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchIconifyIcons(onlineQuery)}
                      disabled={onlineLoading}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {onlineLoading ? 'Searching...' : 'Search Library'}
                    </button>
                  </div>

                  {/* Quick Category Chips + Color Mode */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {ICONIFY_QUICK_CATEGORIES.map((cat) => (
                        <button
                          key={cat.label}
                          type="button"
                          onClick={() => {
                            setOnlineQuery(cat.query);
                            fetchIconifyIcons(cat.query);
                          }}
                          className="min-h-[28px] px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-sky-400 border border-slate-200 dark:border-white/10 cursor-pointer"
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setIconifyMode('mono')}
                        className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                          iconifyMode === 'mono'
                            ? 'bg-white dark:bg-[#1e1e22] text-blue-600 dark:text-sky-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Theme Tint
                      </button>
                      <button
                        type="button"
                        onClick={() => setIconifyMode('color')}
                        className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                          iconifyMode === 'color'
                            ? 'bg-white dark:bg-[#1e1e22] text-blue-600 dark:text-sky-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Original Color
                      </button>
                    </div>
                  </div>

                  {onlineError && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{onlineError}</span>
                    </div>
                  )}

                  {onlineLoading ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Fetching icons from Iconify...</span>
                    </div>
                  ) : onlineResults.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      No matching icons found. Try another keyword like &quot;figma&quot;, &quot;brush&quot;, or &quot;arcade&quot;.
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {onlineResults.map((fullName) => {
                        const [prefix, ...rest] = fullName.split(':');
                        const name = rest.join(':');
                        const svgUrl = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`;
                        const expectedMonoRef = `iconify:mono:${prefix}:${name}`;
                        const isSelected = customIconUrl === expectedMonoRef || customIconUrl === svgUrl;
                        return (
                          <button
                            key={fullName}
                            type="button"
                            onClick={() => handleSelectIconify(fullName)}
                            title={fullName}
                            className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 min-h-[72px] cursor-pointer transition-colors ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#141416] hover:border-blue-400'
                            }`}
                          >
                            {iconifyMode === 'mono' ? (
                              <span
                                className="w-6 h-6 bg-slate-800 dark:bg-slate-200 inline-block"
                                style={{
                                  WebkitMaskImage: `url("${svgUrl}")`,
                                  maskImage: `url("${svgUrl}")`,
                                  WebkitMaskRepeat: 'no-repeat',
                                  maskRepeat: 'no-repeat',
                                  WebkitMaskPosition: 'center',
                                  maskPosition: 'center',
                                  WebkitMaskSize: 'contain',
                                  maskSize: 'contain',
                                }}
                              />
                            ) : (
                              <img
                                src={svgUrl}
                                alt={name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-6 h-6 object-contain"
                              />
                            )}
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate w-full text-center">
                              {name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'custom' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#121214] border border-slate-200 dark:border-white/10 space-y-3">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                      <span>Paste External Icon URL (SVG, PNG, WebP)</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={customUrlInput}
                        onChange={(e) => {
                          setCustomUrlInput(e.target.value);
                          setUploadError(null);
                        }}
                        placeholder="https://cdn.example.com/icon.svg"
                        className="flex-1 min-h-[40px] px-3 py-2 text-xs font-mono bg-white dark:bg-[#1a1a1d] border border-slate-200 dark:border-white/10 rounded-lg focus:border-blue-500 focus:outline-none text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCustomUrl}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Use This URL</span>
                      </button>
                    </div>
                    {customUrlInput.trim() && (
                      <div className="flex items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300">
                        <span>Live Preview:</span>
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center p-1">
                          <DynamicIcon customIconUrl={customUrlInput.trim()} className="w-5 h-5" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/50 dark:bg-white/[0.02] space-y-2 text-center">
                    <label className="cursor-pointer inline-flex flex-col items-center gap-2 py-2 px-4">
                      <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-sky-400 flex items-center justify-center">
                        {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                      </div>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {uploading ? 'Uploading custom icon...' : 'Upload Custom SVG, PNG, or WebP Icon'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Transparent SVG or square PNG recommended
                      </span>
                      <input
                        type="file"
                        accept="image/*,.svg"
                        className="hidden"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileChange(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {uploadError && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-700 dark:text-rose-300">
                      {uploadError}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
