import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import SubmitPaymentProofModal from '../SubmitPaymentProofModal';
import EmptyState from '../EmptyState';
import AttendanceProofBadge from '../AttendanceProofBadge';
import { AlertTriangle, CheckCircle2, Clock, Receipt } from 'lucide-react';

const STATUS_BADGES = {
  open: 'bg-rose-50 text-rose-700 border-rose-200',
  proof_submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved_paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  resolved_unpaid: 'bg-rose-100 text-rose-800 border-rose-300',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function EmployerDisputesPanel({ disputes = [], onUpdated, onNotify }) {
  const { t } = useTranslation();
  const [activeDispute, setActiveDispute] = useState(null);

  const openCount = disputes.filter((d) => d.status === 'open').length;

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {t('dispute.panelTitle', 'Payment Disputes')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {t('dispute.panelSub', 'Respond promptly with UTR/receipt proof for any unpaid wage claim.')}
            </p>
          </div>
        </div>
        {openCount > 0 && (
          <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
            {t('dispute.openCountBadge', { count: openCount, defaultValue: `${openCount} Pending` })}
          </span>
        )}
      </div>

      {disputes.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t('dispute.noDisputesTitle', 'No payment disputes')}
          description={t(
            'dispute.noDisputesDesc',
            'When a worker or student reports unpaid wages, it will appear here so you can submit payment proof.'
          )}
          className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8"
        />
      ) : (
        <div className="space-y-3">
          {disputes.map((d) => {
            const canSubmitProof = d.status === 'open' || d.status === 'proof_submitted';
            return (
              <div
                key={d._id}
                className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                      {d.jobTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                        STATUS_BADGES[d.status] || STATUS_BADGES.open
                      }`}
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      {t(`dispute.statuses.${d.status}`, d.status)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {t('dispute.workerLabel', 'Worker / Student')}:{' '}
                    <strong className="text-slate-800">{d.workerId?.name || t('common.member', 'Member')}</strong> ·{' '}
                    {t('dispute.claimedLabel', 'Claimed')}:{' '}
                    <strong className="text-rose-700">₹{Number(d.expectedAmount || 0).toLocaleString('en-IN')}</strong>
                  </p>
                  {d.workerNote && (
                    <p className="text-[11px] text-slate-500 italic">“{d.workerNote}”</p>
                  )}
                  <AttendanceProofBadge attendanceProof={d.attendanceProof} className="mt-1" />
                </div>

                {canSubmitProof && (
                  <button
                    type="button"
                    onClick={() => setActiveDispute(d)}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    <span>{t('dispute.submitProofBtn', 'Submit Payment Proof')}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <SubmitPaymentProofModal
        dispute={activeDispute}
        onClose={() => setActiveDispute(null)}
        onSubmitted={(updated) => onUpdated?.(updated)}
        onNotify={onNotify}
      />
    </div>
  );
}
