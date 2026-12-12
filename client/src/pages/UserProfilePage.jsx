import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl, handleMediaImgError } from '../utils/mediaUrl';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../utils/contactLinks';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import { formatLocationLabel } from '../utils/locationFormat';
import UserAvatar from '../components/UserAvatar';
import FollowButton from '../components/FollowButton';
import CompactAudioPlayer from '../components/CompactAudioPlayer';
import LanguageSwitcher from '../components/LanguageSwitcher';
import SafetyReportModal from '../components/SafetyReportModal';
import GenderBadge from '../components/GenderBadge';
import LoyaltyCard, { LoyaltyTierPill } from '../components/LoyaltyCard';
import { getLoyaltyTierMeta } from '../utils/loyalty';
import { ProfilePageSkeleton } from '../components/Skeletons';
import {
  ArrowLeft,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Award,
  Phone,
  Mail,
  MapPin,
  IndianRupee,
  Briefcase,
  Building2,
  GraduationCap,
  Code2,
  ExternalLink,
  CheckCircle2,
  Star,
  AlertTriangle,
  Hammer,
  Film,
  MessageSquare,
  MessageCircle,
  FileText,
  Share2,
  Pencil,
  Check,
  IdCard,
  Sparkles,
  Users,
} from 'lucide-react';

const ROLE_BADGES = {
  worker: 'bg-slate-100 text-slate-700 border-slate-200',
  employer: 'bg-blue-50 text-blue-700 border-blue-200',
  student: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  admin: 'bg-amber-50 text-amber-800 border-amber-200',
};

const DASHBOARD_BY_ROLE = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

