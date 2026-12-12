import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import ModalPortal from './ModalPortal';
import { AlertTriangle, IndianRupee, Loader2, X } from 'lucide-react';

function PaymentDisputeModalContent({ target, onClose, onSubmitted, onNotify }) {
  const { t } = useTranslation();
  const [expectedAmount, setExpectedAmount] = useState(
    target?.expectedAmount ? String(target.expectedAmount) : ''
  );
  const [workerNote, setWorkerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmt = Number(expectedAmount);
    if (!Number.isFinite(numAmt) || numAmt < 1) {
      setErr(t('dispute.submitErr', 'Could not submit wage dispute.'));
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      const res = await API.post('/disputes', {
        applicationId: target.applicationId || null,
        shiftId: target.shiftId || null,
        expectedAmount: Math.round(numAmt),
        workerNote: workerNote.trim(),
      });
      if (res.data?.success) {
        onNotify?.('success', t('dispute.submittedToast', 'Wage dispute submitted. Employer & Admins have been notified.'));
        onSubmitted?.(res.data.dispute);
        onClose?.();
      }
    } catch (error) {
      const msg = error.response?.data?.message || t('dispute.submitErr', 'Could not submit wage dispute.');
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
          className="relative w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-rose-200/80 bg-white shadow-2xl text-left"
        >
          <div className="shrink-0 flex items-start justify-between gap-2 border-b border-slate-100 px-4 sm:px-6 py-4">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {t('dispute.modalTitle', 'Report Unpaid Salary / Wage Dispute')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t('dispute.modalSub', 'Admins will notify the employer to upload verified payment proof.')}
                </p>
              </div>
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

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {t('dispute.jobTitleLabel', 'Job / Shift')}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
            {target.jobTitle}
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t('dispute.expectedAmountLabel', 'Expected Unpaid Amount (₹)')}
          </label>
          <div className="relative">
            <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="number"
              min="1"
              required
              value={expectedAmount}
              onChange={(e) => setExpectedAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold text-slate-700">
              {t('dispute.noteLabel', 'Describe What Happened')}
            </label>
            <span className="text-[10px] text-slate-400">{workerNote.length}/500</span>
          </div>
          <textarea
            rows={3}
            maxLength={500}
            value={workerNote}
            onChange={(e) => setWorkerNote(e.target.value)}
            placeholder={t('dispute.notePlaceholder', 'e.g. Completed 2 days of work on site, payment not received yet...')}
            className="w-full resize-none rounded-xl border border-slate-200 p-3 text-xs sm:text-sm text-slate-800 outline-none focus:border-emerald-600"
          />
        </div>

        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {err}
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {submitting
                ? t('dispute.submitting', 'Submitting Dispute...')
                : t('dispute.submitBtn', 'Submit Wage Dispute')}
            </span>
          </button>
        </div>
        </form>
      </div>
    </ModalPortal>
  );
}

export default function PaymentDisputeModal({ target, onClose, onSubmitted, onNotify }) {
  if (!target) return null;
  const modalKey = `${target.applicationId || target.shiftId || target.jobTitle}`;
  return (
    <PaymentDisputeModalContent
      key={modalKey}
      target={target}
      onClose={onClose}
      onSubmitted={onSubmitted}
      onNotify={onNotify}
    />
  );
}
