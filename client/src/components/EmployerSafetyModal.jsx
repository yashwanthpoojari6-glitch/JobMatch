import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Star,
  X,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import API from '../api/axios';
import ModalPortal from './ModalPortal';

export default function EmployerSafetyModal(props) {
  const { isOpen, employerId, jobId, shiftId } = props;
  if (!isOpen || !employerId) return null;
  const key = `${employerId}-${jobId || ''}-${shiftId || ''}`;
  return <EmployerSafetyModalInner key={key} {...props} />;
}

function EmployerSafetyModalInner({
  employerId,
  employerName,
  jobId = null,
  shiftId = null,
  onClose,
  onSubmitted,
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(5);
  const [safeEnvironment, setSafeEnvironment] = useState(true);
  const [respectfulBehavior, setRespectfulBehavior] = useState(true);
  const [onTimePayment, setOnTimePayment] = useState(true);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await API.post('/safety/employer-review', {
        employerId,
        jobId,
        shiftId,
        rating,
        safeEnvironment,
        respectfulBehavior,
        onTimePayment,
        comment: comment.trim(),
      });
      if (res.data?.success) {
        onSubmitted?.(res.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || t('offer.actionFailedErr', 'Could not submit safety rating.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const toggles = [
    {
      key: 'safeEnvironment',
      label: t('safety.safeEnvironmentToggle', 'Safe Environment'),
      val: safeEnvironment,
      toggle: () => setSafeEnvironment((v) => !v),
    },
    {
      key: 'respectfulBehavior',
      label: t('safety.respectfulBehaviorToggle', 'Respectful Behavior'),
      val: respectfulBehavior,
      toggle: () => setRespectfulBehavior((v) => !v),
    },
    {
      key: 'onTimePayment',
      label: t('safety.onTimePaymentToggle', 'On-Time Payment'),
      val: onTimePayment,
      toggle: () => setOnTimePayment((v) => !v),
    },
  ];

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
          <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-4 sm:px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                <span>{t('safety.rateModalTitle', 'Rate Employer Safety')}</span>
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {t('safety.rateModalSub', {
                  employer: employerName || t('overview.verifiedEmployer', 'Verified Employer'),
                  defaultValue: `Share confidential feedback on workplace safety, respect & timely pay for ${employerName || 'Employer'}.`,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => !submitting && onClose?.()}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 shrink-0"
              aria-label={t('common.close', 'Close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-2">
              {t('safety.ratingStarsLabel', 'Overall Safety Rating (1–5 Stars)')}
            </span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1.5 rounded-xl border border-slate-200 hover:border-amber-300 bg-white transition"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {toggles.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.toggle}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  item.val
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.val && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('safety.safetyCommentLabel', 'Safety Note (Optional)')}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t(
                'safety.safetyCommentPlaceholder',
                'Share anything helpful for fellow workers (e.g. safe entrance, paid promptly)...'
              )}
              className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>
            </div>

            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-100 bg-white">
              <button
                type="button"
                onClick={() => !submitting && onClose?.()}
                disabled={submitting}
                className="min-h-[42px] sm:min-h-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                <span>{t('safety.submitSafetyRating', 'Submit Safety Rating')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
