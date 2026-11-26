/* oxlint-disable react/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
  const [urgentShiftAlerts, setUrgentShiftAlerts] = useState([]);
  const [acceptedShiftAlerts, setAcceptedShiftAlerts] = useState([]);
  const [lastWorkerAvailabilityEvent, setLastWorkerAvailabilityEvent] = useState(null);
  const [lastWorkerRadarUpdate, setLastWorkerRadarUpdate] = useState(null);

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
      const res = await API.get('/social/follow-requests');
      if (res.data?.success) {
        setPendingFollowRequestsCount(Number(res.data.count) || 0);
      }
    } catch {
      // Ignore silent background follow requests count failures
    }
  }, [user?._id, token]);

  useEffect(() => {
    if (!user?._id || !token) return;

    let cancelled = false;

    const loadInitialCounts = async () => {
      try {
        const [convRes, reqRes] = await Promise.allSettled([
          API.get('/chat/conversations'),
          API.get('/social/follow-requests'),
        ]);
        if (cancelled) return;
        if (convRes.status === 'fulfilled' && convRes.value.data?.success) {
          setTotalUnreadMessages(Number(convRes.value.data.totalUnread) || 0);
        }
        if (reqRes.status === 'fulfilled' && reqRes.value.data?.success) {
          setPendingFollowRequestsCount(Number(reqRes.value.data.count) || 0);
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

    sock.on('follow_request_received', ({ pendingCount, cancelled: isCancelled } = {}) => {
      if (typeof pendingCount === 'number') {
        setPendingFollowRequestsCount(pendingCount);
      } else {
        setPendingFollowRequestsCount((prev) => Math.max(0, prev + (isCancelled ? -1 : 1)));
      }
    });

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

    queueMicrotask(() => {
      if (!cancelled) setSocket(sock);
    });

    return () => {
      cancelled = true;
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
        urgentShiftAlerts: isAuthed ? urgentShiftAlerts : [],
        setUrgentShiftAlerts,
        dismissUrgentShiftAlert,
        acceptedShiftAlerts: isAuthed ? acceptedShiftAlerts : [],
        dismissAcceptedShiftAlert,
        lastWorkerAvailabilityEvent: isAuthed ? lastWorkerAvailabilityEvent : null,
        lastWorkerRadarUpdate: isAuthed ? lastWorkerRadarUpdate : null,
        joinEmployerRadarCity,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export default SocketContext;
