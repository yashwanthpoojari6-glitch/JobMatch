import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTranslatedTrade } from '../i18n/tradeTranslator';
import LanguageSwitcher from '../components/LanguageSwitcher';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl, handleMediaImgError } from '../utils/mediaUrl';
import { buildWhatsAppUrl, normalizeIndianPhone } from '../utils/contactLinks';
import { getPublicDisplayName } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import { useResolvedLocation } from '../utils/locationFormat';
import { QRCodeSVG } from 'qrcode.react';
import UserAvatar from '../components/UserAvatar';
import FollowButton from '../components/FollowButton';
import CompactAudioPlayer from '../components/CompactAudioPlayer';
import ModalPortal from '../components/ModalPortal';
import { ProfilePageSkeleton } from '../components/Skeletons';
import {
  ShieldCheck,
  Phone,
  MapPin,
  IndianRupee,
  Award,
  CheckCircle2,
  Share2,
  Copy,
  Check,
  Volume2,
  Film,
  X,
  Briefcase,
  Star,
  ThumbsUp,
  Loader2,
  ArrowLeft,
  Hammer,
  Lock,
  MessageSquare,
  MessageCircle,
  QrCode,
  IdCard,
} from 'lucide-react';

const DASHBOARD_BY_ROLE = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

const ENDORSEMENT_OPTIONS = [
  { key: 'onTime', labelKey: 'workerEco.onTimeArrival', fallback: 'On-Time Arrival' },
  { key: 'cleanWork', labelKey: 'workerEco.cleanWork', fallback: 'Clean Work' },
  { key: 'fairPricing', labelKey: 'workerEco.fairPricing', fallback: 'Fair Pricing' },
  { key: 'repeatHires', labelKey: 'workerEco.wouldHireAgain', fallback: 'Would Hire Again' },
];

