import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, ShieldAlert, Loader2, X } from 'lucide-react';
import API from '../api/axios';

const CANCEL_REASONS = [
  { key: 'unsafe_location', labelKey: 'safety.reasons.unsafe_location', fallback: 'Unsafe Location' },
  { key: 'uncomfortable_behavior', labelKey: 'safety.reasons.uncomfortable_behavior', fallback: 'Uncomfortable Behavior' },
  { key: 'misleading_job', labelKey: 'safety.reasons.misleading_job', fallback: 'Misleading Job Details' },
  { key: 'harassment', labelKey: 'safety.reasons.harassment', fallback: 'Harassment' },
  { key: 'other', labelKey: 'safety.reasons.other', fallback: 'Other' },
];

function SafetyCancelModalInner({ target, onClose, onCancelled }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('unsafe_location');
  const [details, setDetails] = useState('');
  const [blockEmployer, setBlockEmployer] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await API.post('/safety/cancel-shift', {
        applicationId: target?.applicationId || null,
        shiftId: target?.shiftId || null,
        reason,
        details: details.trim(),
        blockEmployer,
      });
      if (res.data?.success) {
        onCancelled?.(res.data);
        onClose?.();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel shift safely right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-100 px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900">
                {t('safety.cancel.modalTitle', 'Zero-Penalty Safety Cancel')}
              </h3>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {target?.jobTitle || 'Shift'} • {target?.employerName || 'Employer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Zero-Penalty Reassurance Pill */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold text-[#15803D]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A] shrink-0" />
            <span>
              {t('safety.cancel.zeroPenaltyBadge', 'Zero Penalty: Your Reliability Score is 100% protected.')}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              {t('safety.cancel.selectReasonLabel', 'Why are you cancelling this shift?')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CANCEL_REASONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setReason(opt.key)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    reason === opt.key
                      ? 'border-rose-500 bg-rose-50 text-rose-800 shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t(opt.labelKey, opt.fallback)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('safety.cancel.detailsLabel', 'Additional Details (Optional)')}
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t(
                'safety.cancel.detailsPlaceholder',
                'Share anything helpful for our Admin safety team (never shown to the employer)...'
              )}
              className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-600"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={blockEmployer}
              onChange={(e) => setBlockEmployer(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>{t('safety.cancel.blockEmployerLabel', 'Block this employer from messaging me')}</span>
          </label>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold text-white shadow-xs disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              <span>
                {submitting
                  ? t('safety.cancel.cancelling', 'Cancelling Safely...')
                  : t('safety.cancel.confirmBtn', 'Cancel Shift Safely')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SafetyCancelModal({ isOpen, target, onClose, onCancelled }) {
  if (!isOpen || !target) return null;
  return (
    <SafetyCancelModalInner
      key={`${target.applicationId || target.shiftId || 'cancel'}`}
      target={target}
      onClose={onClose}
      onCancelled={onCancelled}
    />
  );
}
