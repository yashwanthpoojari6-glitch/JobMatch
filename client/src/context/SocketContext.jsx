/* oxlint-disable react/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import API from '../api/axios';
import { SOCKET_URL } from '../utils/mediaUrl';

const SocketContext = createContext(null);

const EMPTY_ONLINE_SET = new Set();

function playRadarAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore autoplay restrictions before user interaction
  }
}

export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }) {
  const { user, token, updateUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const [pendingFollowRequestsCount, setPendingFollowRequestsCount] = useState(0);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [notificationToasts, setNotificationToasts] = useState([]);
  const [latestNotificationEvent, setLatestNotificationEvent] = useState(null);
  const [urgentShiftAlerts, setUrgentShiftAlerts] = useState([]);
  const [acceptedShiftAlerts, setAcceptedShiftAlerts] = useState([]);
  const [lastWorkerAvailabilityEvent, setLastWorkerAvailabilityEvent] = useState(null);
  const [lastWorkerRadarUpdate, setLastWorkerRadarUpdate] = useState(null);
  const [lastShiftHandshakeEvent, setLastShiftHandshakeEvent] = useState(null);
  const [adminSosAlerts, setAdminSosAlerts] = useState([]);
  const toastTimersRef = useRef(new Map());

  const dismissNotificationToast = useCallback((toastId) => {
    if (!toastId) return;
    const key = String(toastId);
    const existingTimer = toastTimersRef.current.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(key);
    }
    setNotificationToasts((prev) => prev.filter((item) => String(item.id) !== key));
  }, []);

  const dismissUrgentShiftAlert = useCallback((alertId) => {
    if (!alertId) return;
    setUrgentShiftAlerts((prev) =>
      prev.filter((item) => String(item.shiftId || item.jobId) !== String(alertId))
    );
  }, []);

  const dismissAcceptedShiftAlert = useCallback((shiftId) => {
    if (!shiftId) return;
    setAcceptedShiftAlerts((prev) =>
      prev.filter((item) => String(item.shiftId) !== String(shiftId))
    );
  }, []);

  const joinEmployerRadarCity = useCallback(
    (city) => {
      if (!socket || !city) return;
      socket.emit('join_employer_radar', { city });
    },
    [socket]
  );

  const isAuthed = Boolean(user?._id && token);

  const refreshUnreadCount = useCallback(async () => {
    if (!user?._id || !token) {
      setTotalUnreadMessages(0);
      return;
    }
    try {
      const res = await API.get('/chat/conversations');
      if (res.data?.success) {
        setTotalUnreadMessages(Number(res.data.totalUnread) || 0);
      }
    } catch {
      // Ignore silent background unread count refresh failures
    }
  }, [user?._id, token]);

  const refreshFollowRequestsCount = useCallback(async () => {
    if (!user?._id || !token) {
      setPendingFollowRequestsCount(0);
      return;
    }
    try {
      const res = await API.get('/users/follow-requests');
      if (res.data?.success) {
        setPendingFollowRequestsCount(Number(res.data.count) || 0);
      }
    } catch {
      // Ignore silent background follow requests count failures
    }
  }, [user?._id, token]);

  const refreshNotificationsCount = useCallback(async () => {
    if (!user?._id || !token) {
      setUnreadNotificationsCount(0);
      setPendingFollowRequestsCount(0);
      return;
    }
    try {
      const res = await API.get('/notifications');
      if (res.data?.success) {
        setUnreadNotificationsCount(Number(res.data.unreadCount) || 0);
        setPendingFollowRequestsCount(Number(res.data.pendingRequestsCount) || 0);
      }
    } catch {
      // Ignore silent background notifications count failures
    }
  }, [user?._id, token]);

  useEffect(() => {
    if (!user?._id || !token) return;

    let cancelled = false;
    const activeTimers = toastTimersRef.current;

    const loadInitialCounts = async () => {
      try {
        const [convRes, notifRes] = await Promise.allSettled([
          API.get('/chat/conversations'),
          API.get('/notifications'),
        ]);
        if (cancelled) return;
        if (convRes.status === 'fulfilled' && convRes.value.data?.success) {
          setTotalUnreadMessages(Number(convRes.value.data.totalUnread) || 0);
        }
        if (notifRes.status === 'fulfilled' && notifRes.value.data?.success) {
          setUnreadNotificationsCount(Number(notifRes.value.data.unreadCount) || 0);
          setPendingFollowRequestsCount(Number(notifRes.value.data.pendingRequestsCount) || 0);
        }
      } catch {
        // Ignore transient initial fetch failures
      }
    };
    loadInitialCounts();

    const sock = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    sock.on('online_users_list', (ids) => {
      if (Array.isArray(ids)) {
        setOnlineUserIds(new Set(ids.map(String)));
      }
    });

    sock.on('user_online', ({ userId } = {}) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.add(String(userId));
        return next;
      });
    });

    sock.on('user_offline', ({ userId } = {}) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(String(userId));
        return next;
      });
    });

    sock.on('receive_message', ({ message } = {}) => {
      if (!message) return;
      if (String(message.sender) !== String(user._id)) {
        setTotalUnreadMessages((prev) => prev + 1);
      }
    });

    const handleFollowRequestEvent = ({ pendingCount, cancelled: isCancelled } = {}) => {
      if (typeof pendingCount === 'number') {
        setPendingFollowRequestsCount(pendingCount);
      } else {
        setPendingFollowRequestsCount((prev) => Math.max(0, prev + (isCancelled ? -1 : 1)));
      }
    };

    sock.on('follow_request_received', handleFollowRequestEvent);
    sock.on('new_follow_request', handleFollowRequestEvent);

    sock.on('follow_request_accepted', ({ accepterId, myFollowingIds, myFollowRequestsSent } = {}) => {
      if (!accepterId || !updateUser) return;
      const accepterStr = String(accepterId);
      updateUser((prev) => {
        if (!prev) return prev;
        const nextFollowing = Array.isArray(myFollowingIds)
          ? myFollowingIds
          : Array.from(
              new Set([
                ...(Array.isArray(prev.following) ? prev.following.map(String) : []),
                accepterStr,
              ])
            );
        const nextSent = Array.isArray(myFollowRequestsSent)
          ? myFollowRequestsSent
          : (Array.isArray(prev.followRequestsSent) ? prev.followRequestsSent : []).filter(
              (id) => String(id) !== accepterStr
            );
        return {
          ...prev,
          following: nextFollowing,
          followingCount: nextFollowing.length,
          followRequestsSent: nextSent,
        };
      });
    });

    sock.on('follow_updated', ({ targetUserId, followerId, isFollowing, followersCount } = {}) => {
      if (!updateUser || !followerId) return;
      if (targetUserId && String(targetUserId) !== String(user._id)) return;
      const followerStr = String(followerId);
      updateUser((prev) => {
        if (!prev) return prev;
        const existing = Array.isArray(prev.followers) ? prev.followers.map(String) : [];
        const nextFollowers = isFollowing
          ? Array.from(new Set([...existing, followerStr]))
          : existing.filter((id) => id !== followerStr);
        return {
          ...prev,
          followers: nextFollowers,
          followersCount:
            typeof followersCount === 'number' ? followersCount : nextFollowers.length,
        };
      });
    });

    sock.on('new_notification', (payload = {}) => {
      const notif = payload.notification;
      if (typeof payload.unreadCount === 'number') {
        setUnreadNotificationsCount(payload.unreadCount);
      } else {
        setUnreadNotificationsCount((prev) => prev + 1);
      }
      setLatestNotificationEvent({ ...payload, receivedAt: Date.now() });

      if (notif) {
        const toastId = String(notif._id || `${notif.type}-${Date.now()}`);
        setNotificationToasts((prev) => {
          const filtered = prev.filter((item) => String(item.id) !== toastId);
          return [{ id: toastId, notification: notif }, ...filtered].slice(0, 4);
        });
        const oldTimer = activeTimers.get(toastId);
        if (oldTimer) clearTimeout(oldTimer);
        const timerId = setTimeout(() => {
          activeTimers.delete(toastId);
          setNotificationToasts((prev) => prev.filter((item) => String(item.id) !== toastId));
        }, 5500);
        activeTimers.set(toastId, timerId);
      }
    });

    sock.on('notifications_sync', ({ unreadCount, pendingCount } = {}) => {
      if (typeof unreadCount === 'number') {
        setUnreadNotificationsCount(unreadCount);
      }
      if (typeof pendingCount === 'number') {
        setPendingFollowRequestsCount(pendingCount);
      }
      setLatestNotificationEvent({ unreadCount, pendingCount, receivedAt: Date.now() });
    });

    sock.on('urgent_shift_alert', (alertData) => {
      const alertKey = alertData?.shiftId || alertData?.jobId;
      if (!alertKey) return;
      playRadarAlertChime();
      setUrgentShiftAlerts((prev) => {
        const filtered = prev.filter(
          (item) => String(item.shiftId || item.jobId) !== String(alertKey)
        );
        return [alertData, ...filtered].slice(0, 6);
      });
    });

    sock.on('urgent_shift_claimed', ({ shiftId } = {}) => {
      if (!shiftId) return;
      setUrgentShiftAlerts((prev) =>
        prev.filter((item) => String(item.shiftId || item.jobId) !== String(shiftId))
      );
    });

    sock.on('urgent_shift_accepted', (payload) => {
      if (!payload || !payload.shiftId) return;
      playRadarAlertChime();
      setAcceptedShiftAlerts((prev) => [payload, ...prev].slice(0, 5));
    });

    sock.on('worker_availability_changed', (payload) => {
      if (!payload || !payload.workerId) return;
      setLastWorkerAvailabilityEvent({ ...payload, receivedAt: Date.now() });
    });

    sock.on('worker_radar_update', (payload) => {
      if (!payload || !payload.workerId) return;
      setLastWorkerRadarUpdate({ ...payload, receivedAt: Date.now() });
    });

    sock.on('shift_handshake_updated', (payload) => {
      if (!payload) return;
      setLastShiftHandshakeEvent({ ...payload, receivedAt: Date.now() });
    });

    sock.on('admin_sos_alert', (payload) => {
      if (!payload || !payload._id) return;
      playRadarAlertChime();
      setAdminSosAlerts((prev) => {
        const filtered = prev.filter((item) => String(item._id) !== String(payload._id));
        return [payload, ...filtered].slice(0, 20);
      });
    });

    queueMicrotask(() => {
      if (!cancelled) setSocket(sock);
    });

    return () => {
      cancelled = true;
      for (const timerId of activeTimers.values()) {
        clearTimeout(timerId);
      }
      activeTimers.clear();
      sock.disconnect();
    };
  }, [user?._id, token, updateUser]);

  return (
    <SocketContext.Provider
      value={{
        socket: isAuthed ? socket : null,
        onlineUserIds: isAuthed ? onlineUserIds : EMPTY_ONLINE_SET,
        totalUnreadMessages: isAuthed ? totalUnreadMessages : 0,
        setTotalUnreadMessages,
        refreshUnreadCount,
        pendingFollowRequestsCount: isAuthed ? pendingFollowRequestsCount : 0,
        setPendingFollowRequestsCount,
        refreshFollowRequestsCount,
        unreadNotificationsCount: isAuthed ? unreadNotificationsCount : 0,
        setUnreadNotificationsCount,
        refreshNotificationsCount,
        notificationToasts: isAuthed ? notificationToasts : [],
        dismissNotificationToast,
        latestNotificationEvent: isAuthed ? latestNotificationEvent : null,
        urgentShiftAlerts: isAuthed ? urgentShiftAlerts : [],
        setUrgentShiftAlerts,
        dismissUrgentShiftAlert,
        acceptedShiftAlerts: isAuthed ? acceptedShiftAlerts : [],
        dismissAcceptedShiftAlert,
        lastWorkerAvailabilityEvent: isAuthed ? lastWorkerAvailabilityEvent : null,
        lastWorkerRadarUpdate: isAuthed ? lastWorkerRadarUpdate : null,
        lastShiftHandshakeEvent: isAuthed ? lastShiftHandshakeEvent : null,
        adminSosAlerts: isAuthed ? adminSosAlerts : [],
        setAdminSosAlerts,
        joinEmployerRadarCity,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export default SocketContext;
