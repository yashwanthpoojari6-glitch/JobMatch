import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Handshake,
  Clock,
  Calendar,
  FileText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  XCircle,
} from 'lucide-react';

const STATUS_BADGE_STYLE = {
  pending_employer: 'bg-amber-50 text-amber-800 border-amber-200',
  pending_applicant: 'bg-sky-50 text-sky-800 border-sky-200',
  accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  declined: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function OfferSummaryBlock({ application, viewerRole = 'applicant' }) {
  const { t } = useTranslation();
  const [historyOpen, setHistoryOpen] = useState(false);

  const neg = application?.negotiation;
  if (!neg?.hasCustomOffer && neg?.negotiationStatus !== 'accepted') {
    return null;
  }

  const job = application?.job || {};
  const postedPayNum = Number(job.dailyWage);
  const postedUnitShort = t(`offer.shortUnits.${job.payUnit || 'per_day'}`, '/day');
  const postedPayText =
    Number.isFinite(postedPayNum) && postedPayNum > 0
      ? `₹${postedPayNum.toLocaleString('en-IN')}${postedUnitShort}`
      : t('common.negotiable', 'Negotiable');

  const unitShort = t(`offer.shortUnits.${neg.payUnit || 'per_day'}`, '/day');
  const proposedPayNum = neg.proposedPay !== null && neg.proposedPay !== undefined ? Number(neg.proposedPay) : null;
  const proposedPayText =
    proposedPayNum !== null && Number.isFinite(proposedPayNum)
      ? `₹${proposedPayNum.toLocaleString('en-IN')}${unitShort}`
      : postedPayText;

  const payDiffers =
    proposedPayNum !== null && Number.isFinite(postedPayNum) && proposedPayNum !== postedPayNum;

  const statusKey = neg.negotiationStatus || 'pending_employer';
  const statusBadgeCls =
    STATUS_BADGE_STYLE[statusKey] || 'bg-slate-100 text-slate-700 border-slate-200';
  const statusLabel = t(`offer.badges.${statusKey}`, t('offer.badges.customOffer', 'Custom Offer'));

  const history = Array.isArray(neg.offerHistory) ? neg.offerHistory : [];
  const agreed = neg.agreedTerms || {};

  // Agreed Terms locked summary view
  if (statusKey === 'accepted' && agreed.agreedAt) {
    const agreedPayText =
      agreed.pay !== null && agreed.pay !== undefined
        ? `₹${Number(agreed.pay).toLocaleString('en-IN')}${t(
            `offer.shortUnits.${agreed.payUnit || 'per_day'}`,
            '/day'
          )}`
        : postedPayText;

    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            {t('offer.agreedTermsTitle', 'Agreed Terms Locked In')}
          </span>
          <span className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
            {agreedPayText}
          </span>
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-emerald-900/90">
          {agreed.timeWindow && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 shrink-0 text-emerald-700" />
              {agreed.timeWindow}
            </span>
          )}
          {agreed.startDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 shrink-0 text-emerald-700" />
              {agreed.startDate}
            </span>
          )}
          {agreed.terms && (
            <span className="inline-flex items-start gap-1 break-words">
              <FileText className="h-3 w-3 shrink-0 mt-0.5 text-emerald-700" />
              <span>{agreed.terms}</span>
            </span>
          )}
        </div>

        {history.length > 0 && (
          <OfferHistoryCollapsible
            history={history}
            historyOpen={historyOpen}
            onToggle={() => setHistoryOpen((v) => !v)}
            t={t}
          />
        )}
      </div>
    );
  }

  const offerColLabel =
    statusKey === 'pending_applicant'
      ? t('offer.counterCol', 'Counter-Offer')
      : viewerRole === 'employer'
        ? t('offer.requestedCol', 'Requested')
        : t('offer.requestedCol', 'Requested');

  return (
    <div className="mt-3 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 space-y-2.5 min-w-0">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
          <Handshake className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          {t('offer.badges.customOffer', 'Custom Offer')}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${statusBadgeCls}`}>
          {statusKey === 'declined' && <XCircle className="h-3 w-3 shrink-0" />}
          {statusLabel}
        </span>
      </div>

      {/* Pay Comparison Strip */}
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-xs">
        <div className="min-w-0">
          <span className="block text-[10px] font-semibold uppercase text-slate-400">
            {t('offer.postedCol', 'Posted')}
          </span>
          <span className="font-bold text-slate-700 truncate block">{postedPayText}</span>
        </div>
        <div className="min-w-0 border-l border-slate-100 pl-2.5">
          <span className="block text-[10px] font-semibold uppercase text-slate-400">
            {offerColLabel}
          </span>
          <span
            className={`font-extrabold truncate block ${
              payDiffers ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {proposedPayText}
          </span>
        </div>
      </div>

      {/* Timing / Start / Custom Terms */}
      {(neg.proposedTimeWindow || neg.proposedStartDate || neg.customTerms) && (
        <div className="space-y-1 text-[11.5px] text-slate-600">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {neg.proposedTimeWindow && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                <strong className="text-slate-700">{t('offer.timingLabel', 'Timing')}:</strong>
                <span>{neg.proposedTimeWindow}</span>
              </span>
            )}
            {neg.proposedStartDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                <strong className="text-slate-700">{t('offer.startLabel', 'Start')}:</strong>
                <span>{neg.proposedStartDate}</span>
              </span>
            )}
          </div>
          {neg.customTerms && (
            <p className="text-[11.5px] text-slate-600 break-words leading-snug">
              <strong className="text-slate-700">{t('offer.termsLabel', 'Terms')}:</strong>{' '}
              {neg.customTerms}
            </p>
          )}
        </div>
      )}

      {statusKey === 'declined' && neg.declineReason && (
        <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg px-2.5 py-1.5">
          {neg.declineReason}
        </p>
      )}

      {history.length > 0 && (
        <OfferHistoryCollapsible
          history={history}
          historyOpen={historyOpen}
          onToggle={() => setHistoryOpen((v) => !v)}
          t={t}
        />
      )}
    </div>
  );
}

