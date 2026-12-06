import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, UserPlus, UserCheck, Heart, MessageCircle, Award, X, Handshake, ShieldAlert, Star, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { requestDisputesSubTab } from '../utils/notificationNav';
import UserAvatar from './UserAvatar';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';

const DASHBOARD_BY_ROLE = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

function getToastMeta(type, t) {
  switch (type) {
    case 'follow_request':
      return { Icon: UserPlus, pillCls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('notifications.toasts.followRequest', 'Follow Request') };
    case 'new_follower':
      return { Icon: UserPlus, pillCls: 'bg-emerald-50 text-[#15803D] border-emerald-200', label: t('notifications.toasts.newFollower', 'New Follower') };
    case 'follow_request_accepted':
      return { Icon: UserCheck, pillCls: 'bg-sky-50 text-sky-700 border-sky-200', label: t('notifications.toasts.accepted', 'Accepted') };
    case 'post_like':
      return { Icon: Heart, pillCls: 'bg-rose-50 text-rose-600 border-rose-200', label: t('notifications.toasts.postLike', 'Post Like') };
    case 'post_comment':
      return { Icon: MessageCircle, pillCls: 'bg-indigo-50 text-indigo-700 border-indigo-200', label: t('notifications.toasts.postComment', 'Comment') };
    case 'endorsement':
      return { Icon: Award, pillCls: 'bg-emerald-50 text-[#15803D] border-emerald-200', label: t('notifications.toasts.endorsement', 'Endorsement') };
    case 'offer_proposed':
      return { Icon: Handshake, pillCls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('notifications.toasts.offerProposed', 'Custom Offer') };
    case 'offer_updated':
      return { Icon: Handshake, pillCls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('notifications.toasts.offerUpdated', 'Offer Updated') };
    case 'offer_countered':
      return { Icon: Handshake, pillCls: 'bg-sky-50 text-sky-700 border-sky-200', label: t('notifications.toasts.offerCountered', 'Counter-Offer') };
    case 'offer_accepted':
      return { Icon: Handshake, pillCls: 'bg-emerald-50 text-[#15803D] border-emerald-200', label: t('notifications.toasts.offerAccepted', 'Offer Accepted') };
    case 'offer_declined':
      return { Icon: Handshake, pillCls: 'bg-rose-50 text-rose-600 border-rose-200', label: t('notifications.toasts.offerDeclined', 'Offer Declined') };
    case 'safety_report':
      return { Icon: ShieldAlert, pillCls: 'bg-rose-50 text-rose-600 border-rose-200', label: t('notifications.toasts.safetyReport', 'Safety Report') };
    case 'sos_alert':
      return { Icon: ShieldAlert, pillCls: 'bg-rose-600 text-white border-rose-700', label: t('notifications.toasts.sosAlert', 'Emergency SOS Alert') };
    case 'shift_cancelled':
      return { Icon: X, pillCls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('notifications.toasts.shiftCancelled', 'Shift Cancelled') };
    case 'payment_dispute':
      return { Icon: AlertTriangle, pillCls: 'bg-rose-50 text-rose-600 border-rose-200', label: t('notifications.toasts.paymentDispute', 'Payment Dispute') };
    case 'performance_review':
      return { Icon: Star, pillCls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('notifications.toasts.performanceReview', 'New Rating') };
    default:
      return { Icon: Bell, pillCls: 'bg-slate-100 text-slate-700 border-slate-200', label: t('notifications.toasts.activity', 'Activity') };
  }
}

export default function NotificationToastStack() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const socketCtx = useSocket();
  const toasts = socketCtx?.notificationToasts || [];
  const dismissToast = socketCtx?.dismissNotificationToast;

  if (!user || toasts.length === 0) return null;

  const dashboardPath = DASHBOARD_BY_ROLE[user.role] || '/';

  return (
    <div
      className="fixed top-4 right-4 z-[60] w-80 sm:w-96 space-y-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map(({ id, notification }) => {
        if (!notification) return null;
        const sender = notification.sender || {};
        const senderName = getPublicDisplayName(sender, t('common.member', 'JobMatch Member'));
        const senderAvatar = getPublicAvatar(sender);
        const { Icon, pillCls, label } = getToastMeta(notification.type, t);

        return (
          <div
            key={id}
            role="button"
            tabIndex={0}
            onClick={() => {
              dismissToast?.(id);
              if (notification.type === 'payment_dispute' && user.role !== 'admin') {
                requestDisputesSubTab();
              }
              navigate(`${dashboardPath}?tab=notifications`);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                dismissToast?.(id);
                if (notification.type === 'payment_dispute' && user.role !== 'admin') {
                  requestDisputesSubTab();
                }
                navigate(`${dashboardPath}?tab=notifications`);
              }
            }}
            className="pointer-events-auto group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-3.5 shadow-[0_12px_32px_rgba(15,23,42,0.14)] hover:border-[#16A34A] cursor-pointer transition-all"
          >
            <UserAvatar src={senderAvatar} name={senderName} size="sm" className="mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${pillCls}`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-900 leading-snug line-clamp-2">
                {notification.message}
              </p>
              <p className="text-[10.5px] font-medium text-[#16A34A] mt-0.5 group-hover:underline">
                {t('notifications.toasts.clickToView', 'Click to view Notifications')}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast?.(id);
              }}
              aria-label={t('notifications.toasts.dismiss', 'Dismiss notification')}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
