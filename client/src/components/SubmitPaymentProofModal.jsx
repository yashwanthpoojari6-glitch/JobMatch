import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { Receipt, IndianRupee, Upload, Loader2, X } from 'lucide-react';

const PAYMENT_METHODS = ['upi', 'bank_transfer', 'cash', 'other'];

function SubmitPaymentProofModalContent({ dispute, onClose, onSubmitted, onNotify }) {
  const { t } = useTranslation();
  const [paymentMethod, setPaymentMethod] = useState(
    dispute?.employerProof?.paymentMethod || 'upi'
  );
  const [transactionId, setTransactionId] = useState(
    dispute?.employerProof?.transactionId || ''
  );
  const [paidAmount, setPaidAmount] = useState(
    dispute?.employerProof?.paidAmount
      ? String(dispute.employerProof.paidAmount)
      : dispute?.expectedAmount
        ? String(dispute.expectedAmount)
        : ''
  );
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState(dispute?.employerProof?.note || '');
  const [proofFile, setProofFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(
    dispute?.employerProof?.proofImageUrl ? resolveMediaUrl(dispute.employerProof.proofImageUrl) : ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const hasCashNote = paymentMethod === 'cash' && note.trim().length >= 4;
    if (!transactionId.trim() && !proofFile && !previewUrl && !hasCashNote) {
      setErr(
        t(
          'dispute.proofError',
          'Please provide a Transaction ID, receipt image, or clear cash note.'
        )
      );
      return;
    }

    setSubmitting(true);
    setErr('');
    try {
      const formData = new FormData();
      formData.append('paymentMethod', paymentMethod);
      formData.append('transactionId', transactionId.trim());
      if (paidAmount !== '') formData.append('paidAmount', paidAmount);
      if (paidAt) formData.append('paidAt', paidAt);
      formData.append('note', note.trim());
      if (proofFile) {
        formData.append('proofImage', proofFile);
      }

      const res = await API.patch(`/disputes/${dispute._id}/submit-proof`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        onNotify?.('success', t('dispute.proofSuccessToast', 'Payment proof sent to Admin for verification!'));
        onSubmitted?.(res.data.dispute);
        onClose?.();
      }
    } catch (error) {
      setErr(error.response?.data?.message || t('dispute.proofError', 'Please provide a Transaction ID, receipt image, or clear cash note.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100%-0.5rem)] max-w-lg max-h-[88dvh] overflow-y-auto rounded-2xl border border-slate-200/85 bg-white p-4 sm:p-6 shadow-2xl space-y-4 text-left"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Receipt className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {t('dispute.proofModalTitle', 'Submit Payment Proof')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t('dispute.proofModalSub', 'Upload a UPI/bank receipt or enter transaction details for Admin verification.')}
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

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-slate-900">{dispute.jobTitle}</p>
            <p className="text-[11px] text-slate-500">
              {dispute.workerId?.name || t('dispute.workerLabel', 'Worker / Student')}
            </p>
          </div>
          <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-bold text-rose-700">
            {t('dispute.claimedLabel', 'Claimed')}: ₹{Number(dispute.expectedAmount || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {t('dispute.methodLabel', 'Payment Method')}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  paymentMethod === m
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t(`dispute.methods.${m}`, m)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t('dispute.txnIdLabel', 'UTR / Transaction Reference ID')}
          </label>
          <input
            type="text"
            maxLength={100}
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            placeholder={t('dispute.txnIdPlaceholder', 'e.g. 432910492011 or Bank Ref')}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('dispute.paidAmountLabel', 'Amount Paid (₹)')}
            </label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="number"
                min="0"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-sm font-semibold outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('dispute.paidAtLabel', 'Payment Date')}
            </label>
            <input
              type="date"
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {t('dispute.proofImageLabel', 'Payment Screenshot / Receipt (Optional)')}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 transition">
              <Upload className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t('dispute.chooseImageBtn', 'Upload Screenshot')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Payment proof preview"
                className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
              />
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t('dispute.proofNoteLabel', 'Payment Note (Optional)')}
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('dispute.proofNotePlaceholder', 'e.g. Paid in full via Google Pay to worker mobile number...')}
            className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs sm:text-sm outline-none focus:border-emerald-600"
          />
        </div>

        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {err}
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {submitting
                ? t('dispute.proofSubmitting', 'Uploading Proof...')
                : t('dispute.proofSubmitBtn', 'Send Proof to Admin')}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SubmitPaymentProofModal({ dispute, onClose, onSubmitted, onNotify }) {
  if (!dispute) return null;
  return (
    <SubmitPaymentProofModalContent
      key={dispute._id}
      dispute={dispute}
      onClose={onClose}
      onSubmitted={onSubmitted}
      onNotify={onNotify}
    />
  );
}
