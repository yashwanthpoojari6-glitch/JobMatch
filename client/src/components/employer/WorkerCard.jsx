import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import UserAvatar from '../UserAvatar';
import FollowButton from '../FollowButton';
import CompactAudioPlayer from '../CompactAudioPlayer';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../../utils/contactLinks';
import { resolveUploadUrl } from '../../utils/mediaUrl';
import { getPublicDisplayName } from '../../utils/displayName';
import { toTitleCase } from '../../utils/textFormat';
import { formatLocationLabel } from '../../utils/locationFormat';
import {
  MoreHorizontal,
  MessageSquare,
  ExternalLink,
  ThumbsUp,
  Phone,
  MessageCircle,
  Lock,
  MapPin,
  ShieldCheck,
  Award,
  UserCircle2,
} from 'lucide-react';

const MAX_SKILL_PILLS = 4;

/**
 * Unified, decluttered Worker Card shared by Employer "Ready Today" and Live Shift Radar.
 * Accepts both discovery payload shapes (`/workers/nearby` and `/radar/nearby-workers`).
 */
export default function WorkerCard({
  worker,
  onMessage,
  onEndorse,
  onPhotoClick,
  waMessage,
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  if (!worker) return null;

  const workerName = getPublicDisplayName(worker, 'Worker');
  const wp = worker.workerProfile || {};
  const rc = worker.rateCard || {};
  const isLocked = Boolean(worker.isLocked || (worker.isPrivate && !worker.canViewDetails));
  const contact = normalizeIndianPhone(worker.phone);
  const waUrl = worker.phone
    ? buildWhatsAppUrl(
        worker.phone,
        waMessage ||
          `Hello ${workerName}, I found your profile on JobMatch and have a shift available. Are you free to report?`
      )
    : '';

  const workerType = wp.workerType || 'local';
  const typeLabel = toTitleCase(
    worker.primaryTrade ||
      rc.primaryTrade ||
      worker.tradeCategory ||
      (workerType === 'skilled' ? 'Skilled' : workerType === 'both' ? 'Dual-Track' : 'Local Daily')
  );

  const trades = Array.isArray(wp.localTrades) ? wp.localTrades : worker.localTrades || [];
  const skills = Array.isArray(wp.skills) ? wp.skills : [];
  const formattedPills = Array.from(
    new Set([...trades, ...skills].map((item) => toTitleCase(item)).filter(Boolean))
  );
  const visiblePills = formattedPills.slice(0, MAX_SKILL_PILLS);
  const overflow = formattedPills.length - visiblePills.length;

  const dailyRate = Number(worker.dailyRate || rc.dailyRate || wp.expectedDailyWage || 0);
  const hourlyRate = Number(worker.hourlyRate || rc.hourlyRate || 0);
  const experience = Number(worker.experienceYears ?? rc.experienceYears ?? wp.experienceYears ?? 0);
  const rateParts = [];
  if (dailyRate > 0) rateParts.push(`₹${dailyRate}/day`);
  else if (hourlyRate > 0) rateParts.push(`₹${hourlyRate}/hr`);
  else rateParts.push('Daily rate open');
  if (experience > 0) rateParts.push(`${experience} yrs`);

  const reliability = worker.reliabilityScore ?? 50;
  const isVerified = Boolean(wp.isVerifiedWorker || worker.isVerifiedWorker);
  const cityLabel = formatLocationLabel(worker);
  const city = [cityLabel, worker.pincode].filter(Boolean).join(' • ');
  const canMessage = worker.canMessage !== false;
  const photos = Array.isArray(wp.workPhotos) ? wp.workPhotos : [];

  const goProfile = () => navigate(`/profile/${worker._id}`);
  const closeMenu = (fn) => (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    fn?.(e);
  };

  return (
    <div className="rounded-2xl border border-slate-200 hover:border-slate-300 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4 transition">
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar src={worker.avatarUrl} name={workerName} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {workerName}
                </h3>
                {isVerified && !isLocked && (
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[#16A34A] shrink-0"
                    title="Verified Worker"
                  />
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {isLocked ? 'Private Account' : typeLabel}
                {!isLocked && city && <span> • {city}</span>}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Available Now
          </span>
        </div>

        {isLocked ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>Private account — follow to unlock rates, contacts &amp; work samples.</span>
          </div>
        ) : (
          <>
            {/* Unified trust & rate summary */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                <Award className="h-3.5 w-3.5 text-slate-500" />
                Reliability {reliability}/100
              </span>
              <span className="font-semibold text-slate-600 truncate">{rateParts.join(' • ')}</span>
            </div>

            {typeof worker.distanceKm === 'number' && (
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <MapPin className="h-3 w-3 text-slate-400" />
                {worker.distanceKm} km away
              </p>
            )}

            {/* Skill pills */}
            {visiblePills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {visiblePills.map((pill) => (
                  <span
                    key={pill}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {pill}
                  </span>
                ))}
                {overflow > 0 && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                    +{overflow}
                  </span>
                )}
              </div>
            )}

            {photos.length > 0 && onPhotoClick && (
              <div className="flex items-center gap-1.5">
                {photos.slice(0, 3).map((photo, idx) => (
                  <button
                    key={photo._id || idx}
                    type="button"
                    onClick={() => onPhotoClick(photo)}
                    className="h-9 w-11 rounded-lg overflow-hidden border border-slate-200 hover:border-slate-300 shrink-0"
                  >
                    <img
                      src={resolveUploadUrl(photo.url)}
                      alt={photo.caption || 'Work proof'}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {worker.voiceIntroUrl && (
              <CompactAudioPlayer
                src={worker.voiceIntroUrl}
                duration={worker.voiceIntroDuration}
                variant="compact"
              />
            )}
          </>
        )}
      </div>

      {/* Footer: single-row action bar */}
      <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
        {isLocked ? (
          <>
            <FollowButton
              targetUserId={worker._id}
              initialStatus={worker.followStatus}
              isFollowedBy={Boolean(worker.isFollowedBy)}
              size="sm"
              variant="primary"
              className="flex-1"
            />
            <button
              type="button"
              onClick={goProfile}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-1.5 px-3 text-xs font-semibold text-slate-700 transition"
            >
              <UserCircle2 className="h-3.5 w-3.5 text-slate-500" />
              View Profile
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={goProfile}
              className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#16A34A] hover:bg-[#15803D] py-2 px-3 text-xs font-bold text-white shadow-2xs transition"
            >
              View Profile
            </button>
            {canMessage && (
              <button
                type="button"
                onClick={() => onMessage?.(worker._id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2 px-3 text-xs font-semibold text-slate-700 transition"
              >
                <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                Message
              </button>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
                aria-label="More actions"
                aria-expanded={menuOpen}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 bottom-10 z-30 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg space-y-0.5"
                >
                  <div className="px-1 py-0.5">
                    <FollowButton
                      targetUserId={worker._id}
                      initialStatus={worker.followStatus}
                      isFollowedBy={Boolean(worker.isFollowedBy)}
                      size="xs"
                      className="w-full"
                    />
                  </div>
                  <a
                    href={`/worker/${worker._id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeMenu()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                    Open Work Pass
                  </a>
                  {onEndorse && (
                    <button
                      type="button"
                      onClick={closeMenu(() => onEndorse(worker))}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ThumbsUp className="h-3.5 w-3.5 text-slate-400" />
                      Endorse Worker
                    </button>
                  )}
                  {contact.valid && (
                    <a
                      href={contact.telHref}
                      onClick={closeMenu()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      Call ({contact.clean10})
                    </a>
                  )}
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={closeMenu()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
                      WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
