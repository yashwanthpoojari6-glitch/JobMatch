import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  IndianRupee,
  MapPin,
  Clock,
  Calendar,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Mic,
  Send,
  Loader2,
  Handshake,
  Sparkles,
  Users,
} from 'lucide-react';
import VoiceRecorder from './VoiceRecorder';
import VoiceMicButton from './VoiceMicButton';
import { appendSpokenText } from '../hooks/useVoiceInput';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const PAY_UNITS = ['per_day', 'per_hour', 'per_shift', 'per_month', 'fixed'];

const isPdfFile = (file) => {
  if (!file) return false;
  const mime = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  return mime === 'application/pdf' || name.endsWith('.pdf');
};

export default function OfferNegotiationModal(props) {
  const { isOpen, mode = 'apply', job: jobProp = null, application = null } = props;
  const resolvedJob = jobProp || application?.job || null;
  if (!isOpen || !resolvedJob) return null;

  const modalKey = `${mode}-${resolvedJob._id || ''}-${application?._id || ''}-${application?.negotiation?.negotiationStatus || ''}`;
  return <OfferNegotiationModalInner key={modalKey} {...props} job={resolvedJob} />;
}

function OfferNegotiationModalInner({
  mode = 'apply',
  job,
  application = null,
  user = null,
  enableVoicePitch = false,
  enableResume = false,
  onClose,
  onSubmit,
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const timeInputRef = useRef(null);

  const neg = application?.negotiation || {};

  const savedResumeUrl =
    user?.resumeUrl || user?.studentProfile?.codingProfiles?.resumeUrl || '';
  const savedResumeFileName =
    user?.resumeFileName || (savedResumeUrl ? 'Resume.pdf' : '');

  const [useCustomOffer, setUseCustomOffer] = useState(mode !== 'apply');
  const [proposedPay, setProposedPay] = useState(() => {
    if (mode === 'apply') return '';
    if (neg.proposedPay !== null && neg.proposedPay !== undefined) return String(neg.proposedPay);
    return job?.dailyWage ? String(job.dailyWage) : '';
  });
  const [payUnit, setPayUnit] = useState(() =>
    mode === 'apply' ? job?.payUnit || 'per_day' : neg.payUnit || job?.payUnit || 'per_day'
  );
  const [proposedTimeWindow, setProposedTimeWindow] = useState(() =>
    mode === 'apply' ? job?.timeSlot || '' : neg.proposedTimeWindow || ''
  );
  const [proposedStartDate, setProposedStartDate] = useState(() =>
    mode === 'apply' ? '' : neg.proposedStartDate || ''
  );
  const [customTerms, setCustomTerms] = useState(() => (mode === 'apply' ? '' : neg.customTerms || ''));
  const [coverNote, setCoverNote] = useState('');
  const [voicePitch, setVoicePitch] = useState(null);
  const [attachProfileResume, setAttachProfileResume] = useState(Boolean(savedResumeUrl));
  const [customPdfFile, setCustomPdfFile] = useState(null);
  const [isPairApplication, setIsPairApplication] = useState(() =>
    Boolean(application?.pairWork?.isPairApplication)
  );
  const [partnerName, setPartnerName] = useState(() => application?.pairWork?.partnerName || '');
  const [partnerRelation, setPartnerRelation] = useState(
    () => application?.pairWork?.partnerRelation || ''
  );
  const [partnerPhone, setPartnerPhone] = useState(() => application?.pairWork?.partnerPhone || '');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitting, onClose]);

  const postedPayNum = Number(job.dailyWage);
  const hasPostedPay = Number.isFinite(postedPayNum) && postedPayNum > 0;
  const postedUnitKey = job.payUnit || 'per_day';
  const postedPayDisplay = hasPostedPay
    ? `₹${postedPayNum.toLocaleString('en-IN')}${t(`offer.shortUnits.${postedUnitKey}`, '/day')}`
    : t('common.negotiable', 'Negotiable');

  const empName =
    job.employer?.employerProfile?.companyName ||
    job.employer?.name ||
    t('overview.verifiedEmployer', 'Verified Employer');
  const workerName =
    application?.worker?.name || t('offer.actorApplicant', 'Applicant');

  const timeChips = [
    t('offer.chips.morning', 'Morning (8 AM–1 PM)'),
    t('offer.chips.day', 'Day (10 AM–5 PM)'),
    t('offer.chips.evening', 'Evening (4 PM–9 PM)'),
    t('offer.chips.flexible', 'Flexible Hours'),
  ];
  const isCustomTimeSelected =
    Boolean(proposedTimeWindow.trim()) && !timeChips.includes(proposedTimeWindow);

  const dateChips = [
    t('offer.dates.today', 'Today'),
    t('offer.dates.tomorrow', 'Tomorrow'),
    t('offer.dates.thisWeek', 'This Week'),
    t('offer.dates.monFri', 'Mon–Fri Only'),
  ];

  const handleSelectPdf = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      setErrorMsg(t('studentEco.onlyPdfErr', 'Only PDF (.pdf) resume files are allowed.'));
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setErrorMsg(t('studentEco.maxSizeErr', 'Resume PDF must be 5 MB or smaller.'));
      return;
    }
    setCustomPdfFile(file);
    setAttachProfileResume(false);
  };

  const parsedPayInput = proposedPay.trim() ? Number(proposedPay.trim()) : null;
  const previewPayDisplay =
    parsedPayInput && Number.isFinite(parsedPayInput) && parsedPayInput > 0
      ? `₹${Math.round(parsedPayInput).toLocaleString('en-IN')}${t(`offer.shortUnits.${payUnit}`, '/day')}`
      : '';

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const isNegotiating = mode !== 'apply' || useCustomOffer;
    let negotiationPayload = { hasCustomOffer: false };

    if (isNegotiating) {
      if (proposedPay.trim() !== '') {
        const n = Number(proposedPay.trim());
        if (!Number.isFinite(n) || n <= 0) {
          setErrorMsg(t('offer.positivePayErr', 'Expected pay must be a valid positive number.'));
          return;
        }
      }
      const trimmedTime = proposedTimeWindow.trim();
      const trimmedStart = proposedStartDate.trim();
      const trimmedTerms = customTerms.trim();

      if (proposedPay.trim() === '' && !trimmedTime && !trimmedStart && !trimmedTerms) {
        setErrorMsg(
          t(
            'offer.provideOneTermErr',
            'Please specify at least one custom term (pay, timing, start date, or condition).'
          )
        );
        return;
      }

      negotiationPayload = {
        hasCustomOffer: true,
        proposedPay: proposedPay.trim() !== '' ? Math.round(Number(proposedPay.trim())) : null,
        payUnit,
        proposedTimeWindow: trimmedTime,
        proposedStartDate: trimmedStart,
        customTerms: trimmedTerms,
      };
    }

    if (isPairApplication && !partnerName.trim()) {
      setErrorMsg(
        t('pairWork.partnerNameRequiredErr', 'Please enter your partner name when applying as a pair.')
      );
      return;
    }

    const pairWorkPayload = isPairApplication
      ? {
          isPairApplication: true,
          partnerName: partnerName.trim(),
          partnerRelation: partnerRelation.trim(),
          partnerPhone: partnerPhone.trim(),
        }
      : { isPairApplication: false };

    setSubmitting(true);
    try {
      await onSubmit?.({
        jobId: job._id,
        applicationId: application?._id,
        coverNote: coverNote.trim(),
        voiceBlob: voicePitch?.blob || null,
        voiceDuration: voicePitch?.duration || 0,
        customPdfFile,
        attachProfileResume: Boolean(savedResumeUrl && attachProfileResume && !customPdfFile),
        negotiation: negotiationPayload,
        pairWork: pairWorkPayload,
      });
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          t('offer.actionFailedErr', 'Could not process offer update.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'counter'
      ? t('offer.sendCounterOffer', 'Send Counter-Offer')
      : mode === 'update'
        ? t('offer.updateYourOffer', 'Update Custom Offer')
        : t('workerEco.applyForTitle', {
            title: job.title || job.requiredSkill,
            defaultValue: `Apply for ${job.title || job.requiredSkill}`,
          });

  const modalSubtitle =
    mode === 'counter'
      ? t('offer.modalCounterSub', {
          name: workerName,
          defaultValue: 'Propose revised pay, shift hours, or start date to {{name}}.',
        })
      : mode === 'update'
        ? t(
            'offer.modalUpdateSub',
            'Revise your expected pay, availability window, or custom terms before the employer decides.'
          )
        : t(
            'offer.modalApplySub',
            'Accept posted pay & shift terms for 1-click apply, or propose your own pay, hours & terms.'
          );

  const primaryBtnText = submitting
    ? t('common.submitting', 'Submitting…')
    : mode === 'counter'
      ? t('offer.sendCounterBtn', 'Send Counter-Offer')
      : mode === 'update'
        ? t('offer.updateOfferBtn', 'Save Updated Offer')
        : useCustomOffer
          ? t('offer.sendCustomOfferBtn', 'Submit Application + Custom Offer')
          : enableVoicePitch && voicePitch?.blob
            ? t('workerEco.submitWithVoice', 'Submit Application + Voice')
            : t('offer.applyPostedBtn', 'Apply with Posted Terms');

  return (
    <div
      onClick={() => !submitting && onClose?.()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-4 backdrop-blur-[2px] overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100%-0.5rem)] max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl min-w-0"
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-3.5 sm:py-4 bg-[#F8FAFC]">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 leading-snug break-words">
              {modalTitle}
            </h2>
            <p className="mt-0.5 text-[11.5px] text-slate-500 leading-snug">{modalSubtitle}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700 truncate max-w-[180px]">
                {mode === 'counter' ? workerName : empName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center font-bold text-[#15803D]">
                <IndianRupee className="h-3.5 w-3.5 shrink-0" />
                {postedPayDisplay}
              </span>
              {job.locationLabel && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5 min-w-0 truncate">
                    <MapPin className="h-3 w-3 text-[#16A34A] shrink-0" />
                    <span className="truncate">{job.locationLabel}</span>
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            aria-label={t('workerEco.closeApplyModal', 'Close apply modal')}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 shrink-0 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Mode Toggle for Apply flow */}
          {mode === 'apply' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/70 p-1">
              <button
                type="button"
                onClick={() => setUseCustomOffer(false)}
                className={`min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  !useCustomOffer
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${!useCustomOffer ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="leading-tight text-center">
                  {t('offer.applyPostedTerms', 'Apply with Posted Terms')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setUseCustomOffer(true)}
                className={`min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  useCustomOffer
                    ? 'bg-white text-slate-900 shadow-xs border border-emerald-300'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Handshake className={`h-3.5 w-3.5 shrink-0 ${useCustomOffer ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="leading-tight text-center">
                  {t('offer.proposeCustomTerms', 'Propose Custom Terms / Negotiate')}
                </span>
              </button>
            </div>
          )}

          {/* Posted Terms Compact Preview when 1-click apply selected */}
          {mode === 'apply' && !useCustomOffer && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                {t('offer.postedTermsSummary', 'Posted Terms')}:{' '}
                <strong className="text-emerald-800">{postedPayDisplay}</strong>
              </span>
              {job.shiftTiming && (
                <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {t(`shiftPerks.${job.shiftTiming}`, job.shiftTiming)}
                </span>
              )}
            </div>
          )}

          {/* Custom Offer / Negotiation Form */}
          {(mode !== 'apply' || useCustomOffer) && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3.5">
              {/* Pay Comparison Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200/90 px-3 py-2 text-xs">
                <span className="font-semibold text-slate-600">
                  {t('offer.postedPayLabel', { pay: postedPayDisplay, defaultValue: `Posted: ${postedPayDisplay}` })}
                </span>
                {previewPayDisplay && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    {mode === 'counter'
                      ? t('offer.counterPayComparison', { pay: previewPayDisplay, defaultValue: `Counter: ${previewPayDisplay}` })
                      : t('offer.yourOfferComparison', { pay: previewPayDisplay, defaultValue: `Your offer: ${previewPayDisplay}` })}
                  </span>
                )}
              </div>

              {/* Pay & Segmented Unit Pills */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {mode === 'counter'
                      ? t('offer.offeredPayLabel', 'Offered Pay (₹)')
                      : t('offer.expectedPayLabel', 'Expected Pay (₹)')}
                  </label>
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={proposedPay}
                      onChange={(e) => setProposedPay(e.target.value)}
                      placeholder={t('offer.expectedPayPlaceholder', 'e.g. 600')}
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[10.5px] text-slate-400">
                    {t('offer.negotiableHint', 'Optional — leave blank to keep posted pay')}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('offer.payUnitLabel', 'Pay Unit')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PAY_UNITS.map((unitKey) => {
                      const active = payUnit === unitKey;
                      return (
                        <button
                          key={unitKey}
                          type="button"
                          onClick={() => setPayUnit(unitKey)}
                          className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {t(`offer.shortUnits.${unitKey}`, t(`offer.units.${unitKey}`, unitKey))}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Time Window + Touch-Friendly Chips */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t('offer.timeWindowLabel', 'Available Time / Shift Window')}</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {timeChips.map((chip) => {
                    const active = proposedTimeWindow === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setProposedTimeWindow(active ? '' : chip)}
                        className={`min-h-[36px] rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCustomTimeSelected) setProposedTimeWindow('');
                      timeInputRef.current?.focus();
                    }}
                    className={`min-h-[36px] rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                      isCustomTimeSelected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                        : 'border-dashed border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {t('offer.chips.custom', 'Custom')}
                  </button>
                </div>
                <input
                  ref={timeInputRef}
                  type="text"
                  maxLength={100}
                  value={proposedTimeWindow}
                  onChange={(e) => setProposedTimeWindow(e.target.value)}
                  placeholder={t('offer.timeWindowPlaceholder', 'e.g. 10:00 AM - 4:00 PM')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {/* Start Date + Touch-Friendly Chips */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t('offer.startDateLabel', 'Available From / Start Date')}</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {dateChips.map((chip) => {
                    const active = proposedStartDate === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setProposedStartDate(active ? '' : chip)}
                        className={`min-h-[36px] rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={proposedStartDate}
                  onChange={(e) => setProposedStartDate(e.target.value)}
                  placeholder={t('offer.startDatePlaceholder', 'e.g. Tomorrow, Dec 8, or Immediate')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {/* Additional Custom Terms */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    {t('offer.customTermsLabel', 'Additional Terms / Conditions (Optional)')}
                  </label>
                  <VoiceMicButton
                    append
                    onTranscript={(spoken) =>
                      setCustomTerms((prev) => appendSpokenText(prev, spoken, 400))
                    }
                  />
                </div>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={customTerms}
                  onChange={(e) => setCustomTerms(e.target.value)}
                  placeholder={t(
                    'offer.customTermsPlaceholder',
                    'e.g. Need materials provided, can work 5 hours max, travel allowance...'
                  )}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Voice-First Pitch (Workers) */}
          {mode === 'apply' && enableVoicePitch && (
            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Mic className="h-4 w-4 text-[#16A34A]" />
                  {t('workerEco.recordVoicePitchTitle', 'Record Voice Pitch (Optional — No Typing Needed)')}
                </h3>
                <span className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#15803D] shrink-0">
                  {t('workerEco.upTo30s', 'Up to 30s')}
                </span>
              </div>
              <VoiceRecorder
                maxDuration={30}
                promptHint={t(
                  'workerEco.voiceApplyHint',
                  'Example: "Namaste sir, I have 5 years electrical experience and can start today with my tools."'
                )}
                recordLabel={t('workerEco.recordVoicePitchBtn', 'Record Voice Pitch (30s)')}
                submitting={submitting}
                onRecorded={(res) => setVoicePitch(res?.blob ? res : null)}
              />
            </div>
          )}

          {/* Student PDF Resume Attachment */}
          {mode === 'apply' && enableResume && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <FileText className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                  {t('studentEco.resumeAttachmentTitle', 'Resume Attachment (PDF)')}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleSelectPdf}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline shrink-0"
                >
                  <Upload className="h-3 w-3" />
                  <span>
                    {savedResumeUrl
                      ? t('studentEco.uploadDifferentPdf', 'Upload different PDF')
                      : t('studentEco.uploadPdf5Mb', 'Upload PDF (max 5MB)')}
                  </span>
                </button>
              </div>

              {customPdfFile ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate">{customPdfFile.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPdfFile(null);
                      if (savedResumeUrl) setAttachProfileResume(true);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-slate-400 hover:text-rose-600 shrink-0"
                    aria-label={t('studentEco.removeAttachedPdf', 'Remove attached PDF')}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : savedResumeUrl ? (
                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachProfileResume}
                    onChange={(e) => setAttachProfileResume(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span className="min-w-0 truncate font-medium">
                    {t('studentEco.attachSavedResume', 'Attach my saved resume')} (
                    <strong className="text-slate-900">{savedResumeFileName}</strong>)
                  </span>
                </label>
              ) : (
                <p className="text-xs text-slate-500">
                  {t(
                    'studentEco.noSavedResumeHint',
                    'No saved resume yet. You can upload a 1-page PDF (max 5MB) above or apply without one.'
                  )}
                </p>
              )}
            </div>
          )}

          {/* Optional Pair-Work / Bring a Partner */}
          {(mode === 'apply' || isPairApplication) &&
            (job?.pairFriendly || (job?.workersNeeded || 1) >= 2 || isPairApplication) && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-3">
                <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                  <div className="flex items-start gap-2 min-w-0">
                    <Users className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-teal-950">
                        {t('pairWork.applyToggleLabel', 'Bring a Partner / Apply as a Pair')}
                      </div>
                      <p className="text-[11px] text-teal-800/80 mt-0.5">
                        {t(
                          'pairWork.applyToggleSub',
                          'Great for in-home or two-worker shifts — apply with a friend or family member.'
                        )}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isPairApplication}
                    onChange={(e) => setIsPairApplication(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500 shrink-0"
                  />
                </label>

                {isPairApplication && (
                  <div className="space-y-2.5 pt-2 border-t border-teal-200/70">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('pairWork.partnerNameLabel', 'Partner Full Name *')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={partnerName}
                        onChange={(e) => setPartnerName(e.target.value)}
                        placeholder={t('pairWork.partnerNamePlaceholder', 'e.g. Sunita Devi')}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('pairWork.partnerRelationLabel', 'Relation')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { key: 'friend', label: t('pairWork.relations.friend', 'Friend') },
                          { key: 'sisterFamily', label: t('pairWork.relations.sisterFamily', 'Sister / Family') },
                          { key: 'coworker', label: t('pairWork.relations.coworker', 'Co-worker') },
                        ].map((rel) => (
                          <button
                            key={rel.key}
                            type="button"
                            onClick={() =>
                              setPartnerRelation(partnerRelation === rel.label ? '' : rel.label)
                            }
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              partnerRelation === rel.label
                                ? 'border-teal-600 bg-teal-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {rel.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('pairWork.partnerPhoneLabel', 'Partner Phone (Optional)')}
                      </label>
                      <input
                        type="tel"
                        maxLength={20}
                        value={partnerPhone}
                        onChange={(e) => setPartnerPhone(e.target.value)}
                        placeholder={t('pairWork.partnerPhonePlaceholder', 'Optional 10-digit contact number')}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Optional Intro / Written Note during Apply */}
          {mode === 'apply' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-700">
                  {enableResume
                    ? t('studentEco.coverNoteLabel', 'Short Intro / Note for Employer (Optional)')
                    : t('workerEco.writtenNoteLabel', 'Written Note (Optional)')}
                </label>
                <VoiceMicButton
                  append
                  onTranscript={(spoken) =>
                    setCoverNote((prev) => appendSpokenText(prev, spoken, 1000))
                  }
                />
              </div>
              <textarea
                rows={2}
                maxLength={1000}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder={
                  enableResume
                    ? t('studentEco.coverNotePlaceholder', 'Mention relevant coursework, projects, or availability...')
                    : t('workerEco.writtenNotePlaceholder', 'Optional short note — or skip typing and just send a voice pitch...')
                }
                className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
              />
            </div>
          )}

          </div>

          {/* Sticky Footer Actions (Strict Emerald-First Hierarchy) */}
          <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-slate-200/90 bg-white px-4 sm:px-5 py-3">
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
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>{primaryBtnText}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
