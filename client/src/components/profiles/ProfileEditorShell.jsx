import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import UserAvatar from '../UserAvatar';
import GenderBadge from '../GenderBadge';
import LoyaltyCard, { LoyaltyTierPill } from '../LoyaltyCard';
import { getLoyaltyTierMeta } from '../../utils/loyalty';
import { getPublicDisplayName, getPublicAvatar } from '../../utils/displayName';
import {
  Save,
  Loader2,
  Award,
  Star,
  MapPin,
  ShieldCheck,
  ExternalLink,
  IdCard,
  Users,
} from 'lucide-react';

/**
 * ProfileEditorShell — Shared modern Emerald cover hero, 3-stat strip,
 * LoyaltyCard side column, and 3-tab editor wrapper for Worker, Student, and Employer My Profile views.
 */
export default function ProfileEditorShell({
  user,
  roleLabel,
  subtitle,
  tabs = [],
  activeTab,
  onTabChange,
  saving = false,
  children,
}) {
  const { t } = useTranslation();
  const displayName = getPublicDisplayName(user, t('common.member', 'Member'));
  const avatarSrc = getPublicAvatar(user);
  const points = Number(user?.loyaltyPoints || 0);
  const loyaltyMeta = getLoyaltyTierMeta(points);
  const avgRating = Number(user?.performanceStats?.avgRating || 0);
  const reviewCount = Number(user?.performanceStats?.reviewCount || 0);
  const isVerifiedWorker = Boolean(user?.workerProfile?.isVerifiedWorker);
  const completedCount =
    user?.role === 'worker'
      ? Number(user?.workerProfile?.completedShiftsCount || user?.completedJobsCount || 0)
      : user?.role === 'employer'
        ? Number(user?.employerProfile?.completedShiftsCount || 0)
        : Number(user?.studentProfile?.arenaScore || 0);

  return (
    <div className="space-y-5">
      {/* 1. Sleek Emerald Cover Hero */}
      <div className="rounded-3xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="h-24 sm:h-28 bg-gradient-to-r from-emerald-600 to-teal-600 relative">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />
        </div>

        <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-start gap-0 sm:gap-4 min-w-0 flex-1">
              <div className="-mt-10 sm:-mt-12 relative z-10 w-fit shrink-0 ring-4 ring-white rounded-full bg-white shadow-md">
                <UserAvatar src={avatarSrc} name={displayName} size="2xl" />
              </div>
              <div className="pt-3 sm:pt-4 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 break-words">
                    {displayName}
                  </h2>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-emerald-800">
                    {roleLabel}
                  </span>
                  <GenderBadge gender={user?.gender} role={user?.role} />
                  <LoyaltyTierPill points={points} />
                </div>
                {subtitle && (
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="sm:pt-4 flex flex-wrap items-center gap-2 shrink-0">
              {user?._id && (
                <Link
                  to={`/profile/${user._id}`}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t('profile.viewPublicProfileBtn', 'Public View')}</span>
                </Link>
              )}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold shadow-2xs transition disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>
                  {saving ? t('profile.savingProfile', 'Saving…') : t('profile.saveProfileBtn', 'Save Changes')}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
            {(user?.locationLabel || user?.city) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                {user.locationLabel || user.city}
              </span>
            )}
            {isVerifiedWorker && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800">
                <ShieldCheck className="h-3 w-3 text-emerald-600" />
                {t('trustProof.verifiedWorker', 'Verified Worker')}
              </span>
            )}
            {user?.hasEShramCard && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-teal-800">
                <IdCard className="h-3 w-3 text-teal-600" />
                {t('welfare.eshramProfile.badge', 'e-Shram Registered')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Compact 3-Stat Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              {t('loyalty.statLabel', 'Loyalty Points')}
            </p>
            <p className="text-lg font-black text-slate-900 mt-0.5">
              {points}{' '}
              <span className="text-[11px] font-bold text-slate-500">
                {t('loyalty.ptsShort', 'pts')}
              </span>
            </p>
            <p className="text-[11px] font-semibold text-emerald-700 truncate">
              {t(loyaltyMeta.labelKey, loyaltyMeta.fallbackLabel)}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
            <Award className="h-4 w-4" />
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              {t('publicProfile.rating', '5-Star Rating')}
            </p>
            <p className="text-lg font-black text-slate-900 mt-0.5">
              {reviewCount > 0 ? avgRating.toFixed(1) : t('common.new', 'New')}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              {t('ratings.reviewsCount', { count: reviewCount, defaultValue: `${reviewCount} reviews` })}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-500">
            <Star className="h-4 w-4 fill-amber-400" />
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              {user?.role === 'student'
                ? t('publicProfile.arenaScore', 'Arena Score')
                : t('publicProfile.completedShifts', 'Completed Shifts')}
            </p>
            <p className="text-lg font-black text-slate-900 mt-0.5">
              {user?.role === 'student' ? `${completedCount} XP` : completedCount}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              {user?.followersCount || 0} {t('social.followers', 'Followers')} •{' '}
              {user?.followingCount || 0} {t('social.following', 'Following')}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 text-slate-600">
            <Users className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* 3. Two-Column Layout: Loyalty Sidebar + Tabbed Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-4">
          <LoyaltyCard
            points={points}
            pointsHistory={user?.pointsHistory || []}
            showHistory={true}
          />
        </div>

        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Clean Section Tabs */}
          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`shrink-0 flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {children}

          {/* Clean Sticky Bottom Save Bar */}
          <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md px-4 py-3 shadow-md">
            <span className="text-[11px] font-semibold text-slate-500 hidden sm:inline">
              {t('profile.saveHintBottom', 'Changes apply across search, shifts & public profile.')}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto sm:ml-auto min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-xs sm:text-sm font-bold shadow-xs transition disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>
                {saving ? t('profile.savingProfile', 'Saving…') : t('profile.saveProfileBtn', 'Save Changes')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
