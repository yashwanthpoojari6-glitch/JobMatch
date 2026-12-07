import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  UserPlus,
  UserCheck,
  Heart,
  MessageCircle,
  Award,
  Zap,
  Check,
  X,
  CheckCheck,
  Loader2,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Handshake,
  Star,
  AlertTriangle,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import UserAvatar from './UserAvatar';
import FollowButton from './FollowButton';
import EmptyState from './EmptyState';
import EmployerDisputesPanel from './employer/EmployerDisputesPanel';
import MyWageDisputesPanel from './MyWageDisputesPanel';
import {
  OPEN_DISPUTES_EVENT,
  hasPendingDisputesSubTabRequest,
  clearDisputesSubTabRequest,
  countActiveDisputes,
} from '../utils/notificationNav';
import { NotificationSkeleton } from './SkeletonCards';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';

const ROLE_BADGES = {
  worker: { label: 'Worker', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  employer: { label: 'Employer', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  student: { label: 'Student', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  admin: { label: 'Admin', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
};

function formatTimeAgo(dateInput) {
  if (!dateInput) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateInput).toLocaleDateString();
}

function getNotifTypeMeta(type) {
  switch (type) {
    case 'follow_request':
      return { Icon: UserPlus, cls: 'bg-amber-50 text-amber-600 border-amber-200' };
    case 'new_follower':
      return { Icon: UserPlus, cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200' };
    case 'follow_request_accepted':
      return { Icon: UserCheck, cls: 'bg-sky-50 text-sky-600 border-sky-200' };
    case 'post_like':
      return { Icon: Heart, cls: 'bg-rose-50 text-rose-500 border-rose-200' };
    case 'post_comment':
      return { Icon: MessageCircle, cls: 'bg-indigo-50 text-indigo-600 border-indigo-200' };
    case 'endorsement':
      return { Icon: Award, cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200' };
    case 'urgent_shift':
      return { Icon: Zap, cls: 'bg-amber-50 text-amber-600 border-amber-200' };
    case 'offer_proposed':
    case 'offer_updated':
      return { Icon: Handshake, cls: 'bg-amber-50 text-amber-600 border-amber-200' };
    case 'offer_countered':
      return { Icon: Handshake, cls: 'bg-sky-50 text-sky-600 border-sky-200' };
    case 'offer_accepted':
      return { Icon: Handshake, cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200' };
    case 'offer_declined':
      return { Icon: Handshake, cls: 'bg-rose-50 text-rose-500 border-rose-200' };
    case 'safety_report':
      return { Icon: ShieldAlert, cls: 'bg-rose-50 text-rose-600 border-rose-200' };
    case 'sos_alert':
      return { Icon: ShieldAlert, cls: 'bg-rose-600 text-white border-rose-700' };
    case 'shift_cancelled':
      return { Icon: X, cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'payment_dispute':
      return { Icon: AlertTriangle, cls: 'bg-rose-50 text-rose-600 border-rose-200' };
    case 'performance_review':
      return { Icon: Star, cls: 'bg-amber-50 text-amber-600 border-amber-200' };
    default:
      return { Icon: Bell, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
}

export default function NotificationsSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const socketCtx = useSocket();
  const setUnreadNotificationsCount = socketCtx?.setUnreadNotificationsCount;
  const setPendingFollowRequestsCount = socketCtx?.setPendingFollowRequestsCount;
  const latestNotificationEvent = socketCtx?.latestNotificationEvent;

  const [loading, setLoading] = useState(true);
  const [followRequests, setFollowRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [highlightedUnreadIds, setHighlightedUnreadIds] = useState(() => new Set());
  const [actingId, setActingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const showDisputesTab = ['employer', 'worker', 'student'].includes(user?.role);
  const [subTab, setSubTab] = useState(() =>
    hasPendingDisputesSubTabRequest() && ['employer', 'worker', 'student'].includes(user?.role)
      ? 'disputes'
      : 'activity'
  );
  const [disputes, setDisputes] = useState([]);
  const [disputeBanner, setDisputeBanner] = useState(null);

  useEffect(() => {
    if (subTab === 'disputes') {
      clearDisputesSubTabRequest();
    }
  }, [subTab]);

  useEffect(() => {
    if (!showDisputesTab) return undefined;
    const handleOpenDisputes = () => {
      clearDisputesSubTabRequest();
      setSubTab('disputes');
    };
    window.addEventListener(OPEN_DISPUTES_EVENT, handleOpenDisputes);
    return () => window.removeEventListener(OPEN_DISPUTES_EVENT, handleOpenDisputes);
  }, [showDisputesTab]);

  useEffect(() => {
    if (!disputeBanner) return undefined;
    const timer = setTimeout(() => setDisputeBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [disputeBanner]);

  const loadNotifications = useCallback(
    async (markAsReadOnLoad = true) => {
      try {
        const res = await API.get('/notifications');
        if (!res.data?.success) return;

        const nextNotifs = Array.isArray(res.data.notifications) ? res.data.notifications : [];
        const nextReqs = Array.isArray(res.data.followRequests) ? res.data.followRequests : [];

        setNotifications(nextNotifs);
        setFollowRequests(nextReqs);
        setPendingFollowRequestsCount?.(nextReqs.length);

        const unreadItems = nextNotifs.filter((n) => !n.isRead);
        if (unreadItems.length > 0) {
          setHighlightedUnreadIds((prev) => {
            const next = new Set(prev);
            for (const item of unreadItems) next.add(String(item._id));
            return next;
          });
        }

        if (markAsReadOnLoad && Number(res.data.unreadCount) > 0) {
          API.patch('/notifications/read-all')
            .then(() => setUnreadNotificationsCount?.(0))
            .catch(() => {});
        } else {
          setUnreadNotificationsCount?.(Number(res.data.unreadCount) || 0);
        }
      } catch (err) {
        console.error('loadNotifications Error:', err);
      } finally {
        setLoading(false);
      }
    },
    [setPendingFollowRequestsCount, setUnreadNotificationsCount]
  );

  useEffect(() => {
    let active = true;
    API.get('/notifications')
      .then((res) => {
        if (!active || !res.data?.success) return;
        const nextNotifs = Array.isArray(res.data.notifications) ? res.data.notifications : [];
        const nextReqs = Array.isArray(res.data.followRequests) ? res.data.followRequests : [];
        setNotifications(nextNotifs);
        setFollowRequests(nextReqs);
        setPendingFollowRequestsCount?.(nextReqs.length);

        const unreadItems = nextNotifs.filter((n) => !n.isRead);
        if (unreadItems.length > 0) {
          setHighlightedUnreadIds(new Set(unreadItems.map((n) => String(n._id))));
          API.patch('/notifications/read-all')
            .then(() => {
              if (active) setUnreadNotificationsCount?.(0);
            })
            .catch(() => {});
        } else {
          setUnreadNotificationsCount?.(0);
        }
      })
      .catch((err) => console.error('initial notifications fetch Error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [setPendingFollowRequestsCount, setUnreadNotificationsCount]);

  useEffect(() => {
    if (!showDisputesTab) return undefined;
    let active = true;
    API.get('/disputes/my')
      .then((res) => {
        if (active && res.data?.success) {
          setDisputes(res.data.disputes || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showDisputesTab, latestNotificationEvent]);

  useEffect(() => {
    if (!latestNotificationEvent) return;
    let active = true;
    API.get('/notifications')
      .then((res) => {
        if (!active || !res.data?.success) return;
        const nextNotifs = Array.isArray(res.data.notifications) ? res.data.notifications : [];
        const nextReqs = Array.isArray(res.data.followRequests) ? res.data.followRequests : [];
        setNotifications(nextNotifs);
        setFollowRequests(nextReqs);
        setPendingFollowRequestsCount?.(nextReqs.length);
        setUnreadNotificationsCount?.(Number(res.data.unreadCount) || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latestNotificationEvent, setPendingFollowRequestsCount, setUnreadNotificationsCount]);

  const handleRequestAction = async (requesterId, action) => {
    if (!requesterId || actingId) return;
    setActingId(requesterId);
    try {
      const res = await API.post(`/users/follow-requests/${requesterId}/${action}`);
      if (res.data?.success) {
        setFollowRequests((prev) => prev.filter((r) => String(r._id) !== String(requesterId)));
        setPendingFollowRequestsCount?.(Number(res.data.remainingCount) || 0);
        if (typeof res.data.unreadCount === 'number') {
          setUnreadNotificationsCount?.(res.data.unreadCount);
        }
        updateUser({
          followersCount: res.data.followersCount,
          followRequests: res.data.followRequests,
          followRequestsReceived: res.data.followRequestsReceived,
          ...(Array.isArray(res.data.followersIds) ? { followers: res.data.followersIds } : {}),
        });
        await loadNotifications(false);
      }
    } catch (err) {
      console.error('handleRequestAction Error:', err);
    } finally {
      setActingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await API.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setHighlightedUnreadIds(new Set());
      setUnreadNotificationsCount?.(0);
    } catch (err) {
      console.error('handleMarkAllRead Error:', err);
    } finally {
      setMarkingAll(false);
    }
  };

  const pendingReqSenderIds = new Set(followRequests.map((r) => String(r._id)));
  const activeDisputesCount = countActiveDisputes(disputes);
  const activityFeed = notifications.filter((n) => {
    if (n.type === 'follow_request' && n.sender?._id && pendingReqSenderIds.has(String(n.sender._id))) {
      return false;
    }
    return true;
  });

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto">
        <NotificationSkeleton count={5} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-[#16A34A]">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {t('notifications.title', 'Notifications')}
            </h2>
            <p className="text-xs text-slate-500">
              {t(
                'notifications.subtitle',
                'Manage follow requests, follow back new connections, and track post activity in real time.'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={markingAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-emerald-50 hover:border-emerald-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-[#15803D] transition disabled:opacity-50"
        >
          {markingAll ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCheck className="h-3.5 w-3.5 text-[#16A34A]" />
          )}
          <span>{t('notifications.markAllRead', 'Mark all read')}</span>
        </button>
      </div>

      {showDisputesTab && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => setSubTab('activity')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              subTab === 'activity'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bell className="h-3.5 w-3.5 shrink-0" />
            <span>{t('notifications.activityTab', 'Activity')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('disputes')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              subTab === 'disputes'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t('dispute.panelTitle', 'Payment Disputes')}</span>
            {activeDisputesCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                  subTab === 'disputes'
                    ? 'bg-white text-emerald-700'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {activeDisputesCount}
              </span>
            )}
          </button>
        </div>
      )}

      {disputeBanner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
            disputeBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {disputeBanner.message}
        </div>
      )}

      {showDisputesTab && subTab === 'disputes' ? (
        user?.role === 'employer' ? (
          <EmployerDisputesPanel
            disputes={disputes}
            onNotify={(type, message) => setDisputeBanner({ type, message })}
            onUpdated={(updated) => {
              if (!updated) return;
              setDisputes((prev) =>
                prev.map((d) => (d._id === updated._id ? { ...d, ...updated } : d))
              );
            }}
          />
        ) : (
          <MyWageDisputesPanel disputes={disputes} />
        )
      ) : (
        <>
          {/* Top Section — Pending Follow Requests */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#16A34A]" />
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
              {t('social.followRequests', 'Follow Requests')}
            </h3>
            {followRequests.length > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                {followRequests.length}
              </span>
            )}
          </div>
        </div>

        {followRequests.length === 0 ? (
          <div className="px-5 py-7 text-center text-xs text-slate-400">
            {t('social.noFollowRequests', 'No pending follow requests')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {followRequests.map((reqUser) => {
              const rBadge = ROLE_BADGES[reqUser.role] || ROLE_BADGES.worker;
              const reqName = getPublicDisplayName(reqUser);
              const reqAvatar = getPublicAvatar(reqUser);
              const sub = toTitleCase(
                reqUser.employerProfile?.companyName ||
                  reqUser.studentProfile?.college ||
                  reqUser.workerProfile?.trades?.[0] ||
                  ''
              );
              const isBusy = actingId === reqUser._id;

              return (
                <div
                  key={reqUser._id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div
                    onClick={() => navigate(`/profile/${reqUser._id}`)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer group"
                  >
                    <UserAvatar src={reqAvatar} name={reqName} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 truncate group-hover:underline">
                          {reqName}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${rBadge.cls}`}
                        >
                          {rBadge.label}
                        </span>
                        {reqUser.isPrivate && <Lock className="h-3 w-3 text-slate-400 shrink-0" />}
                      </div>
                      {sub && <p className="text-xs text-slate-500 truncate">{sub}</p>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRequestAction(reqUser._id, 'accept')}
                      disabled={isBusy}
                      className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
                    >
                      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      <span>{t('social.confirm', 'Confirm')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestAction(reqUser._id, 'decline')}
                      disabled={isBusy}
                      className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-3 py-1.5 text-xs font-semibold text-slate-600 transition disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t('common.delete', 'Delete')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Section — Activity Feed */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
            {t('notifications.activityFeed', 'Recent Activity')}
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">
            {activityFeed.length} {activityFeed.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {activityFeed.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={t('notifications.allCaughtUp', "You're all caught up")}
            description={t(
              'notifications.empty',
              'New follow requests, endorsements, and shift alerts will appear here.'
            )}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {activityFeed.map((notif) => {
              const sender = notif.sender || {};
              const senderName = getPublicDisplayName(sender, 'JobMatch Member');
              const senderAvatar = getPublicAvatar(sender);
              const { Icon, cls } = getNotifTypeMeta(notif.type);
              const isHighlighted = !notif.isRead || highlightedUnreadIds.has(String(notif._id));
              const showFollowBackBtn =
                Boolean(sender._id) &&
                String(sender._id) !== String(user?._id) &&
                sender.role !== 'admin' &&
                ['new_follower', 'follow_request_accepted', 'endorsement'].includes(notif.type);

              return (
                <div
                  key={notif._id}
                  className={`px-4 sm:px-5 py-3.5 flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 transition ${
                    isHighlighted ? 'bg-emerald-50/35' : 'bg-white hover:bg-slate-50/70'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (notif.type === 'payment_dispute' && showDisputesTab) {
                        setSubTab('disputes');
                      } else if (sender._id) {
                        navigate(`/profile/${sender._id}`);
                      }
                    }}
                    className={`flex items-center gap-3 min-w-0 flex-1 ${
                      (notif.type === 'payment_dispute' && showDisputesTab) || sender._id
                        ? 'cursor-pointer group'
                        : ''
                    }`}
                  >
                    <div className="relative shrink-0">
                      <UserAvatar src={senderAvatar} name={senderName} size="md" />
                      <span
                        className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border shadow-2xs ${cls}`}
                      >
                        <Icon className="h-2.5 w-2.5" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 group-hover:underline">
                          {senderName}
                        </span>
                        {sender.role === 'admin' && (
                          <ShieldCheck className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        )}
                        <span className="text-xs sm:text-sm text-slate-700">
                          {notif.message?.startsWith(senderName)
                            ? notif.message.slice(senderName.length).trim()
                            : notif.message}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatTimeAgo(notif.createdAt)}
                      </p>
                    </div>
                  </div>

                  {showFollowBackBtn && (
                    <FollowButton
                      targetUserId={sender._id}
                      initialStatus={notif.viewerFollowStatus}
                      isFollowedBy={Boolean(notif.isFollowedBy || notif.type === 'new_follower')}
                      size="xs"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
