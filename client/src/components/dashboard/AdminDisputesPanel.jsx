import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import { resolveMediaUrl } from '../../utils/mediaUrl';
import EmptyState from '../EmptyState';
import AttendanceProofBadge from '../AttendanceProofBadge';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2,
  Receipt,
} from 'lucide-react';

const STATUS_BADGES = {
  open: 'bg-rose-50 text-rose-700 border-rose-200',
  proof_submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved_paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  resolved_unpaid: 'bg-rose-100 text-rose-800 border-rose-300',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminDisputesPanel({ onCountChange, onNotify }) {
  const { t } = useTranslation();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState({});
  const [actingId, setActingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    API.get('/disputes/admin/all')
      .then((res) => {
        if (!cancelled && res.data?.success) {
          const list = res.data.disputes || [];
          setDisputes(list);
          onCountChange?.(list.filter((d) => d.status === 'open' || d.status === 'proof_submitted').length);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onCountChange]);

  const handleResolve = async (disputeId, decision) => {
    setActingId(disputeId);
    try {
      const res = await API.patch(`/disputes/admin/${disputeId}/resolve`, {
        decision,
        decisionNote: (notesById[disputeId] || '').trim(),
      });
      if (res.data?.success && res.data.dispute) {
        setDisputes((prev) => {
          const next = prev.map((d) =>
            d._id === disputeId
              ? { ...d, status: res.data.dispute.status, adminResolution: res.data.dispute.adminResolution }
              : d
          );
          onCountChange?.(next.filter((d) => d.status === 'open' || d.status === 'proof_submitted').length);
          return next;
        });
        onNotify?.('success', t('dispute.resolvedToast', 'Dispute decision saved.'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to resolve dispute.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-emerald-600" />
          {t('dispute.adminTitle', 'Payment Disputes & Proof Review')}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {t('dispute.adminSub', 'Verify employer payment proof screenshots against worker wage claims.')}
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : disputes.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t('dispute.noDisputesTitle', 'No payment disputes')}
          description={t('dispute.adminSub', 'Verify employer payment proof screenshots against worker wage claims.')}
          className="rounded-2xl border border-dashed border-slate-200 bg-white py-12"
        />
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => {
            const proof = d.employerProof;
            const hasProof = Boolean(proof && (proof.transactionId || proof.proofImageUrl || proof.note));
            const isClosed = ['resolved_paid', 'resolved_unpaid', 'dismissed'].includes(d.status);

            return (
              <div
                key={d._id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">{d.jobTitle}</h3>
                    <p className="text-[11px] text-slate-500">
                      {t('dispute.employerClaimVsProof', 'Worker Claim vs Employer Proof')}
                    </p>
                    <AttendanceProofBadge attendanceProof={d.attendanceProof} className="mt-1.5" />
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      STATUS_BADGES[d.status] || STATUS_BADGES.open
                    }`}
                  >
                    {t(`dispute.statuses.${d.status}`, d.status)}
                  </span>
                </div>

                {/* Side-by-side Claim vs Proof */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 space-y-1.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {t('dispute.workerLabel', 'Worker / Student')}: {d.workerId?.name} ({d.workerId?.phone || '—'})
                    </p>
                    <p className="font-extrabold text-rose-700">
                      {t('dispute.claimedLabel', 'Claimed')}: ₹{Number(d.expectedAmount || 0).toLocaleString('en-IN')}
                    </p>
                    {d.workerNote && <p className="text-slate-600 italic">“{d.workerNote}”</p>}
                  </div>

                  <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-1.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {t('dispute.employerLabel', 'Employer')}:{' '}
                      {d.employerId?.employerProfile?.companyName || d.employerId?.name}
                    </p>
                    {hasProof ? (
                      <>
                        <p className="text-slate-700">
                          {t(`dispute.methods.${proof.paymentMethod || 'upi'}`, proof.paymentMethod)} ·{' '}
                          <strong>₹{Number(proof.paidAmount || 0).toLocaleString('en-IN')}</strong>
                          {proof.transactionId ? ` · UTR: ${proof.transactionId}` : ''}
                        </p>
                        {proof.paidAt && (
                          <p className="text-[11px] text-slate-500">
                            {new Date(proof.paidAt).toLocaleDateString()}
                          </p>
                        )}
                        {proof.note && <p className="text-slate-600 italic">“{proof.note}”</p>}
                        {proof.proofImageUrl && (
                          <a
                            href={resolveMediaUrl(proof.proofImageUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{t('dispute.viewReceiptBtn', 'View Full Receipt')}</span>
                          </a>
                        )}
                      </>
                    ) : (
                      <p className="text-amber-700 font-semibold">
                        {t('dispute.noProofYet', 'Awaiting employer payment proof')}
                      </p>
                    )}
                  </div>
                </div>

                {!isClosed && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      maxLength={500}
                      value={notesById[d._id] || ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [d._id]: e.target.value }))
                      }
                      placeholder={t('dispute.adminNotePlaceholder', 'Optional Admin decision note...')}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-600"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actingId === d._id}
                        onClick={() => handleResolve(d._id, 'resolved_paid')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{t('dispute.approveProofBtn', 'Approve Proof (Mark Paid)')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === d._id}
                        onClick={() => handleResolve(d._id, 'resolved_unpaid')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{t('dispute.confirmUnpaidBtn', 'Confirm Unpaid (Flag Employer)')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === d._id}
                        onClick={() => handleResolve(d._id, 'dismissed')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-60"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>{t('dispute.dismissBtn', 'Dismiss')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
