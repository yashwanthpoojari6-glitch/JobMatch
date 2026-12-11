import { useTranslation } from 'react-i18next';
import { resolveMediaUrl, handleMediaImgError } from '../utils/mediaUrl';
import EmptyState from './EmptyState';
import AttendanceProofBadge from './AttendanceProofBadge';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Receipt,
  ShieldCheck,
} from 'lucide-react';

const STATUS_BADGES = {
  open: 'bg-rose-50 text-rose-700 border-rose-200',
  proof_submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved_paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  resolved_unpaid: 'bg-rose-100 text-rose-800 border-rose-300',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

/**
 * Worker / Student view of their own filed wage disputes (rendered inside Notifications).
 */
export default function MyWageDisputesPanel({ disputes = [] }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-slate-900">
            {t('dispute.myDisputesTitle', 'My Wage Disputes')}
          </h3>
          <p className="text-[11px] text-slate-500">
            {t('dispute.myDisputesSub', 'Track unpaid salary claims, employer payment proof, and Admin decisions.')}
          </p>
        </div>
      </div>

      {disputes.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t('dispute.myNoDisputesTitle', 'No wage disputes filed')}
          description={t(
            'dispute.myNoDisputesDesc',
            'If an employer does not pay for a confirmed job or shift, use "Report Unpaid Salary" on that job in My Applications.'
          )}
          className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8"
        />
      ) : (
        <div className="space-y-3">
          {disputes.map((d) => {
            const emp = d.employerId || {};
            const employerName =
              emp.role === 'admin'
                ? 'Admin'
                : emp.employerProfile?.companyName || emp.name || t('dispute.employerLabel', 'Employer');
            const proof = d.employerProof;
            const hasProof = Boolean(
              proof && (proof.transactionId || proof.proofImageUrl || proof.note || proof.submittedAt)
            );
            const decisionNote = d.adminResolution?.decisionNote;
            const isResolved = ['resolved_paid', 'resolved_unpaid', 'dismissed'].includes(d.status);

            return (
              <div
                key={d._id}
                className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 space-y-2.5 min-w-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-slate-900 break-words">{d.jobTitle}</p>
                    <p className="text-[11px] text-slate-600">
                      {t('dispute.employerLabel', 'Employer')}:{' '}
                      <strong className="text-slate-800">{employerName}</strong> ·{' '}
                      {t('dispute.claimedLabel', 'Claimed')}:{' '}
                      <strong className="text-rose-700">
                        ₹{Number(d.expectedAmount || 0).toLocaleString('en-IN')}
                      </strong>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                      STATUS_BADGES[d.status] || STATUS_BADGES.open
                    }`}
                  >
                    <Clock className="h-3 w-3 shrink-0" />
                    {t(`dispute.statuses.${d.status}`, d.status)}
                  </span>
                </div>

                {d.workerNote && (
                  <p className="text-[11px] text-slate-500 italic break-words">“{d.workerNote}”</p>
                )}

                <AttendanceProofBadge attendanceProof={d.attendanceProof} />

                {hasProof ? (
                  <div className="rounded-lg border border-amber-200/80 bg-white p-2.5 space-y-1 text-[11px] text-slate-700">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                      {t('dispute.proofSummaryTitle', 'Employer Payment Proof')}
                    </p>
                    <p className="break-words">
                      {t(`dispute.methods.${proof.paymentMethod || 'upi'}`, proof.paymentMethod || 'upi')} ·{' '}
                      <strong>₹{Number(proof.paidAmount || 0).toLocaleString('en-IN')}</strong>
                      {proof.transactionId ? ` · UTR: ${proof.transactionId}` : ''}
                    </p>
                    {proof.paidAt && (
                      <p className="text-slate-500">{new Date(proof.paidAt).toLocaleDateString()}</p>
                    )}
                    {proof.note && <p className="italic text-slate-600 break-words">“{proof.note}”</p>}
                    {proof.proofImageUrl && (
                      <a
                        href={resolveMediaUrl(proof.proofImageUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 p-1 pr-2.5 font-bold text-emerald-700"
                      >
                        <img
                          src={resolveMediaUrl(proof.proofImageUrl)}
                          alt={t('dispute.viewReceiptBtn', 'View Full Receipt')}
                          onError={handleMediaImgError}
                          className="h-10 w-10 rounded-md border border-emerald-200 object-cover"
                        />
                        <span className="inline-flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" />
                          {t('dispute.viewReceiptBtn', 'View Full Receipt')}
                        </span>
                      </a>
                    )}
                  </div>
                ) : (
                  !isResolved && (
                    <p className="text-[11px] font-semibold text-amber-700">
                      {t('dispute.noProofYet', 'Awaiting employer payment proof')}
                    </p>
                  )
                )}

                {isResolved && decisionNote && (
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-700">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                      {t('dispute.adminDecisionTitle', 'Admin Decision')}
                    </p>
                    <p className="mt-0.5 break-words">{decisionNote}</p>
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
