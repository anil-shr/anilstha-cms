import React, { useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useData } from '../../context/DataContext';
import { MediaItem } from '../../types/database';
import {
  Upload,
  Copy,
  Trash2,
  Check,
  AlertCircle,
  FileText,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { optimizeImageFile } from '../../lib/imageOptimizer';

export const MediaLibraryPage: React.FC = () => {
  const { media, deleteMediaItem, uploadMediaFile } = useData();

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<MediaItem | null>(null);

  // Allowed MIME types and extensions
  const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/x-png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml',
    'image/heic',
    'image/heif',
    'application/pdf',
  ];

  const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg', '.heic', '.heif', '.pdf'];

  const processFiles = async (files: FileList | File[]) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!files || files.length === 0) return;

    setUploading(true);
    let uploadedCount = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const rawFile = files[i];

        // File size limit: 10MB
        if (rawFile.size > 10 * 1024 * 1024) {
          setUploadError(`File "${rawFile.name}" exceeds the maximum 10MB limit.`);
          continue;
        }

        // Extension validation
        const dotIdx = rawFile.name.lastIndexOf('.');
        const ext = dotIdx >= 0 ? rawFile.name.slice(dotIdx).toLowerCase() : '';
        const mime = (rawFile.type || '').toLowerCase().trim();
        const hasValidExt = ALLOWED_EXTENSIONS.includes(ext);
        const hasValidMime = Boolean(mime && mime !== 'application/octet-stream' && ALLOWED_MIME_TYPES.includes(mime));

        if (ext && !hasValidExt && !hasValidMime) {
          setUploadError(
            `File extension "${ext || 'unknown'}" is not permitted. Allowed: JPEG, PNG, WEBP, AVIF, GIF, SVG, PDF.`
          );
          continue;
        }
        if (!ext && !hasValidMime) {
          setUploadError(
            `File "${rawFile.name}" is missing a recognized image/PDF format.`
          );
          continue;
        }

        let fileToUpload = rawFile;
        const isHeic = ext === '.heic' || ext === '.heif' || mime === 'image/heic' || mime === 'image/heif';
        const isOptimizableRaster =
          isHeic ||
          (rawFile.size > 2.2 * 1024 * 1024 &&
            mime !== 'image/svg+xml' &&
            mime !== 'image/gif' &&
            mime !== 'application/pdf' &&
            ext !== '.svg' &&
            ext !== '.gif' &&
            ext !== '.pdf');

        if (isOptimizableRaster) {
          try {
            const optimized = await optimizeImageFile(rawFile, { maxDimension: 2048, quality: 0.84 });
            fileToUpload = optimized.file;
          } catch {
            if (isHeic) {
              setUploadError(`HEIC/HEIF photo "${rawFile.name}" could not be converted in this browser. Please export as JPG/PNG/WebP.`);
              continue;
            }
          }
        }

        const res = await uploadMediaFile(fileToUpload);
        if (res.success) {
          uploadedCount += 1;
        } else if (res.error) {
          setUploadError(res.error);
        }
      }
      if (uploadedCount > 0) {
        setUploadSuccess(
          `Uploaded ${uploadedCount} ${uploadedCount === 1 ? 'file' : 'files'} to Supabase Storage.`
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await processFiles(files);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      await processFiles(files);
    }
  };

  const handleCopyUrl = (item: MediaItem) => {
    navigator.clipboard.writeText(item.url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <AdminLayout title="Media Library">
      <div className="space-y-6 text-left">
        {/* Upload Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`bg-white dark:bg-[#1e1e1e] border-2 border-dashed rounded-2xl p-5 sm:p-8 text-center space-y-4 transition-colors shadow-xs ${
            isDragging
              ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
              : 'border-slate-200 dark:border-white/10 hover:border-blue-500'
          }`}
        >
          <Upload className="w-8 h-8 text-blue-600 dark:text-sky-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-xs uppercase font-bold text-slate-900 dark:text-white">
              Select or Drop Media Assets to Upload
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Permitted formats: JPEG, PNG, WEBP, AVIF, GIF, SVG, PDF. Maximum size: 10MB.
            </p>
          </div>

          <label
            className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-600/25 transition-all cursor-pointer ${
              uploading ? 'opacity-60 cursor-not-allowed' : ''
            }`}
          >
            {uploading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading to Supabase...</span>
              </>
            ) : (
              <span>Browse Storage</span>
            )}
            <input
              type="file"
              multiple
              disabled={uploading}
              accept="image/*,application/pdf,.avif,.heic,.heif"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {uploadSuccess && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>{uploadSuccess}</span>
          </div>
        )}

        {uploadError && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Media Grid */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
            <h2 className="text-xs uppercase tracking-wider font-bold text-slate-900 dark:text-white">
              Uploaded Library Assets (<span className="tabular-nums">{media.length}</span>)
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Bucket: portfolio-media
            </span>
          </div>

          {media.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No media files uploaded yet. Upload images above to insert into case studies.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 pt-2">
              {media.map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-xl flex flex-col justify-between overflow-hidden group shadow-xs"
                >
                  {/* Thumbnail */}
                  <div className="h-40 bg-slate-100 dark:bg-black/50 overflow-hidden flex items-center justify-center relative">
                    {item.mime_type.startsWith('image/') ? (
                      <img
                        src={item.url}
                        alt={item.alt_text || item.filename}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-500 gap-1">
                        <FileText className="w-8 h-8" />
                        <span className="text-[10px] uppercase font-mono">PDF Document</span>
                      </div>
                    )}
                  </div>

                  {/* Metadata & Actions */}
                  <div className="p-3 space-y-2 text-[11px]">
                    <p className="font-bold text-slate-900 dark:text-white truncate" title={item.filename}>
                      {item.filename}
                    </p>
                    <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
                      <span>{formatFileSize(item.file_size)}</span>
                      <span>{item.dimensions || 'N/A'}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(item)}
                        className="min-h-[34px] px-2 text-blue-600 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg flex items-center gap-1.5 cursor-pointer font-medium"
                        title="Copy asset URL"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-600 font-semibold">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10"
                          title="Open asset"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmItem(item)}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="Delete asset"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 text-left"
        >
          <div className="bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 max-w-sm w-full max-h-[92dvh] overflow-y-auto space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900 dark:text-white">
              Delete Media Asset?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{deleteConfirmItem.filename}</strong>? Any projects referencing this URL will no longer be able to load this image.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await deleteMediaItem(deleteConfirmItem.id);
                  if (ok) setDeleteConfirmItem(null);
                }}
                className="min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
              >
                Delete Asset
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
