import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import ModalPortal from './ModalPortal';
import { normalizeIndianPhone, buildWhatsAppUrl, buildGmailUrl } from '../utils/contactLinks';
import { resolveUploadUrl, handleMediaImgError } from '../utils/mediaUrl';
import WorkPhotoLightbox from './WorkPhotoLightbox';
import UserAvatar from './UserAvatar';
import FollowButton from './FollowButton';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import { formatLocationLabel } from '../utils/locationFormat';
import {
  X,
  Lock,
  ShieldCheck,
  Star,
  Briefcase,
  Code2,
  FolderGit2,
  Trophy,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  GraduationCap,
  Sparkles,
  ExternalLink,
  Image as ImageIcon,
  MessageSquare,
  FileText,
} from 'lucide-react';

const TIER_STYLES = {
  Platinum: {
    pill: 'bg-emerald-50 text-[#15803D] border-emerald-300',
    ring: '#16A34A',
    dot: 'bg-[#16A34A]',
  },
  Gold: {
    pill: 'bg-amber-50 text-amber-800 border-amber-300',
    ring: '#D97706',
    dot: 'bg-amber-500',
  },
  Silver: {
    pill: 'bg-slate-100 text-slate-700 border-slate-300',
    ring: '#475569',
    dot: 'bg-slate-500',
  },
  Rising: {
    pill: 'bg-emerald-50/70 text-emerald-700 border-emerald-200',
    ring: '#22C55E',
    dot: 'bg-emerald-500',
  },
};

/**
 * Compact score + tier badge for discovery list cards (Applicants, Ready Today, Student Arena).
 */
