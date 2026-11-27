import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UserPlus, Check, Clock, Loader2 } from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function FollowButton({
  targetUserId,
  initialFollowing = false,
  initialStatus,
  isFollowedBy = false,
  size = 'sm',
  variant = 'secondary',
  onToggle,
  className = '',
}) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [localStatus, setLocalStatus] = useState(
    () => initialStatus || (initialFollowing ? 'following' : 'none')
  );
  const [busy, setBusy] = useState(false);

  if (!targetUserId || String(user?._id) === String(targetUserId)) {
    return null;
  }

  const targetStr = String(targetUserId);
  const hasFollowingArr = Array.isArray(user?.following);
  const hasRequestedArr = Array.isArray(user?.followRequestsSent);
  const followsMe =
    Boolean(isFollowedBy) ||
    (Array.isArray(user?.followers) && user.followers.some((id) => String(id) === targetStr));

  let followStatus = localStatus;
  if (hasFollowingArr && user.following.some((id) => String(id) === targetStr)) {
    followStatus = 'following';
  } else if (hasRequestedArr && user.followRequestsSent.some((id) => String(id) === targetStr)) {
    followStatus = 'requested';
  } else if (hasFollowingArr && hasRequestedArr) {
    followStatus = 'none';
  }

  const handleToggle = async (e) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const res =
        followStatus === 'none'
          ? await API.post(`/users/${targetStr}/follow`)
          : await API.delete(`/users/${targetStr}/follow`);

      if (res.data?.success) {
        const nextStatus =
          res.data.followStatus || (res.data.isFollowing ? 'following' : 'none');
        setLocalStatus(nextStatus);
        updateUser({
          ...(Array.isArray(res.data.myFollowingIds)
            ? {
                following: res.data.myFollowingIds,
                followingCount: res.data.myFollowingCount,
              }
            : {}),
          ...(Array.isArray(res.data.myFollowRequestsSent)
            ? { followRequestsSent: res.data.myFollowRequestsSent }
            : {}),
        });
        onToggle?.({
          targetUserId: targetStr,
          followStatus: nextStatus,
          isFollowing: nextStatus === 'following',
          targetFollowersCount: res.data.targetFollowersCount,
          myFollowingCount: res.data.myFollowingCount,
        });
      }
    } catch (err) {
      console.error('FollowButton toggle Error:', err);
    } finally {
      setBusy(false);
    }
  };

  const sizeClasses =
    size === 'xs'
      ? 'px-2.5 py-1 text-[11px] gap-1 rounded-lg'
      : 'px-3 py-1.5 text-xs gap-1.5 rounded-xl';
  const iconClass = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  const variantClasses =
    followStatus === 'following'
      ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/80'
      : followStatus === 'requested'
        ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100/80'
        : variant === 'primary'
          ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 shadow-2xs'
          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300';

  const labelText =
    followStatus === 'following'
      ? t('social.following', 'Following')
      : followStatus === 'requested'
        ? t('social.requested', 'Requested')
        : followsMe
          ? t('social.followBack', 'Follow Back')
          : t('social.follow', 'Follow');

  return (
    <button
      type="button"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={handleToggle}
      disabled={busy}
      title={
        followStatus === 'requested'
          ? t('social.cancelFollowRequest', 'Cancel follow request')
          : followStatus === 'following'
            ? t('social.unfollow', 'Click to unfollow')
            : undefined
      }
      className={`inline-flex items-center justify-center font-bold border transition shrink-0 cursor-pointer disabled:opacity-60 ${sizeClasses} ${variantClasses} ${className}`}
    >
      {busy ? (
        <Loader2 className={`${iconClass} animate-spin`} />
      ) : followStatus === 'following' ? (
        <Check className={iconClass} />
      ) : followStatus === 'requested' ? (
        <Clock className={iconClass} />
      ) : (
        <UserPlus className={`${iconClass} ${variant === 'primary' ? 'text-white' : 'text-emerald-600'}`} />
      )}
      <span>{labelText}</span>
    </button>
  );
}
