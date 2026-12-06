import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import {
  X,
  FileText,
  Upload,
  Send,
  Loader2,
  IndianRupee,
  MapPin,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function isPdfFile(file) {
  if (!file) return false;
  if (file.type === 'application/pdf' || file.type === 'application/x-pdf') return true;
  return String(file.name || '').toLowerCase().endsWith('.pdf');
}

export default function StudentApplyModal({ job, user, onClose, onSubmitted }) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const savedResumeUrl = user?.resumeUrl || user?.studentProfile?.codingProfiles?.resumeUrl || '';
  const savedResumeFileName = user?.resumeFileName || 'Resume.pdf';

  const [coverNote, setCoverNote] = useState('');
  const [attachProfileResume, setAttachProfileResume] = useState(Boolean(savedResumeUrl));
  const [customPdfFile, setCustomPdfFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!job) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [job, submitting, onClose]);

  if (!job) return null;

  const empName =
    job.employer?.employerProfile?.companyName || job.employer?.name || t('overview.verifiedEmployer', 'Verified Employer');

  const handleSelectPdf = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isPdfFile(file)) {
      setErrorMsg(t('studentEco.onlyPdfErr', 'Only PDF (.pdf) resume files are allowed.'));
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setErrorMsg(t('studentEco.maxSizeErr', 'Resume PDF must be 5 MB or smaller.'));
      return;
    }
    setCustomPdfFile(file);
    setAttachProfileResume(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);

    try {
      let res;
      if (customPdfFile) {
        const formData = new FormData();
        formData.append('jobId', job._id);
        if (coverNote.trim()) formData.append('coverNote', coverNote.trim());
        formData.append('resume', customPdfFile);
        res = await API.post('/applications', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await API.post('/applications', {
          jobId: job._id,
          coverNote: coverNote.trim(),
          attachProfileResume: Boolean(savedResumeUrl && attachProfileResume),
        });
      }

      if (res.data?.success) {
        onSubmitted?.(job._id, res.data.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || t('studentEco.submitFail', 'Failed to submit application.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={() => !submitting && onClose?.()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100%-1.5rem)] max-w-lg max-h-[88dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl my-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-4 bg-[#F8FAFC]">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 truncate">
              {t('workerEco.applyForTitle', { title: job.title || job.requiredSkill, defaultValue: 'Apply for {{title}}' })}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{empName}</span>
              <span>•</span>
              <span className="inline-flex items-center font-bold text-[#15803D]">
                <IndianRupee className="h-3.5 w-3.5" />
                {job.dailyWage?.toLocaleString('en-IN')}{t('common.perDay', '/day')}
              </span>
              {job.locationLabel && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="h-3 w-3 text-[#16A34A]" />
                    {job.locationLabel}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 shrink-0"
            aria-label={t('workerEco.closeApplyModal', 'Close apply modal')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('studentEco.coverNoteLabel', 'Short Intro / Note for Employer (Optional)')}
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder={t('studentEco.coverNotePlaceholder', 'Mention relevant coursework, projects, or availability...')}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <FileText className="h-3.5 w-3.5 text-rose-600" />
                {t('studentEco.resumeAttachmentTitle', 'Resume Attachment (PDF)')}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleSelectPdf}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
              >
                <Upload className="h-3 w-3" />
                <span>{savedResumeUrl ? t('studentEco.uploadDifferentPdf', 'Upload different PDF') : t('studentEco.uploadPdf5Mb', 'Upload PDF (max 5MB)')}</span>
              </button>
            </div>

            {customPdfFile ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">{customPdfFile.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomPdfFile(null);
                    if (savedResumeUrl) setAttachProfileResume(true);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-slate-400 hover:text-rose-600 shrink-0"
                  aria-label={t('studentEco.removeAttachedPdf', 'Remove attached PDF')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : savedResumeUrl ? (
              <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachProfileResume}
                  onChange={(e) => setAttachProfileResume(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span className="min-w-0 truncate font-medium">
                  {t('studentEco.attachSavedResume', 'Attach my saved resume')} (<strong className="text-slate-900">{savedResumeFileName}</strong>)
                </span>
              </label>
            ) : (
              <p className="text-xs text-slate-500">
                {t('studentEco.noSavedResumeHint', 'No saved resume yet. You can upload a 1-page PDF (max 5MB) above or apply without one.')}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => !submitting && onClose?.()}
              disabled={submitting}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('common.submitting', 'Submitting…')}</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>{t('workerEco.submitApplication', 'Submit Application')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
