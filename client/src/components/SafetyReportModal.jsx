import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldAlert,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import API from '../api/axios';
import ModalPortal from './ModalPortal';

const REASON_KEYS = ['harassment', 'unsafe_location', 'wage_theft', 'fake_listing', 'other'];

export default function SafetyReportModal(props) {
  const { isOpen, reportedUserId } = props;
  if (!isOpen || !reportedUserId) return null;
  const key = `${reportedUserId}-${props.jobId || ''}-${props.shiftId || ''}`;
  return <SafetyReportModalInner key={key} {...props} />;
}

function SafetyReportModalInner({
  reportedUserId,
  reportedUserName,
  jobId = null,
  shiftId = null,
  onClose,
  onSubmitted,
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('harassment');
  const [details, setDetails] = useState('');
  const [blockUser, setBlockUser] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await API.post('/safety/report', {
        reportedUserId,
        jobId,
        shiftId,
        reason,
        details: details.trim(),
        blockUser,
      });
      if (res.data?.success) {
        onSubmitted?.(res.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || t('offer.actionFailedErr', 'Could not submit safety report.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal onClose={() => !submitting && onClose?.()}>
      <div
        onClick={() => !submitting && onClose?.()}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-rose-50/70 px-4 sm:px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4.5 w-4.5 text-rose-600 shrink-0" />
                <span>{t('safety.reportModalTitle', 'Report Unsafe Behavior or Harassment')}</span>
              </h2>
              {reportedUserName && (
                <p className="mt-0.5 text-xs font-semibold text-slate-700 truncate">
                  {reportedUserName}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500 leading-snug">
                {t(
                  'safety.reportModalSub',
                  'Protected report — Admins are notified immediately and retaliation is blocked.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => !submitting && onClose?.()}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 shrink-0 cursor-pointer"
              aria-label={t('common.close', 'Close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-2">
                  {t('safety.selectReasonLabel', 'Reason for Report')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {REASON_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReason(key)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        reason === key
                          ? 'border-rose-600 bg-rose-50 text-rose-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {t(`safety.reasons.${key}`, key)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('safety.reportDetailsLabel', 'Describe What Happened (Optional)')}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={t(
                    'safety.reportDetailsPlaceholder',
                    'Add helpful dates, behavior, or location safety details...'
                  )}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-rose-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={blockUser}
                  onChange={(e) => setBlockUser(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>{t('safety.blockUserCheckbox', 'Block this user from messaging me')}</span>
              </label>
            </div>

            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-white">
              <button
                type="button"
                onClick={() => !submitting && onClose?.()}
                disabled={submitting}
                className="min-h-[42px] sm:min-h-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                <span>{t('safety.submitReportBtn', 'Submit Protected Report')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