export default function UserProfilePage() {
  const { t } = useTranslation();
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: viewer } = useAuth();
  const roleLabelMap = {
    worker: t('sidebar.roleWorker', 'Worker'),
    employer: t('sidebar.roleEmployer', 'Employer'),
    student: t('sidebar.roleStudent', 'Student Dev'),
    admin: t('sidebar.roleAdmin', 'Admin'),
  };

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [safetyReportOpen, setSafetyReportOpen] = useState(false);
  const [reportBanner, setReportBanner] = useState('');
  const [reviewsData, setReviewsData] = useState({ stats: null, reviews: [] });
  const [activeTab, setActiveTab] = useState('overview');
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadProfile = async () => {
      try {
        const [res, revRes] = await Promise.allSettled([
          API.get(`/users/${userId}/profile`),
          API.get(`/reviews/user/${userId}`),
        ]);
        if (!cancelled && res.status === 'fulfilled' && res.value.data?.success) {
          setData(res.value.data);
          setError('');
        } else if (!cancelled && res.status === 'rejected') {
          setError(
            res.reason?.response?.data?.message ||
              t('publicProfile.loadProfileFail', 'Unable to load profile.')
          );
        }
        if (!cancelled && revRes.status === 'fulfilled' && revRes.value.data?.success) {
          setReviewsData({
            stats: revRes.value.data.stats || null,
            reviews: revRes.value.data.reviews || [],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              t('publicProfile.loadProfileFail', 'Unable to load profile.')
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [userId, t]);

  const handleFollowToggle = ({ followStatus, targetFollowersCount }) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        followStatus,
        profile: {
          ...prev.profile,
          followStatus,
          followersCount:
            typeof targetFollowersCount === 'number'
              ? targetFollowersCount
              : prev.profile?.followersCount || 0,
        },
      };
    });
    API.get(`/users/${userId}/profile`)
      .then((res) => {
        if (res.data?.success) setData(res.data);
      })
      .catch(() => {});
  };

  const handleShareProfile = async () => {
    try {
      const shareUrl = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: `${getPublicDisplayName(data?.profile)} — JobMatch`, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      }
    } catch {
      // User dismissed share sheet
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <ProfilePageSkeleton />
      </div>
    );
  }

  if (error || !data?.profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
          <h1 className="text-lg font-extrabold text-slate-900">
            {t('publicProfile.profileUnavailable', 'Profile Unavailable')}
          </h1>
          <p className="text-sm text-slate-500">
            {error || t('publicProfile.profileUnavailableDesc', 'This profile could not be loaded.')}
          </p>
          <button
            type="button"
            onClick={() => navigate(DASHBOARD_BY_ROLE[viewer?.role] || '/')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('publicProfile.backToDashboard', 'Back to Dashboard')}
          </button>
        </div>
      </div>
    );
  }

  const profile = data.profile;
  const scorecard = data.scorecard;
  const recentPosts = Array.isArray(data.recentPosts) ? data.recentPosts : [];
  const isLocked = Boolean(data.isLocked);
  const isSelf = Boolean(viewer?._id && String(viewer._id) === String(profile._id));
  const isAdminViewer = viewer?.role === 'admin';
  const displayName = getPublicDisplayName(profile);
  const displayAvatar = getPublicAvatar(profile);
  const formattedProfileLocation = formatLocationLabel(profile);
  const contact = normalizeIndianPhone(profile.phone);
  const whatsappUrl = profile.phone
    ? buildWhatsAppUrl(profile.phone, `Hello ${displayName}, I connected with you on JobMatch.`)
    : '';

  const loyaltyPoints = Number(profile.loyaltyPoints || 0);
  const loyaltyMeta = getLoyaltyTierMeta(loyaltyPoints);
  const avgRating = Number(reviewsData.stats?.avgRating || profile.performanceStats?.avgRating || 0);
  const reviewCount = Number(reviewsData.stats?.reviewCount || profile.performanceStats?.reviewCount || 0);
  const completedCount =
    profile.role === 'worker'
      ? Number(profile.workerProfile?.completedShiftsCount || 0)
      : profile.role === 'employer'
        ? Number(profile.employerProfile?.completedShiftsCount || 0)
        : Number(profile.studentProfile?.arenaScore || 0);

  const isHouseholdVerified =
    profile.role === 'employer' &&
    ['verified_family', 'female_employer'].includes(
      profile.employerHouseholdType || profile.employerProfile?.employerHouseholdType
    );

  const contentTabs = [
    { id: 'overview', label: t('profile.tabs.overviewSkills', 'Overview & Skills') },
    { id: 'work', label: t('profile.tabs.workActivity', 'Work & Activity') },
    ...(profile.role !== 'admin'
      ? [{ id: 'reviews', label: `${t('profile.tabs.reviews', 'Reviews')} (${reviewCount})` }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14">
      {/* Top Utility Navigation */}
      <div className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              window.history.length > 1
                ? navigate(-1)
                : navigate(DASHBOARD_BY_ROLE[viewer?.role] || '/')
            }
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('common.back', 'Back')}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <LanguageSwitcher variant="light" />
            <Link
              to={DASHBOARD_BY_ROLE[viewer?.role] || '/'}
              className="text-xs font-extrabold text-[#16A34A] hover:underline whitespace-nowrap"
            >
              {t('publicProfile.goToDashboard', 'Go to Dashboard')}
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-5 space-y-5">
        {/* ================================================================ */}
        {/* HERO HEADER CARD WITH EMERALD COVER STRIP                        */}
        {/* ================================================================ */}
        <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {/* Cover Banner */}
          <div className="h-24 sm:h-28 bg-gradient-to-r from-emerald-600 to-teal-600 relative">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />
          </div>

          <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0">
            {/* Overlapping Avatar + White-Area Identity & Right Action Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start gap-0 sm:gap-4 min-w-0 flex-1">
                <div className="-mt-10 sm:-mt-12 relative z-10 w-fit shrink-0 ring-4 ring-white rounded-full bg-white shadow-md">
                  <UserAvatar src={displayAvatar} name={displayName} size="2xl" />
                </div>
                <div className="pt-3 sm:pt-4 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 break-words">
                      {displayName}
                    </h1>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                        ROLE_BADGES[profile.role] || ROLE_BADGES.worker
                      }`}
                    >
                      {roleLabelMap[profile.role] || profile.role}
                    </span>
                  </div>
                </div>
              </div>

              {/* Header Primary Actions */}
              <div className="sm:pt-4 flex flex-wrap items-center gap-2 shrink-0">
                {isSelf && profile.role !== 'admin' && (
                  <Link
                    to={`${DASHBOARD_BY_ROLE[profile.role] || '/'}?tab=profile`}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-2xs transition"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t('profile.editProfileBtn', 'Edit Profile')}</span>
                  </Link>
                )}

                {!isSelf && profile.role !== 'admin' && (
                  <FollowButton
                    targetUserId={profile._id}
                    initialStatus={data.followStatus}
                    isFollowedBy={Boolean(profile.isFollowedBy)}
                    onToggle={handleFollowToggle}
                    className="min-h-[38px]"
                  />
                )}

                {!isLocked &&
                  !isSelf &&
                  data.canMessage &&
                  profile.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `${DASHBOARD_BY_ROLE[viewer?.role] || '/'}?tab=messages&chatWith=${profile._id}`
                        )
                      }
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{t('common.message', 'Message')}</span>
                    </button>
                  )}

                {!isLocked && profile.role !== 'admin' && (
                  <button
                    type="button"
                    onClick={handleShareProfile}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
                  >
                    {copiedShare ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 text-slate-500" />
                    )}
                    <span>
                      {copiedShare
                        ? t('common.copied', 'Copied!')
                        : t('common.share', 'Share')}
                    </span>
                  </button>
                )}

                {!isSelf && viewer?._id && profile.role !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => setSafetyReportOpen(true)}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 transition"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                    <span>{t('safety.reportBtn', 'Report')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Identity Badges & Contact Row */}
            <div className="mt-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {profile.role === 'admin' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t('publicProfile.officialAdmin', 'Official Admin')}
                  </span>
                )}

                {!isLocked && <GenderBadge gender={profile.gender} role={profile.role} />}

                {!isLocked && profile.role !== 'admin' && (
                  <LoyaltyTierPill points={loyaltyPoints} />
                )}

                {!isLocked && profile.workerProfile?.isVerifiedWorker && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    {t('trustProof.verifiedWorker', 'Verified Worker')}
                  </span>
                )}

                {!isLocked && profile.hasEShramCard && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                    <IdCard className="h-3.5 w-3.5 text-teal-600" />
                    {t('welfare.eshramProfile.badge', 'e-Shram Registered')}
                  </span>
                )}

                {!isLocked && isHouseholdVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                    {(profile.employerHouseholdType || profile.employerProfile?.employerHouseholdType) ===
                    'female_employer'
                      ? t('inclusive.household.femaleEmployerBadge', 'Female Employer')
                      : t('inclusive.household.verifiedFamilyBadge', 'Verified Family')}
                  </span>
                )}

                {!isLocked && profile.role !== 'admin' && reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                    {t('ratings.badgeLabel', {
                      rating: avgRating.toFixed(1),
                      count: reviewCount,
                      defaultValue: `★ ${avgRating.toFixed(1)} (${reviewCount})`,
                    })}
                  </span>
                )}

                {!isLocked &&
                  profile.role === 'employer' &&
                  Number(profile.unpaidDisputeStrikes || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                      <AlertTriangle className="h-3 w-3 text-rose-600" />
                      {t('dispute.strikeWarningBadge', {
                        count: profile.unpaidDisputeStrikes,
                        defaultValue: `${profile.unpaidDisputeStrikes} Unpaid Dispute Strike(s)`,
                      })}
                    </span>
                  )}

                {(profile.isPrivate || profile.isPrivateAccount) && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    <Lock className="h-3 w-3" />
                    {t('privacy.privateAccountPill', 'Private Account')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                <span>
                  <strong className="text-slate-900">{profile.followersCount || 0}</strong>{' '}
                  {t('social.followers', 'Followers')}
                </span>
                <span>•</span>
                <span>
                  <strong className="text-slate-900">{profile.followingCount || 0}</strong>{' '}
                  {t('social.following', 'Following')}
                </span>
                {!isLocked && (formattedProfileLocation || profile.pincode) && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#16A34A]" />
                      {[formattedProfileLocation, profile.pincode].filter(Boolean).join(' • ')}
                    </span>
                  </>
                )}
              </div>

              {/* Direct Contact Shortcuts (when unlocked & permitted) */}
              {!isLocked && (contact.valid || whatsappUrl || profile.email) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {contact.valid && (
                    <a
                      href={contact.telHref}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                    >
                      <Phone className="h-3.5 w-3.5 text-slate-600" />
                      <span>{t('common.call', 'Call')}</span>
                    </a>
                  )}
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{t('common.whatsapp', 'WhatsApp')}</span>
                    </a>
                  )}
                  {profile.email && (
                    <a
                      href={`mailto:${profile.email}`}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                    >
                      <Mail className="h-3.5 w-3.5 text-slate-500" />
                      <span>{t('common.email', 'Email')}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ================================================================ */}
        {/* LOCKED PRIVATE PROFILE GUARD OR STRUCTURED CONTENT               */}
        {/* ================================================================ */}
        {isLocked ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3 shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-300 bg-slate-50 text-slate-700">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">
              {t('privacy.accountPrivateTitle', 'This Account is Private')}
            </h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-500">
              {t(
                'privacy.privateAccountCardDesc',
                'Follow this account to see their scorecard, posts, and contact details.'
              )}
            </p>
          </div>
        ) : (
          <>
            {/* Compact 3-Stat Strip (non-admin) */}
            {profile.role !== 'admin' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t('loyalty.statLabel', 'Loyalty Points')}
                    </p>
                    <p className="text-xl font-black text-slate-900 mt-0.5">
                      {loyaltyPoints}{' '}
                      <span className="text-xs font-bold text-slate-500">
                        {t('loyalty.ptsShort', 'pts')}
                      </span>
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-700 truncate">
                      {t(loyaltyMeta.labelKey, loyaltyMeta.fallbackLabel)}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
                    <Award className="h-5 w-5" />
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t('publicProfile.rating', '5-Star Rating')}
                    </p>
                    <p className="text-xl font-black text-slate-900 mt-0.5">
                      {reviewCount > 0 ? avgRating.toFixed(1) : t('common.new', 'New')}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                      {t('ratings.reviewsCount', {
                        count: reviewCount,
                        defaultValue: `${reviewCount} reviews`,
                      })}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-500">
                    <Star className="h-5 w-5 fill-amber-400" />
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {profile.role === 'student'
                        ? t('publicProfile.arenaScore', 'Arena Score')
                        : t('publicProfile.completedShifts', 'Completed Shifts')}
                    </p>
                    <p className="text-xl font-black text-slate-900 mt-0.5">
                      {profile.role === 'student' ? `${completedCount} XP` : completedCount}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                      {profile.followersCount || 0} {t('social.followers', 'Followers')} •{' '}
                      {profile.followingCount || 0} {t('social.following', 'Following')}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 text-slate-600">
                    <Users className="h-5 w-5" />
                  </span>
                </div>
              </div>
            )}

            {/* Structured Two-Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT COLUMN (lg:col-span-4): Loyalty Card + Quick Details */}
              {profile.role !== 'admin' && (
                <div className="lg:col-span-4 space-y-5">
                  <LoyaltyCard
                    points={loyaltyPoints}
                    pointsHistory={profile.pointsHistory || []}
                    showHistory={isSelf || isAdminViewer}
                  />

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {t('profile.quickDetailsTitle', 'Quick Details')}
                    </h2>

                    <div className="space-y-2.5 text-xs">
                      {(formattedProfileLocation || profile.pincode) && (
                        <div className="flex items-start gap-2 text-slate-700">
                          <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {[formattedProfileLocation, profile.pincode].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )}

                      {profile.role === 'worker' && (
                        <div className="flex items-center gap-2 text-slate-700">
                          <CheckCircle2
                            className={`h-4 w-4 shrink-0 ${
                              profile.isAvailableNow ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          />
                          <span className="font-semibold">
                            {profile.isAvailableNow
                              ? t('instantHire.availableNow', 'Available Now')
                              : t('instantHire.bookedToday', 'Booked Today')}
                          </span>
                        </div>
                      )}

                      {profile.role === 'student' && profile.studentProfile?.availability && (
                        <div className="flex items-center gap-2 text-slate-700">
                          <GraduationCap className="h-4 w-4 text-indigo-600 shrink-0" />
                          <span className="font-semibold">{profile.studentProfile.availability}</span>
                        </div>
                      )}

                      {Array.isArray(profile.preferredWorkModes) &&
                        profile.preferredWorkModes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {profile.preferredWorkModes.map((modeKey) => (
                              <span
                                key={modeKey}
                                className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                              >
                                {t(`workMode.${modeKey}`, modeKey)}
                              </span>
                            ))}
                          </div>
                        )}

                      {profile.isCareerRestart && (
                        <div className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800">
                          <Sparkles className="h-3 w-3 text-teal-600" />
                          <span>{t('careerRestart.badge', 'Career Restart Friendly')}</span>
                        </div>
                      )}
                    </div>

                    {profile.role === 'worker' && (
                      <Link
                        to={`/worker/${profile._id}`}
                        className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <span>{t('publicProfile.openFullWorkPass', 'Open Full Digital Work Pass')}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}

                    {profile.role === 'student' &&
                      (profile.resumeUrl || profile.studentProfile?.codingProfiles?.resumeUrl) && (
                        <a
                          href={resolveMediaUrl(
                            profile.resumeUrl || profile.studentProfile?.codingProfiles?.resumeUrl
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition"
                        >
                          <FileText className="h-3.5 w-3.5 text-rose-600" />
                          <span>{t('publicProfile.viewResume', 'View Resume')}</span>
                        </a>
                      )}
                  </div>
                </div>
              )}

              {/* RIGHT COLUMN (lg:col-span-8): Clean Tabbed Content */}
              <div className={profile.role === 'admin' ? 'lg:col-span-12 space-y-5' : 'lg:col-span-8 space-y-5'}>
                {/* Section Tabs */}
                <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xs">
                  {contentTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`shrink-0 flex-1 min-h-[36px] rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                        activeTab === tab.id
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* TAB: OVERVIEW & SKILLS */}
                {activeTab === 'overview' && (
                  <div className="space-y-5">
                    {profile.bio && (
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-2 shadow-2xs">
                        <h2 className="text-sm font-extrabold text-slate-900">
                          {t('profile.bioAboutMe', 'About')}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                          {profile.bio}
                        </p>
                      </div>
                    )}

                    {scorecard && (
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Award className="h-5 w-5 text-emerald-600" />
                            <h2 className="text-sm font-extrabold text-slate-900">
                              {t('publicProfile.verifiedScorecard', 'Verified Performance Scorecard')}
                            </h2>
                          </div>
                          <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-0.5 text-xs font-bold text-slate-800">
                            {scorecard.overallScore}/100 • {scorecard.tier}
                          </span>
                        </div>
                        {Array.isArray(scorecard.pillars) && scorecard.pillars.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {scorecard.pillars.map((pillar) => (
                              <div
                                key={pillar.key}
                                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center justify-between gap-2"
                              >
                                <p className="text-xs font-bold text-slate-600">{pillar.label}</p>
                                <p className="text-sm font-extrabold text-slate-900">
                                  {pillar.score}/{pillar.maxScore}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Worker Credentials */}
                    {profile.role === 'worker' && profile.workerProfile && (
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
                        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Hammer className="h-4 w-4 text-[#16A34A]" />
                          {t('publicProfile.workerCredentials', 'Worker Rate Card & Credentials')}
                        </h2>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('workerEco.dailyRate', 'Daily Rate')}
                            </span>
                            <p className="text-sm font-extrabold text-slate-900 mt-0.5 flex items-center gap-0.5">
                              <IndianRupee className="h-3.5 w-3.5" />
                              {profile.workerProfile.rateCard?.dailyRate ||
                                t('common.negotiable', 'Negotiable')}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('workerEco.reliabilityScoreLabel', 'Reliability Score')}
                            </span>
                            <p className="text-sm font-extrabold text-emerald-800 mt-0.5">
                              {profile.workerProfile.reliabilityScore}/100
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 col-span-2 sm:col-span-1">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('publicProfile.completedShifts', 'Completed Shifts')}
                            </span>
                            <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                              {profile.workerProfile.completedShiftsCount || 0}
                            </p>
                          </div>
                        </div>

                        {(profile.workerProfile.localTrades?.length > 0 ||
                          profile.workerProfile.skills?.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              ...(profile.workerProfile.localTrades || []),
                              ...(profile.workerProfile.skills || []),
                            ]
                              .slice(0, 12)
                              .map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-emerald-900"
                                >
                                  {toTitleCase(skill)}
                                </span>
                              ))}
                          </div>
                        )}

                        {profile.workerProfile.voiceIntroUrl && (
                          <CompactAudioPlayer
                            src={profile.workerProfile.voiceIntroUrl}
                            duration={profile.workerProfile.voiceIntroDuration}
                            label={t('workerEco.voiceIntroTitle', '15-Second Voice Intro')}
                          />
                        )}
                      </div>
                    )}

                    {/* Student Credentials */}
                    {profile.role === 'student' && profile.studentProfile && (
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
                        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <GraduationCap className="h-4 w-4 text-violet-600" />
                          {t('publicProfile.academicDevProfile', 'Academic & Developer Profile')}
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('publicProfile.college', 'College')}
                            </span>
                            <p className="font-bold text-slate-900 mt-0.5">
                              {profile.studentProfile.college ||
                                t('publicProfile.notSpecified', 'Not specified')}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('publicProfile.arenaScore', 'Arena Score')}
                            </span>
                            <p className="font-extrabold text-violet-700 mt-0.5">
                              {profile.studentProfile.arenaScore || 0} XP
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t('publicProfile.leetcodeSolved', 'LeetCode Solved')}
                            </span>
                            <p className="font-extrabold text-slate-900 mt-0.5 flex items-center gap-1">
                              <Code2 className="h-3.5 w-3.5 text-[#16A34A]" />
                              {profile.studentProfile.leetcode?.totalSolved || 0}
                            </p>
                          </div>
                        </div>
                        {profile.studentProfile.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {profile.studentProfile.skills.map((s) => (
                              <span
                                key={s}
                                className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800"
                              >
                                {toTitleCase(s)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Employer Credentials */}
                    {profile.role === 'employer' && profile.employerProfile && (
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 shadow-2xs">
                        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-sky-600" />
                          {toTitleCase(profile.employerProfile.companyName) || displayName}
                        </h2>
                        {profile.employerProfile.industry && (
                          <p className="text-xs font-semibold text-sky-700">
                            {profile.employerProfile.industry}
                          </p>
                        )}
                        {profile.employerProfile.description && (
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {profile.employerProfile.description}
                          </p>
                        )}
                        {profile.employerSafetyStats?.reviewCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                            {t('safety.safetyBadgeLabel', {
                              rating: Number(profile.employerSafetyStats.avgRating || 0).toFixed(1),
                              onTimePct: Math.round(profile.employerSafetyStats.onTimePaymentPct || 0),
                              defaultValue: `★ ${Number(profile.employerSafetyStats.avgRating || 0).toFixed(1)} Safety · ${Math.round(profile.employerSafetyStats.onTimePaymentPct || 0)}% On-Time Pay`,
                            })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB: WORK SAMPLES & COMMUNITY ACTIVITY */}
                {activeTab === 'work' && (
                  <div className="space-y-5">
                    {profile.role === 'worker' &&
                      profile.workerProfile?.workSamples?.length > 0 && (
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 shadow-2xs">
                          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                            <Hammer className="h-4 w-4 text-[#16A34A]" />
                            {t('workerEco.workSamplesTitle', 'Verified Proof-of-Work Gallery')}
                          </h2>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {profile.workerProfile.workSamples.slice(0, 6).map((sample, idx) => (
                              <div
                                key={sample._id || idx}
                                className="rounded-xl border border-slate-200 overflow-hidden bg-white"
                              >
                                <div className="h-32 bg-slate-100 relative">
                                  {sample.mediaType === 'video' ? (
                                    <video
                                      src={resolveMediaUrl(sample.mediaUrl)}
                                      controls
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <img
                                      src={resolveMediaUrl(sample.mediaUrl)}
                                      alt={sample.caption || sample.tradeTag}
                                      onError={handleMediaImgError}
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                  {sample.mediaType === 'video' && (
                                    <Film className="absolute top-2 left-2 h-3.5 w-3.5 text-white" />
                                  )}
                                  {sample.verifiedByEmployer && (
                                    <span className="absolute top-2 right-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                      {t('workerEco.verifiedWork', 'Verified Work')}
                                    </span>
                                  )}
                                </div>
                                {sample.caption && (
                                  <p className="p-2 text-[11px] text-slate-700 truncate">
                                    {sample.caption}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 shadow-2xs">
                      <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Briefcase className="h-4 w-4 text-[#16A34A]" />
                        {t('publicProfile.recentCommunityUpdates', {
                          count: recentPosts.length,
                          defaultValue: `Recent Community Updates (${recentPosts.length})`,
                        })}
                      </h2>
                      {recentPosts.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          {t('feed.noPostsYet', 'No posts yet — be the first to share an update!')}
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {recentPosts.map((post) => (
                            <div
                              key={post._id}
                              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-700"
                            >
                              {post.content && <p className="whitespace-pre-wrap">{post.content}</p>}
                              <p className="mt-1 text-[10px] text-slate-400">
                                {new Date(post.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: PERFORMANCE REVIEWS */}
                {activeTab === 'reviews' && profile.role !== 'admin' && (
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                        {t('ratings.recentReviewsTitle', 'Recent Performance Reviews')}
                      </h2>
                      {reviewCount > 0 && (
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          ★ {avgRating.toFixed(1)} ·{' '}
                          {t('ratings.reviewsCount', {
                            count: reviewCount,
                            defaultValue: `${reviewCount} reviews`,
                          })}
                        </span>
                      )}
                    </div>

                    {reviewsData.reviews.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {t('ratings.noReviewsYet', 'No performance reviews yet.')}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {reviewsData.reviews.map((rev) => (
                          <div
                            key={rev._id}
                            className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {rev.reviewer?.name || t('common.member', 'Member')}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                {rev.rating}.0
                              </span>
                            </div>
                            {Array.isArray(rev.tags) && rev.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {rev.tags.map((tagKey) => (
                                  <span
                                    key={tagKey}
                                    className="rounded-md bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"
                                  >
                                    {t(`ratings.tags.${tagKey}`, tagKey)}
                                  </span>
                                ))}
                              </div>
                            )}
                            {rev.comment && <p className="text-xs text-slate-700">{rev.comment}</p>}
                            <p className="text-[10px] text-slate-400">
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <SafetyReportModal
              isOpen={safetyReportOpen}
              reportedUserId={profile._id}
              reportedUserName={displayName}
              onClose={() => setSafetyReportOpen(false)}
              onSubmitted={(res) => {
                setReportBanner(
                  res?.message ||
                    t('safety.reportSubmittedToast', 'Safety report submitted to Admins.')
                );
                setTimeout(() => setReportBanner(''), 4500);
                if (res?.blocked || res?.blockedUserId) {
                  setData((prev) => (prev ? { ...prev, canMessage: false } : prev));
                }
              }}
            />
            {reportBanner && (
              <div className="fixed bottom-6 right-6 z-[60] flex max-w-md items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-xl">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{reportBanner}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