export default function PublicWorkerPass() {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const { id } = useParams();
  const { user } = useAuth();
  const isEmployerOrAdmin = user?.role === 'employer' || user?.role === 'admin';

  const [worker, setWorker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);

  const [endorseModalOpen, setEndorseModalOpen] = useState(false);
  const [selectedEndorsements, setSelectedEndorsements] = useState(['onTime']);
  const [endorsing, setEndorsing] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [banner, setBanner] = useState(null);
  const resolvedPassLoc = useResolvedLocation(worker, '');

  useEffect(() => {
    let cancelled = false;
    const fetchWorkerPass = async () => {
      try {
        const res = await API.get(`/workers/public/${id}`);
        if (!cancelled && res.data?.success) {
          setWorker(res.data.data);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || t('workerEco.loadPassFail', 'Unable to load Digital Work Pass.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchWorkerPass();
    return () => {
      cancelled = true;
    };
  }, [id, t]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [banner]);

  const toggleEndorsementKey = (key) => {
    setSelectedEndorsements((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmitEndorsement = async () => {
    if (selectedEndorsements.length === 0 || endorsing) return;
    setEndorsing(true);
    try {
      const res = await API.post(`/workers/${id}/endorse`, { tags: selectedEndorsements });
      if (res.data?.success) {
        setWorker((prev) =>
          prev
            ? {
              ...prev,
              endorsements: res.data.endorsements,
              reliabilityScore: res.data.reliabilityScore,
            }
            : prev
        );
        setEndorseModalOpen(false);
        setBanner({ type: 'success', message: res.data.message });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || t('workerEco.endorseFail', 'Failed to submit endorsement.'),
      });
    } finally {
      setEndorsing(false);
    }
  };

  const handleVerifySample = async (sampleId) => {
    if (verifyingId) return;
    setVerifyingId(sampleId);
    try {
      const res = await API.patch(`/workers/${id}/work-samples/${sampleId}/verify`);
      if (res.data?.success) {
        setWorker((prev) =>
          prev
            ? {
              ...prev,
              workSamples: res.data.workSamples,
              reliabilityScore: res.data.reliabilityScore,
            }
            : prev
        );
        setBanner({ type: 'success', message: t('workerEco.sampleVerifiedMsg', 'Work sample verified!') });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || t('workerEco.sampleVerifyFail', 'Failed to verify work sample.'),
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const pageUrl = window.location.href;
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <ProfilePageSkeleton />
      </div>
    );
  }

  if (error || !worker) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
          <h1 className="text-lg font-extrabold text-slate-900">{t('workerEco.passNotFound', 'Work Pass Not Found')}</h1>
          <p className="text-sm text-slate-500">{error || t('workerEco.passUnavailable', 'This worker profile is unavailable.')}</p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('workerEco.backToJobMatch', 'Back to JobMatch')}
          </Link>
        </div>
      </div>
    );
  }

  const workerName = getPublicDisplayName(worker, 'Worker');
  const rc = worker.rateCard || {};
  const primaryTrade = toTitleCase(
    worker.primaryTrade || rc.primaryTrade || worker.localTrades?.[0] || ''
  );
  const secondaryTrades = (
    Array.isArray(worker.secondaryTrades) && worker.secondaryTrades.length > 0
      ? worker.secondaryTrades
      : Array.isArray(rc.secondaryTrades)
        ? rc.secondaryTrades
        : []
  ).map(toTitleCase);
  const dailyRate = Number(worker.dailyRate ?? rc.dailyRate ?? 0);
  const hourlyRate = Number(worker.hourlyRate ?? rc.hourlyRate ?? 0);
  const experienceYears = Number(worker.experienceYears ?? rc.experienceYears ?? 0);
  const completedJobsCount = Number(
    worker.completedJobsCount ?? worker.completedShiftsCount ?? 0
  );
  const rateNegotiable =
    typeof worker.rateNegotiable === 'boolean'
      ? worker.rateNegotiable
      : typeof rc.rateNegotiable === 'boolean'
        ? rc.rateNegotiable
        : true;
  const publicPassUrl = `${window.location.origin}/worker/${worker._id}`;
  const rateText = [
    dailyRate > 0 ? `₹${dailyRate}/day` : '',
    hourlyRate > 0 ? `₹${hourlyRate}/hr` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const contact = normalizeIndianPhone(worker.phone);
  const whatsappHireUrl = worker.phone
    ? buildWhatsAppUrl(
      worker.phone,
      `Hello ${worker.name}, I saw your JobMatch Digital Work Pass and would like to discuss a shift.`
    )
    : '';
  const whatsappSharePassUrl = `https://wa.me/?text=${encodeURIComponent(
    `Verified JobMatch Digital Work Pass: ${worker.name}${primaryTrade ? ` (${primaryTrade})` : ''}${experienceYears > 0 ? ` • ${experienceYears}+ yrs exp` : ''}${rateText ? ` • ${rateText}` : ''}. View Work Pass & Voice Intro: ${publicPassUrl}`
  )}`;

  const isLocked = Boolean(worker.isLocked);
  const endorsements = worker.endorsements || {};
  const reliabilityScore = worker.reliabilityScore ?? 50;
  const samples = Array.isArray(worker.workSamples) ? worker.workSamples : [];

  if (isLocked) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] pb-14">
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 py-4 flex items-center justify-between">
            <Link
              to={user ? '/' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {user ? t('common.dashboard', 'Dashboard') : t('workerEco.jobMatchHome', 'JobMatch Home')}
            </Link>
            <div className="flex items-center gap-2.5">
              <LanguageSwitcher variant="light" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {t('privacy.privateWorkPass', 'Private Work Pass')}
              </span>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 pt-8 space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <UserAvatar src={worker.avatarUrl} name={worker.name} size="xl" />
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">{worker.name}</h1>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    {t('sidebar.roleWorker', 'Worker')}
                  </span>
                  <span>{worker.followersCount || 0} {t('social.followers', 'Followers')}</span>
                  <span>•</span>
                  <span>{worker.followingCount || 0} {t('social.following', 'Following')}</span>
                </div>
              </div>
            </div>
            {user ? (
              <FollowButton
                targetUserId={worker._id}
                initialStatus={worker.followStatus}
              />
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
              >
                {t('privacy.signInToFollow', 'Sign in to Follow')}
              </Link>
            )}
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3 shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-300 bg-slate-50 text-slate-700">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">{t('privacy.thisWorkPassPrivate', 'This Work Pass is Private')}</h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-500">
              {t('privacy.privateWorkPassDesc', 'This Work Pass is Private — Log in to JobMatch and follow this worker to view their rates and contact details.')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14">
      {banner && (
        <div
          className={`fixed bottom-5 right-5 z-[60] rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
        >
          {banner.message}
        </div>
      )}

      {/* Top Executive Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to={user ? '/' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {user ? t('common.dashboard', 'Dashboard') : t('workerEco.jobMatchHome', 'JobMatch Home')}
            </Link>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#16A34A]">
              {t('workerEco.digitalWorkPass', 'Digital Work Pass')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher variant="light" />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t('workerEco.copied', 'Copied') : t('workerEco.copyLink', 'Copy Link')}
            </button>
            <a
              href={whatsappSharePassUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
            >
              <Share2 className="h-3.5 w-3.5 text-emerald-600" />
              {t('workerEco.sharePassBtn', 'Share Pass')}
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 space-y-6">
        {/* Hero Identity Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <UserAvatar src={worker.avatarUrl} name={worker.name} size="xl" />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{workerName}</h1>
                  {worker.isPhoneVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {t('workerEco.tenDigitVerified', '10-Digit Verified')}
                    </span>
                  )}
                  {worker.isVerifiedWorker && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {t('workerEco.idVerified', 'ID Verified')}
                    </span>
                  )}
                  {worker.hasEShramCard && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <IdCard className="h-3.5 w-3.5 text-emerald-600" />
                      {t('welfare.eshramProfile.badge', 'e-Shram Registered')}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    <span
                      className={`h-2 w-2 rounded-full ${worker.isAvailableNow ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                    />
                    {worker.isAvailableNow ? t('instantHire.availableNow', 'Available Now') : t('workerEco.currentlyBooked', 'Currently Booked')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  {primaryTrade && (
                    <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                      <Hammer className="h-3.5 w-3.5 text-amber-600" />
                      {translateTrade(primaryTrade)}
                    </span>
                  )}
                  {(resolvedPassLoc.label || worker.pincode) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {[resolvedPassLoc.label, worker.pincode].filter(Boolean).join(' • ')}
                    </span>
                  )}
                  <span>
                    {t('workerEco.expAndJobs', { years: experienceYears || 0, jobs: completedJobsCount, defaultValue: '{{years}}+ yrs experience • {{jobs}} jobs completed' })}
                  </span>
                  {worker.totalRatings > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(worker.averageRating).toFixed(1)} ({worker.totalRatings})
                    </span>
                  )}
                </div>

                {worker.bio && <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">{worker.bio}</p>}
              </div>
            </div>

            {/* Reliability Score + Actions */}
            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center md:text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-center md:justify-end gap-1">
                  <Award className="h-3.5 w-3.5 text-emerald-600" />
                  {t('workerEco.reliabilityScoreLabel', 'Reliability Score')}
                </span>
                <p className="text-2xl font-extrabold text-slate-900 leading-tight">
                  {reliabilityScore}
                  <span className="text-xs font-bold text-slate-500">/100</span>
                </p>
              </div>

              <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                {contact.valid && (
                  <a
                    href={contact.telHref}
                    className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
                  >
                    <Phone className="h-3.5 w-3.5 text-slate-600" />
                    {t('common.call', 'Call')}
                  </a>
                )}
                {whatsappHireUrl && (
                  <a
                    href={whatsappHireUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    {t('common.whatsapp', 'WhatsApp')}
                  </a>
                )}
                <Link
                  to={
                    user
                      ? `${DASHBOARD_BY_ROLE[user.role] || '/'}?tab=messages&chatWith=${worker._id}`
                      : '/login'
                  }
                  className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {t('workerEco.messageOnJobMatch', 'Message on JobMatch')}
                </Link>
                {isEmployerOrAdmin && (
                  <button
                    type="button"
                    onClick={() => setEndorseModalOpen(true)}
                    className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
                  >
                    <ThumbsUp className="h-3.5 w-3.5 text-amber-600" />
                    {t('workerEco.endorseWorker', 'Endorse Worker')}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Endorsement Pills */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            {ENDORSEMENT_OPTIONS.map((opt) => (
              <span
                key={opt.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>{t(opt.labelKey, opt.fallback)}:</span>
                <strong className="text-slate-900">{endorsements[opt.key] || 0}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Rate Card, Voice Intro & Scannable QR Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-[#16A34A]" />
                {t('workerEco.transparentRateCard', 'Transparent Rate Card & Trades')}
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${rateNegotiable
                    ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`}
              >
                {rateNegotiable ? t('workerEco.ratesNegotiable', 'Rates Negotiable') : t('common.fixedRate', 'Fixed Rate')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                <span className="text-[10px] font-bold uppercase text-emerald-700">{t('workerEco.dailyRate', 'Daily Rate')}</span>
                <p className="text-base font-extrabold text-emerald-900 mt-0.5">
                  {dailyRate > 0 ? `₹${dailyRate} ${t('common.perDayShort', '/day')}` : t('common.negotiable', 'Negotiable')}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.hourlyRate', 'Hourly Rate')}</span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {hourlyRate > 0 ? `₹${hourlyRate} ${t('common.perHourShort', '/hr')}` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.experience', 'Experience')}</span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {experienceYears > 0 ? t('common.yrsPlus', { count: experienceYears, defaultValue: '{{count}}+ yrs' }) : t('common.fresher', 'Fresher')}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.completedJobs', 'Completed Jobs')}</span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {completedJobsCount}
                </p>
              </div>
            </div>

            {(primaryTrade || secondaryTrades.length > 0 || worker.localTrades?.length > 0) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Array.from(
                  new Set(
                    [
                      primaryTrade,
                      ...secondaryTrades,
                      ...(worker.localTrades || []).map(toTitleCase),
                    ].filter(Boolean)
                  )
                ).map((trade) => (
                  <span
                    key={trade}
                    className="rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                  >
                    {translateTrade(trade)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Scannable QR Code Card */}
          <div className="md:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col sm:flex-row items-center gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs shrink-0">
              <QRCodeSVG value={publicPassUrl} size={120} level="M" includeMargin />
            </div>
            <div className="space-y-2.5 text-center sm:text-left min-w-0 flex-1">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#15803D]">
                <QrCode className="h-4 w-4" />
                <span>{t('workerEco.scanWorkPass', 'Scan Work Pass')}</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {t('workerEco.scanQrDesc', { name: worker.name, defaultValue: "Scan this QR code on-site to verify {{name}}'s rates, phone status, and work history." })}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t('workerEco.copied', 'Copied') : t('workerEco.copyPassLink', 'Copy Pass Link')}
                </button>
                <a
                  href={whatsappSharePassUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition"
                >
                  <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                  {t('workerEco.shareOnWhatsapp', 'Share on WhatsApp')}
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-12 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#16A34A]" />
                {t('workerEco.voiceIntroTitle', '15-Second Voice Intro')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('workerEco.listenIntroDesc', { name: worker.name, defaultValue: "Listen directly to {{name}}'s trade intro before calling." })}
              </p>
            </div>
            {worker.voiceIntroUrl ? (
              <CompactAudioPlayer
                src={worker.voiceIntroUrl}
                duration={worker.voiceIntroDuration}
                label={t('workerEco.voiceIntroTitle', '15-Second Voice Intro')}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                {t('workerEco.noVoiceIntroYet', 'Voice introduction not recorded yet.')}
              </div>
            )}
          </div>
        </div>

        {/* Proof-of-Work Gallery */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#16A34A]" />
              {t('workerEco.proofGalleryTitle', { count: samples.length, defaultValue: 'Proof-of-Work Gallery ({{count}})' })}
            </h2>
          </div>

          {samples.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
              {t('workerEco.noSamplesYet', 'No completed job photos or videos uploaded yet.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {samples.map((sample, idx) => (
                <div
                  key={sample._id || idx}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between"
                >
                  <div
                    onClick={() => setLightboxItem(sample)}
                    className="relative h-44 w-full cursor-pointer bg-slate-100 overflow-hidden"
                  >
                    {sample.mediaType === 'video' ? (
                      <video
                        src={resolveMediaUrl(sample.mediaUrl)}
                        className="h-full w-full object-cover"
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(sample.mediaUrl)}
                        alt={sample.caption || sample.tradeTag}
                        onError={handleMediaImgError}
                        className="h-full w-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                      {sample.mediaType === 'video' && <Film className="h-3 w-3" />}
                      {sample.tradeTag ? translateTrade(sample.tradeTag) : t('workerEco.tradeWorkFallback', 'Trade Work')}
                    </span>
                    {sample.verifiedByEmployer && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <ShieldCheck className="h-3 w-3" />
                        {t('workerEco.verifiedWork', 'Verified Work')}
                      </span>
                    )}
                  </div>

                  <div className="p-3 flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-700 line-clamp-2">
                      {sample.caption || t('workerEco.completedSiteWork', 'Completed site work')}
                    </p>
                    {isEmployerOrAdmin && sample._id && !sample.verifiedByEmployer && (
                      <button
                        type="button"
                        onClick={() => handleVerifySample(sample._id)}
                        disabled={verifyingId === sample._id}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition disabled:opacity-60"
                      >
                        {verifyingId === sample._id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        {t('workerEco.verifyWork', 'Verify Work')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Endorse Worker Modal */}
      {endorseModalOpen && (
        <ModalPortal onClose={() => setEndorseModalOpen(false)}>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
            onClick={() => setEndorseModalOpen(false)}
          >
            <div
              className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">{t('workerEco.endorseTitle', { name: worker.name, defaultValue: 'Endorse {{name}}' })}</h3>
                <button
                  type="button"
                  onClick={() => setEndorseModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {t('workerEco.endorseDesc', { name: worker.name, defaultValue: "Tap one or more badges to boost {{name}}'s Reliability Score:" })}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {ENDORSEMENT_OPTIONS.map((opt) => {
                  const active = selectedEndorsements.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleEndorsementKey(opt.key)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold text-left transition ${active
                          ? 'border-[#16A34A] bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      {t(opt.labelKey, opt.fallback)}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleSubmitEndorsement}
                disabled={selectedEndorsements.length === 0 || endorsing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {endorsing && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('workerEco.submitEndorsement', 'Submit 1-Tap Endorsement')}
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Lightbox */}
      {lightboxItem && (
        <ModalPortal onClose={() => setLightboxItem(null)}>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
            onClick={() => setLightboxItem(null)}
          >
            <div
              className="relative max-w-2xl w-full max-h-[90dvh] rounded-2xl bg-white overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={t('workerEco.closeLightbox', 'Close lightbox')}
                className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/70 p-1.5 text-white"
              >
                <X className="h-4 w-4" />
              </button>
              {lightboxItem.mediaType === 'video' ? (
                <video
                  src={resolveMediaUrl(lightboxItem.mediaUrl)}
                  controls
                  autoPlay
                  className="max-h-[75vh] w-full bg-black"
                />
              ) : (
                <img
                  src={resolveMediaUrl(lightboxItem.mediaUrl)}
                  alt={lightboxItem.caption || lightboxItem.tradeTag}
                  onError={handleMediaImgError}
                  className="max-h-[75vh] w-full object-contain bg-slate-900"
                />
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
