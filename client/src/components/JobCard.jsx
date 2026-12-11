import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTranslatedTrade } from '../i18n/tradeTranslator';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../utils/contactLinks';
import {
  MapPin,
  IndianRupee,
  Building2,
  User,
  Users,
  Loader2,
  CheckCircle2,
  Briefcase,
  Bookmark,
  BookmarkCheck,
  Navigation,
  Volume2,
  Phone,
  MessageCircle,
  Zap,
  ExternalLink,
  Star,
  AlertTriangle,
  Wallet,
  Calendar,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Home,
  Laptop,
  Sparkles,
} from 'lucide-react';
import {
  ShiftTimingIcon,
  PerkIcon,
} from '../constants/shiftPerksCatalog';
import {
  speakText,
  stopSpeaking,
  isSpeechSynthesisSupported,
} from '../utils/speechService';
import GenderBadge from './GenderBadge';
import MatchScoreBadge from './MatchScoreBadge';

// ── Shared active-speaking ID bus ─────────────────────────────────────────────
// A lightweight global so clicking "Listen" on card B resets card A's icon.
let _activeSpeakingId = null;
const _listeners = new Set();

function setGlobalSpeaking(id) {
  _activeSpeakingId = id;
  _listeners.forEach((fn) => fn(id));
}

function useSpeakingBus(jobId) {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    const handler = (activeId) => {
      setIsSpeaking(activeId === jobId);
    };
    _listeners.add(handler);
    return () => _listeners.delete(handler);
  }, [jobId]);

  return isSpeaking;
}

// ── Animated sound-wave bars (CSS-based) ─────────────────────────────────────
function SoundWaveBars() {
  return (
    <span className="flex items-end gap-[2px] h-4">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="inline-block w-[3px] rounded-full bg-current"
          style={{
            height: `${10 + i * 4}px`,
            animation: `soundBar 0.6s ease-in-out ${i * 0.15}s infinite alternate`,
          }}
        />
      ))}
    </span>
  );
}

