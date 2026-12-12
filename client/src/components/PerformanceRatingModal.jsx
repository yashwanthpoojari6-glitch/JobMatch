import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import ModalPortal from './ModalPortal';
import { Star, Loader2, X, ShieldAlert } from 'lucide-react';

const WORKER_TAGS = [
  'punctual',
  'quality_work',
  'good_communication',
  'professional',
  'fast_learner',
];

const EMPLOYER_TAGS = [
  'on_time_pay',
  'clear_instructions',
  'respectful',
  'safe_workplace',
];

function PerformanceRatingModalContent({ target, onClose, onSubmitted, onNotify }) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const isRatingEmployer = target.revieweeRole === 'employer';
  const availableTags = isRatingEmployer ? EMPLOYER_TAGS : WORKER_TAGS;
  const activeStars = hoverRating || rating;

  const toggleTag = (tagKey) => {
    setSelectedTags((prev) =>
      prev.includes(tagKey) ? prev.filter((k) => k !== tagKey) : [...prev, tagKey]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErr('');
    try {
      const res = await API.post('/reviews', {
        revieweeId: target.revieweeId,
        applicationId: target.applicationId || null,
        shiftId: target.shiftId || null,
        rating,
        tags: selectedTags,
        comment: comment.trim(),
      });
      if (res.data?.success) {
        onNotify?.('success', t('ratings.successToast', 'Thank you! Your rating has been published.'));
        onSubmitted?.(res.data.review, res.data.stats);
        onClose?.();
      }
    } catch (error) {
      const code = error.response?.data?.code;
      const msg =
        code === 'RETALIATION_LOCK'
          ? t(
              'ratings.retaliationLockErr',
              'Ratings under 4 stars are temporarily paused while a safety report or payment dispute is under Admin review.'
            )
          : error.response?.data?.message || 'Failed to submit rating.';
      setErr(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal onClose={() => !submitting && onClose?.()}>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
        onClick={() => !submitting && onClose?.()}
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-2xl text-left"
        >
          <div className="shrink-0 flex items-start justify-between gap-2 border-b border-slate-100 px-4 sm:px-6 py-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isRatingEmployer
                  ? t('ratings.modalTitleEmployer', 'Rate Employer Experience')
                  : t('ratings.modalTitleWorker', 'Rate Worker / Student Performance')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t('ratings.modalSub', {
                  name: target.revieweeName || t('common.member', 'Member'),
                  defaultValue: `Share honest feedback for ${target.revieweeName || 'Member'} based on this completed engagement.`,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close', 'Close')}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 text-center space-y-2">
          <span className="block text-xs font-bold text-slate-700">
            {t('ratings.selectStarsLabel', 'Overall Rating (1–5 Stars)')}
          </span>
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3, 4, 5].map((starVal) => (
              <button
                key={starVal}
                type="button"
                onMouseEnter={() => setHoverRating(starVal)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setRating(starVal)}
                className="p-1 transition-transform hover:scale-110"
              >
                <Star
                  className={`h-7 w-7 ${
                    starVal <= activeStars
                      ? 'fill-amber-400 text-amber-500'
                      : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
          </div>
          <p className="text-xs font-extrabold text-amber-700">
            {t(`ratings.starLabels.${activeStars}`, String(activeStars))}
          </p>
        </div>

        <div>
          <span className="block text-xs font-bold text-slate-700 mb-1.5">
            {t('ratings.highlightsLabel', 'Quick Highlights (Optional)')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {availableTags.map((tagKey) => {
              const active = selectedTags.includes(tagKey);
              return (
                <button
                  key={tagKey}
                  type="button"
                  onClick={() => toggleTag(tagKey)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t(`ratings.tags.${tagKey}`, tagKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold text-slate-700">
              {t('ratings.commentLabel', 'Written Feedback (Optional)')}
            </label>
            <span className="text-[10px] text-slate-400">{comment.length}/300</span>
          </div>
          <textarea
            rows={2}
            maxLength={300}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('ratings.commentPlaceholder', 'Share helpful context (e.g. arrived on time, clean finish, paid promptly)...')}
            className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs sm:text-sm outline-none focus:border-emerald-600"
          />
        </div>

        {err && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{err}</span>
          </div>
        )}
          </div>

        <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-slate-100 bg-white">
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {submitting
                ? t('ratings.submitting', 'Submitting Rating...')
                : t('ratings.submitBtn', 'Submit 5-Star Rating')}
            </span>
          </button>
        </div>
        </form>
      </div>
    </ModalPortal>
  );
}

export default function PerformanceRatingModal({ target, onClose, onSubmitted, onNotify }) {
  if (!target) return null;
  const modalKey = `${target.revieweeId}_${target.applicationId || target.shiftId}`;
  return (
    <PerformanceRatingModalContent
      key={modalKey}
      target={target}
      onClose={onClose}
      onSubmitted={onSubmitted}
      onNotify={onNotify}
    />
  );
}