export function ScoreTierBadge({ score = 0, tier = 'Rising', onClick, size = 'sm' }) {
  const { t } = useTranslation();
  const style = TIER_STYLES[tier] || TIER_STYLES.Rising;
  const tierLabel = t(`scorecard.tier${tier}`, tier);

  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={t('scorecard.tamperProofBadge', 'System-Verified • Cannot be manually edited')}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-bold transition ${style.pill} ${size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]'
        } ${onClick ? 'hover:brightness-95 cursor-pointer shadow-2xs' : ''}`}
    >
      <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
      <span>{Math.round(Number(score) || 0)}/100</span>
      <span className="opacity-60">•</span>
      <span>{tierLabel}</span>
    </Tag>
  );
}

export default function PerformanceScorecardModal({
  isOpen,
  userId,
  onClose,
  onNavigateAction,
  onStartChat,
}) {
  const { t } = useTranslation();
  const { user: authUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const isSelf = Boolean(authUser?._id && userId && String(authUser._id) === String(userId));

  useEffect(() => {
    if (!isOpen || !userId) return;
    let active = true;

    const loadScorecard = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await API.get(`/scorecard/${userId}`);
        if (active && res.data?.success) {
          setData(res.data);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || 'Unable to load verified performance scorecard.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadScorecard();
    return () => {
      active = false;
    };
  }, [isOpen, userId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !lightboxPhoto) onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, lightboxPhoto, onClose]);

  if (!isOpen) return null;

  const scorecard = data?.scorecard;
  const candidate = data?.candidate;
  const score = scorecard?.overallScore ?? 0;
  const tier = scorecard?.tier || 'Rising';
  const tierStyle = TIER_STYLES[tier] || TIER_STYLES.Rising;
  const summary = scorecard?.summary || {};

  // Circular SVG gauge geometry
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const getPillarIcon = (key) => {
    if (key === 'employerRatings') return Star;
    if (key === 'shiftTrackRecord') return Briefcase;
    if (key === 'identitySkillProof') return ShieldCheck;
    if (key === 'verifiedLeetCode') return Code2;
    if (key === 'verifiedGitHub') return FolderGit2;
    return Trophy;
  };

  const getPillarSubdetail = (pillar) => {
    const m = pillar.meta || {};
    if (pillar.key === 'employerRatings') {
      return m.totalRatings > 0
        ? `${Number(m.overallAvg || 0).toFixed(1)} ★ avg across ${m.totalRatings} completed shift rating${m.totalRatings === 1 ? '' : 's'}`
        : 'Earned automatically when employers rate your completed shifts';
    }
    if (pillar.key === 'shiftTrackRecord') {
      return `${m.completedShiftsCount || 0} verified completed shift${m.completedShiftsCount === 1 ? '' : 's'} (5 pts each, max 35)`;
    }
    if (pillar.key === 'identitySkillProof') {
      return `${m.isVerifiedWorker ? 'ID Approved (+15 pts)' : 'ID Pending/Unverified (+0 pts)'} • ${m.workPhotosCount || 0}/4 Work Photos`;
    }
    if (pillar.key === 'verifiedLeetCode') {
      return m.ownershipVerified
        ? `Verified Handle (+10 pts) • ${m.totalSolved || 0} Solved (${m.easySolved || 0}E / ${m.mediumSolved || 0}M / ${m.hardSolved || 0}H)`
        : 'Ownership not yet verified via challenge link';
    }
    if (pillar.key === 'verifiedGitHub') {
      return m.ownershipVerified
        ? `Verified Handle (+10 pts) • ${m.publicRepos || 0} Public Repos • ${m.totalStars || 0} Stars`
        : 'Ownership not yet verified via GitHub website link';
    }
    return `${m.arenaXP || 0} Arena XP • ${m.projectsCount || 0} Shipped Projects • ${m.endorsementsCount || 0} Endorsements`;
  };

  // Actionable read-only improvement checklist for Self-View
  const buildBoostHints = () => {
    if (!scorecard) return [];
    const hints = [];
    if (scorecard.role === 'worker') {
      if (!summary.isVerifiedWorker) {
        hints.push({
          pts: '+15',
          text: 'Upload a Government or Trade ID in My Profile for Admin verification.',
        });
      }
      const photoCount = (summary.workPhotos || []).length;
      if (photoCount < 4) {
        hints.push({
          pts: `+${(4 - photoCount) * 2.5}`,
          text: `Add ${4 - photoCount} more completed work photo${4 - photoCount === 1 ? '' : 's'} to your portfolio (2.5 pts each).`,
        });
      }
      if ((summary.completedShiftsCount || 0) < 7) {
        hints.push({
          pts: '+5 / shift',
          text: 'Complete accepted shifts and ask employers to mark them completed & rate your work.',
        });
      }
    } else if (scorecard.role === 'student') {
      if (!summary.leetcode?.ownershipVerified) {
        hints.push({
          pts: 'Up to +35',
          text: 'Verify your LeetCode account ownership via challenge link in Portfolio & Projects.',
        });
      }
      if (!summary.github?.ownershipVerified) {
        hints.push({
          pts: 'Up to +30',
          text: 'Verify your GitHub profile ownership to unlock repository & star points.',
        });
      }
      if ((summary.projectsCount || 0) < 4) {
        hints.push({
          pts: '+5 / project',
          text: 'Publish shipped projects with live/repo links to boost Arena XP & project points.',
        });
      }
    }
    return hints;
  };

  const boostHints = isSelf ? buildBoostHints() : [];
  const phoneInfo = candidate?.phone ? normalizeIndianPhone(candidate.phone) : null;
  const waHref =
    phoneInfo?.valid && candidate?.canWhatsApp !== false
      ? buildWhatsAppUrl(
        phoneInfo.clean10,
        `Hi ${candidate?.name || ''}, I reviewed your Verified Performance Scorecard on JobMatch and would like to connect.`
      )
      : null;
  const gmailHref =
    candidate?.email && candidate?.canEmail !== false
      ? buildGmailUrl(
        candidate.email,
        `Opportunity via JobMatch — Reviewed Your Verified Scorecard`,
        `Hi ${candidate.name || ''},\n\nI viewed your Verified Performance Scorecard on JobMatch (${score}/100 • ${tier}) and would love to discuss an opportunity.`
      )
      : null;

  return (
    <>
      <ModalPortal onClose={() => { if (!lightboxPhoto) onClose?.(); }}>
        <div
          onClick={onClose}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl rounded-2xl bg-[#F8FAFC] border border-slate-200 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
          >
            {/* Top Executive Header */}
            <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  src={getPublicAvatar(candidate)}
                  name={getPublicDisplayName(candidate)}
                  size="md"
                  shape="rounded"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-slate-900 truncate">
                      {candidate ? getPublicDisplayName(candidate) : t('scorecard.performanceScorecard', 'Verified Performance Scorecard')}
                    </h2>
                    {!data?.isLocked && summary.isVerifiedWorker && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                        <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                        {t('trustProof.verifiedWorker', 'Verified Worker')}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-600">
                      {candidate?.role === 'admin'
                        ? 'Official Admin'
                        : (scorecard?.role || candidate?.role) === 'student'
                          ? toTitleCase(summary.college) || 'Student Developer'
                          : summary.track === 'skilled'
                            ? 'Skilled / Technical Professional'
                            : candidate?.role === 'employer'
                              ? 'Verified Employer'
                              : 'Verified Trade / Daily-Wage Worker'}
                    </span>
                    {!data?.isLocked && formatLocationLabel(candidate) && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        • <MapPin className="h-3 w-3 text-emerald-600" /> {formatLocationLabel(candidate)}
                      </span>
                    )}
                    {candidate && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                        <span>{candidate.followersCount || 0} {t('social.followers', 'Followers')}</span>
                        <span className="text-slate-300">•</span>
                        <span>{candidate.followingCount || 0} {t('social.following', 'Following')}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!data?.isLocked && candidate?.role === 'student' && candidate?.resumeUrl && (
                  <a
                    href={resolveUploadUrl(candidate.resumeUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-rose-600" />
                    <span>{t('scorecard.viewResume', 'View Resume')}</span>
                  </a>
                )}
                {candidate?._id && !isSelf && candidate.role !== 'admin' && (
                  <FollowButton
                    targetUserId={candidate._id}
                    initialFollowing={Boolean(candidate.isFollowing)}
                    initialStatus={
                      candidate.followStatus ||
                      (candidate.isFollowing
                        ? 'following'
                        : candidate.hasRequestedFollow
                          ? 'requested'
                          : 'none')
                    }
                    size="xs"
                    onToggle={({ targetFollowersCount }) => {
                      setData((prev) =>
                        prev
                          ? {
                            ...prev,
                            candidate: {
                              ...prev.candidate,
                              followersCount: targetFollowersCount,
                            },
                          }
                          : prev
                      );
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('scorecard.closeModal', 'Close modal')}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Tamper-Proof Security Strip */}
            <div className="bg-emerald-50/90 border-b border-emerald-200/80 px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#15803D]">
                <Lock className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
                <span>
                  {t('scorecard.tamperProofBadge', 'System-Verified • Cannot be manually edited')}
                </span>
              </div>
              <span className="text-[11px] text-emerald-800/80">
                {t(
                  'scorecard.tamperProofDesc',
                  '100% computed on the server from completed shifts, mutual ratings, and verified credentials.'
                )}
              </span>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-14 bg-white rounded-xl border border-slate-200">
                  <Loader2 className="h-7 w-7 animate-spin text-[#16A34A]" />
                  <p className="mt-2.5 text-xs font-medium text-slate-500">
                    Computing server-verified performance dossier…
                  </p>
                </div>
              ) : error ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <span>{error}</span>
                </div>
              ) : data?.isLocked ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-2xs space-y-3">
                  <div className="mx-auto h-14 w-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
                    <Lock className="h-6 w-6 text-slate-600" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {t('privacy.accountPrivateTitle', 'This Account is Private')}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    {t(
                      'privacy.scorecardLockedDesc',
                      'Follow this account to view their Verified Performance Scorecard, work proof, and contact details.'
                    )}
                  </p>
                  {candidate?._id && !isSelf && (
                    <div className="pt-2 flex justify-center">
                      <FollowButton
                        targetUserId={candidate._id}
                        initialFollowing={Boolean(candidate.isFollowing)}
                        initialStatus={
                          candidate.followStatus ||
                          (candidate.isFollowing
                            ? 'following'
                            : candidate.hasRequestedFollow
                              ? 'requested'
                              : 'none')
                        }
                        size="sm"
                        onToggle={({ targetFollowersCount }) => {
                          setData((prev) =>
                            prev
                              ? {
                                ...prev,
                                candidate: {
                                  ...prev.candidate,
                                  followersCount: targetFollowersCount,
                                },
                              }
                              : prev
                          );
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : scorecard ? (
                <>
                  {/* Hero Score & Tier Summary Card */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
                    {/* SVG Score Ring */}
                    <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
                        <circle
                          cx="44"
                          cy="44"
                          r={radius}
                          stroke="#E2E8F0"
                          strokeWidth="7"
                          fill="none"
                        />
                        <circle
                          cx="44"
                          cy="44"
                          r={radius}
                          stroke={tierStyle.ring}
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                          fill="none"
                          className="transition-all duration-700 ease-out"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-black text-slate-900 leading-none">
                          {score}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
                          / 100
                        </span>
                      </div>
                    </div>

                    {/* Tier & Core Metrics */}
                    <div className="flex-1 text-center sm:text-left w-full">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-extrabold ${tierStyle.pill}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${tierStyle.dot}`} />
                          {t(`scorecard.tier${tier}`, tier)} Tier
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          Platinum 85+ • Gold 70+ • Silver 50+
                        </span>
                      </div>

                      {scorecard.role === 'worker' ? (
                        <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              Shifts Done
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {summary.completedShiftsCount || 0}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              {t('scorecard.punctuality', 'Punctuality')}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1">
                              {summary.totalRatings > 0 ? Number(summary.punctualityAvg).toFixed(1) : '—'}
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              {t('scorecard.workQuality', 'Work Skill')}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1">
                              {summary.totalRatings > 0 ? Number(summary.skillAvg).toFixed(1) : '—'}
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              ID Shield
                            </span>
                            <span
                              className={`text-xs font-extrabold ${summary.isVerifiedWorker ? 'text-[#15803D]' : 'text-slate-500'
                                }`}
                            >
                              {summary.isVerifiedWorker ? '✓ Verified' : 'Unverified'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              LeetCode
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {summary.leetcode?.ownershipVerified
                                ? `${summary.leetcode.totalSolved} ✓`
                                : 'Unverified'}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              GitHub
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {summary.github?.ownershipVerified
                                ? `${summary.github.publicRepos} repos ✓`
                                : 'Unverified'}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              Arena XP
                            </span>
                            <span className="text-sm font-extrabold text-[#15803D]">
                              {summary.arenaXP || 0} XP
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 p-2.5">
                            <span className="block text-[10px] font-semibold uppercase text-slate-400">
                              Projects
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {summary.projectsCount || 0} Shipped
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3-Pillar Server-Verified Breakdown */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        {t('scorecard.pillarBreakdown', 'Verified Performance Pillars')}
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Max 100 {t('scorecard.pts', 'pts')}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {(scorecard.pillars || []).map((pillar) => {
                        const PillarIcon = getPillarIcon(pillar.key);
                        const pct =
                          pillar.maxPoints > 0
                            ? Math.min(100, Math.round((pillar.points / pillar.maxPoints) * 100))
                            : 0;
                        return (
                          <div
                            key={pillar.key}
                            className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="h-7 w-7 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#16A34A] shrink-0">
                                  <PillarIcon className="h-3.5 w-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {t(`scorecard.${pillar.key}`, pillar.key)}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {getPillarSubdetail(pillar)}
                                  </div>
                                </div>
                              </div>
                              <span className="shrink-0 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                                {pillar.points} / {pillar.maxPoints} {t('scorecard.pts', 'pts')}
                              </span>
                            </div>
                            <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#16A34A] transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Role-Specific Proof Section */}
                  {scorecard.role === 'worker' ? (
                    <>
                      {/* Work Portfolio Photos */}
                      {(summary.workPhotos || []).length > 0 && (
                        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                          <div className="flex items-center gap-1.5 mb-3">
                            <ImageIcon className="h-4 w-4 text-[#16A34A]" />
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                              {t('scorecard.workPortfolio', 'Verified Work Portfolio')} (
                              {summary.workPhotos.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {summary.workPhotos.slice(0, 4).map((photo, idx) => (
                              <button
                                key={photo._id || idx}
                                type="button"
                                onClick={() =>
                                  setLightboxPhoto({
                                    url: photo.url,
                                    caption: photo.caption || `${candidate?.name || 'Worker'}'s Work Proof`,
                                  })
                                }
                                className="group relative aspect-4/3 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:border-[#16A34A] transition"
                              >
                                <img
                                  src={resolveUploadUrl(photo.url)}
                                  alt={photo.caption || 'Work proof'}
                                  onError={handleMediaImgError}
                                  className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                />
                                {photo.caption && (
                                  <div className="absolute inset-x-0 bottom-0 bg-slate-900/70 px-2 py-1 text-[10px] font-medium text-white truncate">
                                    {photo.caption}
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Recent Verified Employer Reviews */}
                      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-3">
                          {t('scorecard.recentReviews', 'Recent Verified Employer Reviews')}
                        </h3>
                        {(scorecard.recentReviews || []).length > 0 ? (
                          <div className="space-y-2.5">
                            {scorecard.recentReviews.map((rev, idx) => (
                              <div
                                key={idx}
                                className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-900">
                                    {rev.jobTitle}
                                  </span>
                                  <div className="flex items-center gap-2 text-[11px] font-bold">
                                    <span className="inline-flex items-center gap-0.5 text-amber-600">
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                      {Number(rev.overall || 0).toFixed(1)}
                                    </span>
                                    <span className="text-slate-400">
                                      ({t('scorecard.punctuality', 'Punctuality')} {rev.punctuality}★ •{' '}
                                      {t('scorecard.workQuality', 'Skill')} {rev.skill}★)
                                    </span>
                                  </div>
                                </div>
                                {rev.comment && (
                                  <p className="mt-1.5 text-xs text-slate-600 italic">
                                    &ldquo;{rev.comment}&rdquo;
                                  </p>
                                )}
                                {rev.ratedAt && (
                                  <div className="mt-1 text-[10.5px] text-slate-400">
                                    Verified shift • {new Date(rev.ratedAt).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            {t(
                              'scorecard.noReviewsYet',
                              'No completed shift reviews yet — complete shifts to build verified reputation.'
                            )}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    /* Student Credentials & Shipped Projects Evidence */
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          <GraduationCap className="h-4 w-4 text-[#16A34A]" />
                          <span>{t('scorecard.academicVerifiedProof', 'Academic & Verified Coding Proof')}</span>
                        </div>
                        {summary.availability && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                            {summary.availability}
                          </span>
                        )}
                      </div>

                      {(summary.college || summary.degree) && (
                        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 text-xs">
                          <div className="font-bold text-slate-900">
                            {summary.college || t('scorecard.universityStudent', 'University Student')}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {[summary.degree, summary.specialization, summary.graduationYear]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        </div>
                      )}

                      {/* Verified Developer Links Strip (LeetCode, GitHub, LinkedIn) */}
                      {(summary.leetcode?.username ||
                        summary.github?.profileUrl ||
                        summary.github?.username ||
                        summary.linkedin?.profileUrl) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {summary.leetcode?.ownershipVerified && summary.leetcode?.username && (
                              <a
                                href={`https://leetcode.com/u/${summary.leetcode.username}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition"
                              >
                                <Code2 className="h-3.5 w-3.5 text-amber-600" />
                                <span>LeetCode ✓</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                              </a>
                            )}
                            {summary.github?.ownershipVerified &&
                              (summary.github?.profileUrl || summary.github?.username) && (
                                <a
                                  href={
                                    summary.github.profileUrl ||
                                    `https://github.com/${summary.github.username}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-800 transition"
                                >
                                  <FolderGit2 className="h-3.5 w-3.5 text-slate-700" />
                                  <span>GitHub ✓</span>
                                  <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                                </a>
                              )}
                            {summary.linkedin?.profileUrl && (
                              <a
                                href={summary.linkedin.profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={
                                  summary.linkedin.ownershipVerified
                                    ? `Verified ${summary.linkedin.verifiedVia === 'leetcode'
                                      ? t('student.verifiedViaLeetCode', 'via LeetCode')
                                      : t('student.verifiedViaGitHub', 'via GitHub')
                                    }`
                                    : 'LinkedIn Profile'
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${summary.linkedin.ownershipVerified
                                  ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803D]'
                                  : 'border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700'
                                  }`}
                              >
                                {summary.linkedin.ownershipVerified && (
                                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                                )}
                                <span>
                                  LinkedIn{summary.linkedin.ownershipVerified ? ' ✓' : ''}
                                </span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                              </a>
                            )}
                          </div>
                        )}

                      {(summary.projects || []).length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Shipped Projects ({summary.projectsCount})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {summary.projects.slice(0, 4).map((proj, idx) => (
                              <div
                                key={proj._id || idx}
                                className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 flex flex-col justify-between"
                              >
                                <div>
                                  <div className="font-bold text-xs text-slate-900 truncate">
                                    {proj.title}
                                  </div>
                                  {proj.description && (
                                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                                      {proj.description}
                                    </p>
                                  )}
                                </div>
                                <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
                                  {proj.repoUrl && (
                                    <a
                                      href={proj.repoUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-slate-700 hover:text-[#16A34A]"
                                    >
                                      Repo <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                  {proj.liveUrl && (
                                    <a
                                      href={proj.liveUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[#16A34A] hover:underline"
                                    >
                                      Live <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Self-View Improvement Guide */}
                  {isSelf && boostHints.length > 0 && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
                        <Sparkles className="h-4 w-4 text-[#16A34A]" />
                        <span>
                          {t('scorecard.howToBoost', 'How to Increase Your Verified Score')}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {boostHints.map((hint, i) => (
                          <div
                            key={i}
                            className="flex items-start justify-between gap-3 rounded-lg bg-white border border-emerald-200/70 px-3 py-2 text-xs"
                          >
                            <span className="text-slate-700">{hint.text}</span>
                            <span className="shrink-0 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-extrabold text-[#15803D]">
                              {hint.pts} {t('scorecard.pts', 'pts')}
                            </span>
                          </div>
                        ))}
                      </div>
                      {onNavigateAction && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose?.();
                            onNavigateAction();
                          }}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Complete Verification Steps →</span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Sticky Footer: Direct Hiring Actions (for Employer/Admin) + Close */}
            <div className="bg-white border-t border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {!isSelf && candidate && !data?.isLocked && candidate.role !== 'admin' ? (
                <div className="flex flex-wrap items-center gap-2">
                  {candidate._id && onStartChat && candidate.canMessage !== false && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onStartChat(candidate._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white transition shadow-2xs"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{t('chat.messageUser', 'Message')}</span>
                    </button>
                  )}
                  {phoneInfo?.valid && candidate.canWhatsApp !== false && (
                    <a
                      href={phoneInfo.telHref}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white transition shadow-2xs"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{t('common.call', 'Call')} ({phoneInfo.clean10})</span>
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-[#15803D] transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                      <span>{t('scorecard.whatsappBtn', 'WhatsApp')}</span>
                    </a>
                  )}
                  {gmailHref && (
                    <a
                      href={gmailHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                    >
                      <Mail className="h-3.5 w-3.5 text-rose-500" />
                      <span>{t('scorecard.gmailBtn', 'Gmail')}</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-[11px] font-medium text-slate-400">
                  {t('scorecard.readOnlyDossier', 'Read-only preview — employers see this exact verified dossier.')}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="ml-auto rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 px-4 py-1.5 text-xs font-bold text-slate-700 transition"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>

      {/* Nested Work Photo Lightbox */}
      <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </>
  );
}
