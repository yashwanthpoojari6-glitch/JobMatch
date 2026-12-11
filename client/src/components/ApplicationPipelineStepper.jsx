import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Calendar,
  Video,
  MapPin,
  Phone,
  ExternalLink,
  XCircle,
} from 'lucide-react';

const STEPS = [
  { key: 'applied', labelKey: 'pipeline.steps.applied', fallback: 'Applied' },
  { key: 'shortlisted', labelKey: 'pipeline.steps.shortlisted', fallback: 'Shortlisted' },
  { key: 'interview_scheduled', labelKey: 'pipeline.steps.interview', fallback: 'Interview' },
  { key: 'offer_hired', labelKey: 'pipeline.steps.offerHired', fallback: 'Offer / Hired' },
];

function getActiveStepIndex(stage, status) {
  if (status === 'completed' || stage === 'completed') return 4;
  if (status === 'accepted' || stage === 'hired' || stage === 'offer_sent') return 3;
  if (stage === 'interview_scheduled') return 2;
  if (stage === 'shortlisted' || status === 'shortlisted') return 1;
  return 0;
}

function isSafeHttpsUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://');
}

export default function ApplicationPipelineStepper({
  pipelineStage = 'applied',
  status = 'pending',
  interviewDetails = null,
  className = '',
}) {
  const { t } = useTranslation();

  if (status === 'cancelled_safety' || status === 'cancelled') {
    return null;
  }

  const isRejected = status === 'rejected' || pipelineStage === 'rejected';
  const activeIdx = getActiveStepIndex(pipelineStage, status);
  const isCompleted = status === 'completed' || pipelineStage === 'completed';

  const hasScheduledInterview =
    !isRejected &&
    Boolean(interviewDetails?.scheduledAt) &&
    !Number.isNaN(new Date(interviewDetails.scheduledAt).getTime());

  const scheduledDateObj = hasScheduledInterview
    ? new Date(interviewDetails.scheduledAt)
    : null;
  const scheduledStr = scheduledDateObj
    ? `${scheduledDateObj.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })} · ${scheduledDateObj.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })}`
    : '';

  const modeKey = interviewDetails?.mode || 'online';
  const ModeIcon =
    modeKey === 'in_person' ? MapPin : modeKey === 'phone' ? Phone : Video;
  const modeLabel =
    modeKey === 'in_person'
      ? t('pipeline.modes.inPerson', 'In-Person')
      : modeKey === 'phone'
        ? t('pipeline.modes.phone', 'Phone')
        : t('pipeline.modes.online', 'Online');

  const safeMeetingUrl = isSafeHttpsUrl(interviewDetails?.meetingLink)
    ? interviewDetails.meetingLink.trim()
    : '';

  return (
    <div className={`space-y-2.5 min-w-0 ${className}`}>
      {isRejected ? (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{t('pipeline.notSelectedBadge', 'Application Closed')}</span>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2.5 min-w-0">
          <div className="grid grid-cols-4 gap-1 min-w-0">
            {STEPS.map((step, idx) => {
              const stepDone = isCompleted || idx < activeIdx || (idx === 3 && activeIdx >= 3);
              const isCurrent = !isCompleted && idx === activeIdx;
              const label =
                idx === 3 && pipelineStage === 'offer_sent'
                  ? t('pipeline.steps.offerSent', 'Offer Sent')
                  : idx === 3 && (status === 'accepted' || pipelineStage === 'hired')
                    ? t('pipeline.steps.hired', 'Hired')
                    : t(step.labelKey, step.fallback);

              return (
                <div key={step.key} className="flex flex-col items-center text-center min-w-0">
                  <div className="relative flex w-full items-center justify-center">
                    {idx > 0 && (
                      <div
                        className={`absolute right-1/2 left-0 top-1/2 h-0.5 -translate-y-1/2 ${
                          idx <= activeIdx || isCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    {idx < STEPS.length - 1 && (
                      <div
                        className={`absolute left-1/2 right-0 top-1/2 h-0.5 -translate-y-1/2 ${
                          idx < activeIdx || isCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold transition ${
                        stepDone
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : isCurrent
                            ? 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-500'
                            : 'bg-white text-slate-400 border border-slate-300'
                      }`}
                    >
                      {stepDone ? <CheckCircle2 className="h-3 w-3" /> : idx + 1}
                    </span>
                  </div>
                  <span
                    title={label}
                    className={`mt-1 w-full truncate px-0.5 text-[10px] leading-tight ${
                      stepDone || isCurrent
                        ? 'font-bold text-emerald-900'
                        : 'font-medium text-slate-400'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {hasScheduledInterview && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2.5 space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
              <Calendar className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>{t('pipeline.interviewScheduledBanner', 'Interview Scheduled')}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 shrink-0">
              <ModeIcon className="h-3 w-3 text-emerald-600 shrink-0" />
              <span>{modeLabel}</span>
            </span>
          </div>

          <p className="text-[11.5px] font-semibold text-slate-700">{scheduledStr}</p>

          {interviewDetails.notes && (
            <p className="text-[11px] text-slate-600 break-words leading-snug">
              {interviewDetails.notes}
            </p>
          )}

          {safeMeetingUrl && (
            <div className="pt-0.5">
              <a
                href={safeMeetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition"
              >
                <Video className="h-3.5 w-3.5 shrink-0" />
                <span>{t('pipeline.joinInterviewBtn', 'Join Interview')}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-85" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
