import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { resolveMediaUrl } from '../utils/mediaUrl';
import EmptyState from './EmptyState';
import {
  FileText,
  Upload,
  ExternalLink,
  RefreshCw,
  Trash2,
  Loader2,
  AlertCircle,
} from 'lucide-react';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function isPdfFile(file) {
  if (!file) return false;
  if (file.type === 'application/pdf' || file.type === 'application/x-pdf') return true;
  return String(file.name || '').toLowerCase().endsWith('.pdf');
}

function formatUpdatedDate(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function StudentResumeCard({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resumeUrl = user?.resumeUrl || user?.studentProfile?.codingProfiles?.resumeUrl || '';
  const resumeFileName = user?.resumeFileName || 'Resume.pdf';
  const resumeUpdatedAt = user?.resumeUpdatedAt || null;

  const handleUploadFile = async (file) => {
    setErrorMsg('');
    if (!file) return;

    if (!isPdfFile(file)) {
      setErrorMsg(t('studentEco.invalidPdfErr', 'Please select a valid PDF (.pdf) file.'));
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setErrorMsg(t('studentEco.maxSizeErr', 'Resume PDF must be 5 MB or smaller.'));
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    setUploading(true);
    try {
      const res = await API.post('/students/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        } else if (updateUser) {
          updateUser((prev) => ({
            ...prev,
            resumeUrl: res.data.resumeUrl,
            resumeFileName: res.data.resumeFileName,
            resumeUpdatedAt: res.data.resumeUpdatedAt,
          }));
        }
        onNotify?.('success', res.data.message || t('studentEco.uploadSuccess', 'Resume uploaded successfully!'));
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('studentEco.uploadFail', 'Failed to upload PDF resume.');
      setErrorMsg(msg);
      onNotify?.('error', msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleUploadFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (uploading || removing) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) handleUploadFile(file);
  };

  const handleRemove = async () => {
    if (removing || uploading) return;
    const confirmed = window.confirm(t('studentEco.confirmRemove', 'Remove your saved PDF resume from your JobMatch profile?'));
    if (!confirmed) return;

    setErrorMsg('');
    setRemoving(true);
    try {
      const res = await API.delete('/students/resume');
      if (res.data?.success) {
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        } else if (updateUser) {
          updateUser((prev) => ({
            ...prev,
            resumeUrl: '',
            resumeFileName: '',
            resumeUpdatedAt: null,
          }));
        }
        onNotify?.('success', res.data.message || t('studentEco.removedMsg', 'Resume removed.'));
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('studentEco.removeFail', 'Failed to remove resume.');
      setErrorMsg(msg);
      onNotify?.('error', msg);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-2xl border bg-white p-5 shadow-2xs transition ${
        dragging ? 'border-emerald-500 bg-emerald-50/30' : 'border-slate-200'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-200/80 text-rose-600">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">{t('studentEco.resumeTitle', 'Resume / CV (PDF)')}</h2>
            <p className="text-xs text-slate-500">
              {t('studentEco.resumeSubtitle', 'Attached in one tap when applying to fresher roles & internships')}
            </p>
          </div>
        </div>

        {resumeUrl && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {t('studentEco.readyToAttach', 'Ready to Attach')}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!resumeUrl ? (
        <div className="mt-3">
          {uploading ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
              <p className="mt-2.5 text-xs font-semibold text-slate-700">
                {t('studentEco.uploadingPdf', 'Uploading your PDF resume…')}
              </p>
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title={t('studentEco.emptyTitle', 'Add your Resume (PDF)')}
              description={t('studentEco.emptyDesc', 'Upload a 1-page PDF (max 5MB) so employers can review your profile faster.')}
              actionLabel={t('studentEco.emptyCta', 'Upload PDF Resume')}
              onAction={() => fileInputRef.current?.click()}
              compact
              className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40"
            />
          )}
        </div>
      ) : (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 sm:p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-rose-600 shadow-2xs">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate" title={resumeFileName}>
                {resumeFileName}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {resumeUpdatedAt
                  ? t('studentEco.updatedOn', { date: formatUpdatedDate(resumeUpdatedAt), defaultValue: 'Updated {{date}}' })
                  : t('studentEco.pdfUploaded', 'PDF Resume uploaded')}
                {' • '}{t('studentEco.dragDropReplace', 'Drag & drop here to replace')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
            <a
              href={resolveMediaUrl(resumeUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t('studentEco.viewPdf', 'View PDF')}</span>
            </a>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || removing}
              className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>{uploading ? t('studentEco.uploading', 'Uploading…') : t('studentEco.replace', 'Replace')}</span>
            </button>

            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading || removing}
              className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-3 py-2 text-xs font-semibold text-slate-600 transition disabled:opacity-60"
            >
              {removing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>{removing ? t('studentEco.removing', 'Removing…') : t('studentEco.remove', 'Remove')}</span>
            </button>
          </div>
        </div>
      )}

      {!resumeUrl && !uploading && (
        <p className="mt-2.5 text-[11px] text-slate-400 flex items-center justify-center gap-1">
          <Upload className="h-3 w-3" />
          <span>{t('studentEco.dragDropFooter', 'Supports drag & drop PDF upload • Strictly 5 MB max')}</span>
        </p>
      )}
    </div>
  );
}
