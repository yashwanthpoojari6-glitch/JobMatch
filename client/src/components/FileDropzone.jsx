import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UploadCloud, FileText, X, RefreshCw, Loader2, AlertCircle } from 'lucide-react';
import { handleMediaImgError } from '../utils/mediaUrl';

const EXT_TO_MIME = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.gif': ['image/gif'],
  '.pdf': ['application/pdf'],
  '.mp4': ['video/mp4'],
  '.webm': ['video/webm'],
  '.mov': ['video/quicktime'],
};

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function isAcceptedFile(file, accept) {
  if (!accept || !accept.trim()) return true;
  const tokens = accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();

  return tokens.some((token) => {
    if (token === '*/*') return true;
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1);
      return fileType.startsWith(prefix);
    }
    if (token.startsWith('.')) {
      if (fileName.endsWith(token)) return true;
      const mappedMimes = EXT_TO_MIME[token];
      return mappedMimes ? mappedMimes.includes(fileType) : false;
    }
    return fileType === token;
  });
}

function looksLikePdf(file, url, existingIsPdf) {
  if (existingIsPdf) return true;
  if (file) {
    return (
      file.type === 'application/pdf' ||
      (file.name || '').toLowerCase().endsWith('.pdf')
    );
  }
  if (url) {
    return /\.pdf($|\?)/i.test(url);
  }
  return false;
}

function looksLikeImage(file, url, existingIsPdf) {
  if (looksLikePdf(file, url, existingIsPdf)) return false;
  if (file) {
    return (
      (file.type || '').startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name || '')
    );
  }
  return Boolean(url);
}

/**
 * Reusable drag-and-drop + click-to-browse file upload dropzone.
 */
export default function FileDropzone({
  file = null,
  previewUrl = '',
  onFileSelect,
  onRemove,
  onError,
  accept = '.pdf,.png,.jpg,.jpeg,.webp',
  maxSizeMB = 5,
  label = '',
  hint = '',
  uploading = false,
  disabled = false,
  compact = false,
  existingFileName = '',
  existingIsPdf = false,
  className = '',
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const inputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const localPreviewRef = useRef('');

  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [localPreview, setLocalPreview] = useState('');

  useEffect(() => {
    return () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current);
        localPreviewRef.current = '';
      }
    };
  }, []);

  const revokeLocalPreview = () => {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = '';
    }
    setLocalPreview('');
  };

  const processSelectedFile = (selectedFile) => {
    if (!selectedFile || disabled || uploading) return;

    if (!isAcceptedFile(selectedFile, accept)) {
      const msg = t(
        'fileUpload.invalidType',
        'Unsupported file format. Please choose a valid file.'
      );
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    if (maxSizeMB && selectedFile.size > maxSizeMB * 1024 * 1024) {
      const msg = t(
        'fileUpload.fileTooLarge',
        'File is too large. Maximum allowed size is {{max}} MB.',
        { max: maxSizeMB }
      );
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    setErrorMsg('');
    revokeLocalPreview();

    if ((selectedFile.type || '').startsWith('image/')) {
      const objUrl = URL.createObjectURL(selectedFile);
      localPreviewRef.current = objUrl;
      setLocalPreview(objUrl);
    }

    onFileSelect?.(selectedFile);
  };

  const handleInputChange = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (selected) processSelectedFile(selected);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (disabled || uploading) return;
    setErrorMsg('');
    revokeLocalPreview();
    if (inputRef.current) inputRef.current.value = '';
    onFileSelect?.(null);
    onRemove?.();
  };

  const handleBrowseClick = (e) => {
    e.stopPropagation();
    if (disabled || uploading) return;
    inputRef.current?.click();
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || uploading) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !uploading && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (disabled || uploading) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) processSelectedFile(droppedFile);
  };

  const effectivePreview = previewUrl || localPreview;
  const hasSelection = Boolean(file || effectivePreview || existingFileName);
  const isPdf = looksLikePdf(file, effectivePreview, existingIsPdf);
  const isImage = looksLikeImage(file, effectivePreview, existingIsPdf);
  const displayName =
    file?.name ||
    existingFileName ||
    (isPdf ? 'document.pdf' : t('fileUpload.browseFiles', 'Browse Files'));
  const displaySize = file ? formatFileSize(file.size) : '';

  return (
    <div className={`w-full min-w-0 ${className}`}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          {label}
        </label>
      ) : null}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled || uploading}
        onChange={handleInputChange}
        className="sr-only"
      />

      <div
        role="button"
        tabIndex={disabled || uploading ? -1 : 0}
        onClick={() => {
          if (!disabled && !uploading) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && !uploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative w-full min-w-0 rounded-2xl border-2 border-dashed transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
          compact ? 'min-h-[88px] p-3' : 'min-h-[112px] p-4'
        } ${
          disabled || uploading
            ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-75'
            : isDragging
              ? 'cursor-copy border-emerald-500 bg-emerald-50/90'
              : hasSelection
                ? 'cursor-pointer border-emerald-300 bg-emerald-50/35 hover:border-emerald-400'
                : 'cursor-pointer border-slate-300 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/30'
        }`}
      >
        {uploading ? (
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t('fileUpload.uploading', 'Uploading...')}</span>
          </div>
        ) : null}

        {isDragging ? (
          <div className="flex flex-col items-center justify-center py-2 text-center">
            <UploadCloud className="h-7 w-7 text-emerald-600" />
            <p className="mt-1.5 text-sm font-semibold text-emerald-800">
              {t('fileUpload.dropHere', 'Drop file here')}
            </p>
          </div>
        ) : hasSelection ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              {isImage && effectivePreview ? (
                <img
                  src={effectivePreview}
                  alt={displayName}
                  onError={(e) => handleMediaImgError(e)}
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-600">
                  <FileText className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-semibold text-slate-800"
                  title={displayName}
                >
                  {displayName}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {displaySize ? `${displaySize} • ` : ''}
                  {hint ||
                    t('fileUpload.maxSizeHint', 'Max {{max}} MB', {
                      max: maxSizeMB,
                    })}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBrowseClick}
                disabled={disabled || uploading}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('fileUpload.replaceFile', 'Replace')}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={disabled || uploading}
                aria-label={t('fileUpload.removeFile', 'Remove file')}
                title={t('fileUpload.removeFile', 'Remove file')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                <span className="sm:hidden">
                  {t('fileUpload.removeFile', 'Remove file')}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-700 sm:text-sm">
              {t('fileUpload.dragAndDrop', 'Drag & drop a file here')}{' '}
              <span className="font-normal text-slate-500">
                {t('fileUpload.or', 'or')}
              </span>{' '}
              <span className="text-emerald-700 underline decoration-emerald-400 underline-offset-2">
                {t('fileUpload.browseFiles', 'Browse Files')}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {hint ||
                t('fileUpload.maxSizeHint', 'Max {{max}} MB', {
                  max: maxSizeMB,
                })}
            </p>
          </div>
        )}
      </div>

      {errorMsg ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      ) : null}
    </div>
  );
}