function OfferHistoryCollapsible({ history, historyOpen, onToggle, t }) {
  return (
    <div className="pt-1 border-t border-slate-200/70">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-[11px] font-bold text-slate-600 hover:text-slate-900 py-0.5 transition"
      >
        <span className="inline-flex items-center gap-1">
          <History className="h-3 w-3 text-slate-400" />
          {t('offer.offerHistoryCount', {
            count: history.length,
            defaultValue: `Offer History (${history.length})`,
          })}
        </span>
        {historyOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {historyOpen && (
        <div className="mt-1.5 space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
          {history.map((item, idx) => {
            const actorLabel =
              item.actorRole === 'employer'
                ? t('offer.actorEmployer', 'Employer')
                : t('offer.actorApplicant', 'Applicant');
            const actionLabel = t(`offer.historyActions.${item.action}`, item.action);
            const payStr =
              item.proposedPay !== null && item.proposedPay !== undefined
                ? `₹${Number(item.proposedPay).toLocaleString('en-IN')}${t(
                    `offer.shortUnits.${item.payUnit || 'per_day'}`,
                    '/day'
                  )}`
                : '';
            const details = [payStr, item.proposedTimeWindow, item.proposedStartDate, item.customTerms]
              .filter(Boolean)
              .join(' • ');

            return (
              <div
                key={idx}
                className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5 text-[11px] text-slate-600"
              >
                <div className="flex items-center justify-between gap-2 font-bold text-slate-800">
                  <span>
                    {actorLabel} · {actionLabel}
                  </span>
                  {item.createdAt && (
                    <span className="text-[10px] font-medium text-slate-400">
                      {new Date(item.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
                {details && <p className="mt-0.5 text-[10.5px] text-slate-500 break-words">{details}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
