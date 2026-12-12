import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ModalPortal from './ModalPortal';
import { Star, X, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';

function StarRow({ label, value, onChange }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
      <span className="text-xs font-bold text-slate-800">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= (hovered || value);
          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              onClick={() => onChange(star)}
              aria-label={`${label}: ${star} stars`}
              className="p-0.5 transition-transform hover:scale-125 focus:outline-none"
            >
              <Star
                className={`h-5 w-5 transition-colors ${active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                  }`}
              />
            </button>
          );
        })}
        <span className="ml-1.5 text-xs font-extrabold text-slate-700 w-6 text-right">
          {value > 0 ? `${value}.0` : '—'}
        </span>
      </div>
    </div>
  );
}

/**
 * ShiftRatingModal — Mutual 2-Way Verified Shift Rating Modal
 * mode: 'rateWorker' (Punctuality + Work Skill) | 'rateEmployer' (Timely Payment + Safe Work Site)
 */
export default function ShiftRatingModal({
  isOpen,
  onClose,
  mode = 'rateWorker',
  targetName = '',
  shiftTitle = '',
  onSubmit,
}) {
  if (!isOpen) return null;

  return (
    <ShiftRatingForm
      key={`${mode}-${targetName}-${shiftTitle}`}
      onClose={onClose}
      mode={mode}
      targetName={targetName}
      shiftTitle={shiftTitle}
      onSubmit={onSubmit}
    />
  );
}

function ShiftRatingForm({ onClose, mode, targetName, shiftTitle, onSubmit }) {
  const { t } = useTranslation();
  const [score1, setScore1] = useState(5);
  const [score2, setScore2] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isWorkerTarget = mode === 'rateWorker';
  const label1 = isWorkerTarget
    ? t('trustProof.punctuality', 'Punctuality')
    : t('trustProof.timelyPayment', 'Timely Payment');
  const label2 = isWorkerTarget
    ? t('trustProof.workSkill', 'Work Skill / Quality')
    : t('trustProof.safeSite', 'Safe Work Site');

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (score1 < 1 || score2 < 1) {
      setError('Please select a 1–5 star rating for both criteria.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = isWorkerTarget
        ? { punctuality: score1, skill: score2, comment: comment.trim() }
        : { timelyPayment: score1, safeSite: score2, comment: comment.trim() };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to submit rating.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal onClose={() => !submitting && onClose?.()}>
      <div
        className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        onClick={() => !submitting && onClose?.()}
      >
        <div
          className="relative w-full max-w-md max-h-[90dvh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-bento-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#10B981] via-[#16A34A] to-[#22C55E]" />

          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200/80 text-[#16A34A]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  {isWorkerTarget
                    ? t('trustProof.rateWorker', 'Rate Worker')
                    : t('trustProof.rateEmployer', 'Rate Payment & Safety')}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  {targetName}{shiftTitle ? ` • ${shiftTitle}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="p-5 space-y-3.5">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <StarRow label={label1} value={score1} onChange={setScore1} />
            <StarRow label={label2} value={score2} onChange={setScore2} />

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Optional Note
                </label>
                <span className="text-[10.5px] text-slate-400">{comment.length}/240</span>
              </div>
              <textarea
                rows={3}
                maxLength={240}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  isWorkerTarget
                    ? 'e.g. Arrived on time, clean electrical finish...'
                    : 'e.g. Paid full daily wage on time, safe site...'
                }
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#16A34A]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-5 py-2 text-xs font-bold shadow-xs transition disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t('trustProof.submitRating', 'Submit Rating')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
