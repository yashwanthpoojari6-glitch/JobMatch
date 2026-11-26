/* oxlint-disable react/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import API from '../api/axios';
import { SOCKET_URL } from '../utils/mediaUrl';

const SocketContext = createContext(null);

const EMPTY_ONLINE_SET = new Set();

export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }) {
  const { user, token, updateUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const [pendingFollowRequestsCount, setPendingFollowRequestsCount] = useState(0);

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
      // Ignore transient unread fetch failures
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
      // Ignore transient fetch failures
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
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export default SocketContext;