export default function JobCard({
  job,
  onApply,
  isApplied = false,
  onBookmark,
  isBookmarked = false,
  onReport,
}) {
  const { t, i18n } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const [applying, setApplying] = useState(false);
  const isSpeaking = useSpeakingBus(job._id);
  const ttsSupported = isSpeechSynthesisSupported();

  // Cancel speech on unmount
  useEffect(() => {
    return () => {
      if (_activeSpeakingId === job._id) {
        stopSpeaking();
        setGlobalSpeaking(null);
      }
    };
  }, [job._id]);

  const handleApply = async () => {
    if (isApplied || applying) return;
    setApplying(true);
    try {
      await onApply(job._id);
    } finally {
      setApplying(false);
    }
  };

  const formatDistance = (meters) => {
    if (meters === undefined || meters === null) return null;
    if (meters < 1000) return `${Math.round(meters)} ${t('common.mAway')}`;
    return `${(meters / 1000).toFixed(1)} ${t('common.kmAway')}`;
  };

  const distanceText = formatDistance(job.distance);
  const employerName =
    job.employer?.employerProfile?.companyName ||
    job.employer?.name ||
    'Verified Employer';
  const employerType = job.employer?.employerProfile?.type;

  // Google Maps directions URL
  const [lng, lat] = job.location?.coordinates || [];
  const mapsUrl =
    lat !== undefined && lng !== undefined
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : null;

  const payoutKey = job.payoutFrequency || 'same_day_upi_cash';
  const timingKey = job.shiftTiming || 'full_day';
  const payUnitKey = job.payUnit || 'per_day';
  const workFormatKey = job.workFormat || 'one_time';
  const jobPerks = Array.isArray(job.perks) ? job.perks : [];
  const payoutLabel = t(`shiftPerks.${payoutKey}`, 'Same-Day UPI / Cash');
  const timingLabel = t(`shiftPerks.${timingKey}`, 'Full-Day Shift');

  // ── Build spoken readout text ───────────────────────────────────────────────
  const buildReadout = () => {
    const title = job.title || translateTrade(job.requiredSkill) || t('common.open');
    const wage = job.dailyWage ? job.dailyWage.toLocaleString('en-IN') : '';
    const payType = t(`offer.shortUnits.${payUnitKey}`, 'day').replace('/', '').trim() || 'day';
    const location = job.employer?.employerProfile?.companyName || employerName;
    const distance = distanceText || '';
    const workers = Math.max(0, (job.workersNeeded || 1) - (job.hiredCount || 0));
    const urgentNote = job.isUrgent
      ? `. ${t('instantHire.urgentStartsToday', 'Urgent, starts today')}`
      : job.tags?.includes('urgent') || job.urgent
        ? `. ${t('common.urgent')}`
        : '';

    const baseReadout = t('voice.readoutSummary', {
      title,
      wage,
      payType,
      location,
      distance,
      workers,
      urgentNote,
      defaultValue: `${title}, ${wage} rupees per ${payType}, ${location}, ${distance}, ${workers} spots open${urgentNote}.`,
    });

    const perksSpoken =
      jobPerks.length > 0
        ? ` ${t('shiftPerks.perksIncluded', {
          perks: jobPerks.map((p) => t(`shiftPerks.${p}`, p)).join(', '),
          defaultValue: `Perks included: ${jobPerks.map((p) => t(`shiftPerks.${p}`, p)).join(', ')}`,
        })}.`
        : '';

    return `${baseReadout} ${payoutLabel}. ${timingLabel}.${perksSpoken}`;
  };

  const handleListen = (e) => {
    e.stopPropagation();
    if (isSpeaking) {
      stopSpeaking();
      setGlobalSpeaking(null);
      return;
    }
    // Stop any other card that is currently speaking
    stopSpeaking();
    setGlobalSpeaking(job._id);

    speakText(buildReadout(), i18n.language, {
      onStart: () => setGlobalSpeaking(job._id),
      onEnd: () => { if (_activeSpeakingId === job._id) setGlobalSpeaking(null); },
      onError: () => { if (_activeSpeakingId === job._id) setGlobalSpeaking(null); },
    });
  };

  const contactInfo = job.directContactPhone ? normalizeIndianPhone(job.directContactPhone) : null;
  const waMessage = t('instantHire.inquiryMsg', {
    defaultValue: `Hi, I saw your shift for ${job.title || translateTrade(job.requiredSkill)} on JobMatch and I am available to work today.`,
    title: job.title || translateTrade(job.requiredSkill),
  });
  const waUrl = contactInfo?.valid ? buildWhatsAppUrl(job.directContactPhone, waMessage) : null;

  return (
    <div className={`glass-card relative flex flex-col justify-between p-4 sm:p-6 min-w-0 transition hover:shadow-md ${job.isUrgent ? 'border-l-4 border-l-amber-500 shadow-amber-500/10' : ''
      }`}>

      {/* ── Top-right badge row: Bookmark + Listen ── */}
      <div className="absolute right-4 top-4 flex items-center gap-1.5">

        {/* Listen to Job TTS button */}
        {ttsSupported && (
          <button
            onClick={handleListen}
            aria-label={isSpeaking ? t('voice.stopAudio') : t('voice.listenJob')}
            title={isSpeaking ? t('voice.stopAudio') : t('voice.listenJob')}
            className={`flex items-center justify-center rounded-xl p-1.5 transition ${isSpeaking
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-stone-50 text-stone-400 hover:bg-emerald-50 hover:text-emerald-600'
              }`}
          >
            {isSpeaking ? (
              <SoundWaveBars />
            ) : (
              <Volume2 className="h-5 w-5" />
            )}
          </button>
        )}

        {/* Bookmark toggle */}
        {onBookmark && (
          <button
            onClick={() => onBookmark(job._id)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Save shift'}
            className={`rounded-xl p-1.5 transition ${isBookmarked
              ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
              : 'bg-stone-50 text-stone-400 hover:bg-stone-100 hover:text-stone-600'
              }`}
          >
            {isBookmarked ? (
              <BookmarkCheck className="h-5 w-5" />
            ) : (
              <Bookmark className="h-5 w-5" />
            )}
          </button>
        )}
      </div>

      {/* Offset content to avoid overlap with top-right buttons */}
      <div className={ttsSupported || onBookmark ? 'pr-20' : ''}>
        {/* Header: Skill & Wage */}
        <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {/* Urgent Starts Today Priority Flag */}
              {job.isUrgent && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200/80 px-2 py-0.5 text-xs font-bold text-rose-700 animate-pulse">
                  <Zap className="h-3 w-3 fill-rose-500 text-rose-500" />
                  {t('instantHire.urgentStartsToday', 'URGENT • STARTS TODAY')}
                </span>
              )}

              {/* Job Track Badge */}
              {job.jobType === 'skilled' ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                  {t('worker.skilledTrack')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                  {t('worker.localTrack')}
                </span>
              )}

              <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                {translateTrade(job.requiredSkill)}
              </span>
              {workFormatKey !== 'one_time' && (
                <span className="inline-flex items-center rounded-lg bg-teal-50 border border-teal-200/80 px-2 py-0.5 text-xs font-semibold text-teal-800">
                  {workFormatKey === 'monthly_recurring'
                    ? t('inclusive.formats.monthlyShort', 'Monthly')
                    : t('inclusive.formats.partTimeShort', 'Part-Time')}
                </span>
              )}
              {job.workersNeeded && job.workersNeeded > 1 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  <Users className="h-3 w-3" />
                  {Math.max(0, job.workersNeeded - (job.hiredCount || 0))} / {job.workersNeeded} {t('common.spots')}
                </span>
              )}
              <MatchScoreBadge matchMeta={job.matchMeta} />
            </div>
            {job.title && (
              <h3 className="mt-2 text-base font-bold text-gray-900 sm:text-lg">
                {job.title}
              </h3>
            )}
          </div>
          <div className="flex items-center rounded-xl bg-emerald-50 px-3 py-1.5 text-right font-bold text-emerald-700 shrink-0">
            <IndianRupee className="h-4 w-4 shrink-0" />
            <span className="text-base sm:text-lg">
              {job.dailyWage?.toLocaleString('en-IN')}
            </span>
            <span className="ml-1 text-xs font-normal text-emerald-600">
              {t(`offer.shortUnits.${payUnitKey}`, '/day')}
            </span>
          </div>
        </div>

        {/* Employer & Distance Meta */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500 sm:text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {employerType === 'company' ? (
              <Building2 className="h-4 w-4 text-gray-400" />
            ) : (
              <User className="h-4 w-4 text-gray-400" />
            )}
            <span className="font-medium text-gray-700">{employerName}</span>
            {job.employer?.role !== 'admin' &&
              (employerType !== 'company' ||
                ['verified_family', 'female_employer', 'individual'].includes(
                  job.employer?.employerProfile?.employerHouseholdType
                )) && (
                <GenderBadge gender={job.employer?.gender} role={job.employer?.role} />
              )}
            {job.employer?.employerProfile?.totalRatings > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {Number(job.employer.employerProfile.timelyPaymentAvg || job.employer.employerProfile.averageRating || 0).toFixed(1)}{' '}
                {t('trustProof.timelyPayBadge', 'Timely Pay')}
              </span>
            )}
          </div>

          {distanceText && (
            <div className="flex items-center gap-1.5 font-medium text-blue-600">
              <MapPin className="h-4 w-4 shrink-0 text-blue-500" />
              <span>{distanceText}</span>
              {lat !== undefined && lng !== undefined && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={t('common.viewOnGoogleMaps')}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-md px-1.5 py-0.5 ml-1 transition shadow-xs"
                >
                  <span>{t('worker.viewOnMap')}</span>
                  <ExternalLink className="h-2.5 w-2.5 opacity-80" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Compensation, Shift Timing & Perks Strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {payoutKey === 'same_day_upi_cash' ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200/85 px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
              <Wallet className="h-3 w-3 shrink-0 text-[#16A34A]" />
              <span>{payoutLabel}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200/85 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              <Calendar className="h-3 w-3 shrink-0 text-slate-500" />
              <span>{payoutLabel}</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50/90 border border-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            <ShiftTimingIcon timingKey={timingKey} className="h-3 w-3 shrink-0 text-amber-600" />
            <span>{timingLabel}</span>
          </span>

          {job.employer?.employerSafetyStats?.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              <ShieldCheck className="h-3 w-3 shrink-0 text-[#16A34A]" />
              <span>
                {t('safety.safetyBadgeLabel', {
                  rating: Number(job.employer.employerSafetyStats.avgRating || 0).toFixed(1),
                  onTimePct: Math.round(job.employer.employerSafetyStats.onTimePaymentPct || 0),
                  defaultValue: `★ ${Number(job.employer.employerSafetyStats.avgRating || 0).toFixed(1)} Safety · ${Math.round(job.employer.employerSafetyStats.onTimePaymentPct || 0)}% On-Time Pay`,
                })}
              </span>
            </span>
          )}

          {job.employer?.role !== 'admin' && (job.employer?.performanceStats?.reviewCount || 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
              <span>
                {t('ratings.badgeLabel', {
                  rating: Number(job.employer.performanceStats.avgRating || 0).toFixed(1),
                  count: job.employer.performanceStats.reviewCount,
                  defaultValue: `★ ${Number(job.employer.performanceStats.avgRating || 0).toFixed(1)} (${job.employer.performanceStats.reviewCount})`,
                })}
              </span>
            </span>
          )}

          {job.employer?.role !== 'admin' && Number(job.employer?.unpaidDisputeStrikes || 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200/90 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              <AlertTriangle className="h-3 w-3 shrink-0 text-rose-600" />
              <span>
                {t('dispute.strikeWarningBadge', {
                  count: job.employer.unpaidDisputeStrikes,
                  defaultValue: `${job.employer.unpaidDisputeStrikes} Unpaid Dispute Strike(s)`,
                })}
              </span>
            </span>
          )}

          {job.employer?.role !== 'admin' &&
            (job.employer?.employerProfile?.employerHouseholdType === 'verified_family' ||
              job.employer?.employerProfile?.employerHouseholdType === 'female_employer') && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200/80 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                <ShieldCheck className="h-3 w-3 shrink-0 text-teal-600" />
                <span>
                  {job.employer.employerProfile.employerHouseholdType === 'female_employer'
                    ? t('inclusive.household.femaleEmployerBadge', 'Female Employer')
                    : t('inclusive.household.verifiedFamilyBadge', 'Verified Family')}
                </span>
              </span>
            )}

          {job.comfortPreference === 'female_preferred' || job.comfortPreference === 'male_preferred' ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 border border-violet-200/80 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
              <span>{t(`inclusive.comfort.${job.comfortPreference}`, job.comfortPreference)}</span>
            </span>
          ) : job.isInHomeJob ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200/85 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <span>{t('inclusive.comfort.openToAllBadge', 'Open to All')}</span>
            </span>
          ) : null}

          {job.pairFriendly && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200/80 px-2 py-0.5 text-[11px] font-bold text-teal-800">
              <Users className="h-3 w-3 shrink-0 text-teal-600" />
              <span>{t('pairWork.badgeShort', 'Pair-Friendly (2)')}</span>
            </span>
          )}

          {job.workMode === 'home_based' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              <Home className="h-3 w-3 shrink-0 text-emerald-600" />
              <span>{t('workMode.homeBased', 'Home-Based')}</span>
            </span>
          )}

          {job.workMode === 'remote' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
              <Laptop className="h-3 w-3 shrink-0 text-indigo-600" />
              <span>{t('workMode.remoteWfh', 'Remote / WFH')}</span>
            </span>
          )}

          {job.careerRestartFriendly && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200/80 px-2 py-0.5 text-[11px] font-bold text-teal-800">
              <Sparkles className="h-3 w-3 shrink-0 text-teal-600" />
              <span>{t('careerRestart.badge', 'Career Restart Friendly')}</span>
            </span>
          )}

          {job.isAddressUnlocked && job.exactAddress ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 max-w-full min-w-0">
              <MapPin className="h-3 w-3 shrink-0 text-[#16A34A]" />
              <span className="truncate max-w-full sm:max-w-[220px]">{job.exactAddress}</span>
            </span>
          ) : job.hasExactAddress && !job.isAddressUnlocked ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200/90 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <Lock className="h-3 w-3 shrink-0 text-slate-500" />
              <span>{t('safety.addressLockedBadge', 'Exact address unlocks after confirmation')}</span>
            </span>
          ) : null}

          {job.timeSlot && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200/80 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
              <Clock className="h-3 w-3 shrink-0 text-sky-600" />
              <span>{job.timeSlot}</span>
            </span>
          )}

          {jobPerks.map((perkKey) => (
            <span
              key={perkKey}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200/85 px-2 py-0.5 text-[11px] font-medium text-slate-600"
            >
              <PerkIcon perkKey={perkKey} className="h-3 w-3 shrink-0 text-slate-500" />
              <span>{t(`shiftPerks.${perkKey}`, perkKey)}</span>
            </span>
          ))}
        </div>

        {/* Job Description */}
        {job.description && (
          <p className="mt-3 text-xs text-gray-600 line-clamp-3 sm:text-sm leading-relaxed">
            {job.description}
          </p>
        )}
      </div>

      {/* Footer Action */}
      <div className="mt-auto pt-4 border-t border-stone-200/60 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Briefcase className="h-3.5 w-3.5" />
            <span className="capitalize">{job.status === 'open' ? t('common.open') : job.status}</span>
          </div>

          {/* Get Directions button */}
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={t('common.directions')}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition"
            >
              <Navigation className="h-3.5 w-3.5" />
              {t('common.directions')}
            </a>
          )}

          {/* Direct Call & WhatsApp (When authorized by urgent mode or accepted/shortlisted status) */}
          {contactInfo?.valid && (
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={contactInfo.telHref}
                onClick={(e) => e.stopPropagation()}
                title={t('instantHire.callNow', 'Call Now')}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t('instantHire.callNow', 'Call')}</span>
              </a>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={t('instantHire.whatsApp', 'WhatsApp')}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#25D366]/10 border border-[#25D366]/40 px-2.5 py-1.5 text-xs font-semibold text-[#128C7E] hover:bg-[#25D366]/20 transition"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                  <span>{t('instantHire.whatsApp', 'WhatsApp')}</span>
                </a>
              )}
            </div>
          )}

          {onReport && job.employer && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReport(job);
              }}
              title={t('safety.reportModalTitle', 'Report Safety / Harassment')}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
              <span>{t('safety.reportBtn', 'Report')}</span>
            </button>
          )}
        </div>

        {onApply && (
          isApplied ? (
            <button
              disabled
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-4 py-2 text-xs font-semibold text-emerald-700 sm:text-sm cursor-default"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t('common.applied')}
            </button>
          ) : (
            <button
              onClick={handleApply}
              disabled={applying || job.status !== 'open'}
              className="min-h-[36px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-95 disabled:opacity-60 disabled:pointer-events-none sm:text-sm"
            >
              {applying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('common.applying')}
                </>
              ) : (
                t('common.applyNow')
              )}
            </button>
          )
        )}
      </div>
    </div>
  );
}
