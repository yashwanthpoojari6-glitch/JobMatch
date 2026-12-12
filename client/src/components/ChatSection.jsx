import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import UserAvatar from './UserAvatar';
import FollowButton from './FollowButton';
import WorkPhotoLightbox from './WorkPhotoLightbox';
import VoiceRecorder from './VoiceRecorder';
import CompactAudioPlayer from './CompactAudioPlayer';
import SafetyReportModal from './SafetyReportModal';
import EmptyState from './EmptyState';
import { ChatListSkeleton } from './Skeletons';
import { resolveUploadUrl, handleMediaImgError } from '../utils/mediaUrl';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import {
  MessageSquare,
  Search,
  Send,
  UserPlus,
  X,
  ArrowLeft,
  Check,
  CheckCheck,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Image as ImageIcon,
  Video,
  Lock,
  Globe,
  AlertCircle,
  Trash2,
  ChevronDown,
  Mic,
} from 'lucide-react';

const MAX_CHAT_BYTES = 25 * 1024 * 1024;
const ALLOWED_CHAT_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_CHAT_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const ROLE_PILLS = {
  worker: { label: 'Worker', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  employer: { label: 'Employer', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  student: { label: 'Student', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  admin: { label: 'Admin', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
};

function formatTimeShort(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatConvDate(dateInput, t) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  const now = new Date();
  const isSameDay = d.toDateString() === now.toDateString();
  if (isSameDay) return formatTimeShort(dateInput);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return t('chat.yesterday', 'Yesterday');
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function ChatSection({ initialRecipientId = null, onRecipientHandled }) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket || null;
  const onlineUserIds = socketCtx?.onlineUserIds || new Set();
  const setTotalUnreadMessages = socketCtx?.setTotalUnreadMessages;
  const refreshUnreadCount = socketCtx?.refreshUnreadCount;

  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [convSearch, setConvSearch] = useState('');

  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);

  // Chat attachment state
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');
  const [mediaKind, setMediaKind] = useState(''); // 'image' | 'video' | ''
  const [mediaError, setMediaError] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [openDeleteMenuId, setOpenDeleteMenuId] = useState(null);
  const [deletingMsgId, setDeletingMsgId] = useState(null);
  const [voiceRecorderOpen, setVoiceRecorderOpen] = useState(false);
  const [safetyReportOpen, setSafetyReportOpen] = useState(false);
  const [safetyToast, setSafetyToast] = useState('');

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  // Typing indicator state: { [conversationId]: boolean }
  const [typingMap, setTypingMap] = useState({});
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  // New Chat directory modal / drawer
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  const messagesEndRef = useRef(null);
  const activeConvIdRef = useRef(null);

  useEffect(() => {
    activeConvIdRef.current = activeConv?._id ? String(activeConv._id) : null;
  }, [activeConv?._id]);

  useEffect(() => {
    return () => {
      if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    };
  }, [mediaPreviewUrl]);

  const clearChatMedia = () => {
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(null);
    setMediaPreviewUrl('');
    setMediaKind('');
    setMediaError('');
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleSelectChatMedia = (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError('');

    const allowed = kind === 'image' ? ALLOWED_CHAT_IMAGE_MIMES : ALLOWED_CHAT_VIDEO_MIMES;
    if (!allowed.has(file.mimetype || file.type)) {
      setMediaError(
        kind === 'image'
          ? 'Only JPG, PNG, and WebP images are allowed.'
          : 'Only MP4, WebM, and MOV videos are allowed.'
      );
      e.target.value = '';
      return;
    }

    if (file.size > MAX_CHAT_BYTES) {
      setMediaError('Media attachment cannot exceed 25 MB.');
      e.target.value = '';
      return;
    }

    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(file);
    setMediaKind(kind);
    setMediaPreviewUrl(URL.createObjectURL(file));
  };

  const handleToggleMyDmPrivacy = async () => {
    if (privacyBusy) return;
    const nextMode = user?.dmPrivacy === 'followers_only' ? 'public' : 'followers_only';
    setPrivacyBusy(true);
    try {
      const res = await API.patch('/social/dm-privacy', { dmPrivacy: nextMode });
      if (res.data?.success) {
        updateUser({ dmPrivacy: res.data.dmPrivacy });
      }
    } catch (err) {
      console.error('handleToggleMyDmPrivacy Error:', err);
    } finally {
      setPrivacyBusy(false);
    }
  };

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadConvs = async () => {
      try {
        const res = await API.get('/chat/conversations');
        if (!cancelled && res.data?.success) {
          setConversations(res.data.conversations || []);
          if (setTotalUnreadMessages) {
            setTotalUnreadMessages(Number(res.data.totalUnread) || 0);
          }
        }
      } catch (err) {
        console.error('fetchConversations Error:', err);
      } finally {
        if (!cancelled) setLoadingConvs(false);
      }
    };
    loadConvs();
    return () => {
      cancelled = true;
    };
  }, [setTotalUnreadMessages]);

  const loadThreadMessages = useCallback(
    async (conv) => {
      if (!conv?._id) return;
      setActiveConv(conv);
      setVoiceRecorderOpen(false);
      setLoadingMessages(true);
      try {
        const res = await API.get(`/chat/conversations/${conv._id}/messages`);
        if (res.data?.success) {
          setMessages(res.data.messages || []);
          setConversations((prev) => {
            const next = prev.map((c) =>
              String(c._id) === String(conv._id) ? { ...c, unreadCount: 0 } : c
            );
            const total = next.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
            if (setTotalUnreadMessages) setTotalUnreadMessages(total);
            return next;
          });
          scrollToBottom();
        }
      } catch (err) {
        console.error('loadThreadMessages Error:', err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [scrollToBottom, setTotalUnreadMessages]
  );

  // Start or open a conversation with recipientId
  const openOrStartConversation = useCallback(
    async (recipientId) => {
      if (!recipientId) return;
      try {
        const res = await API.post('/chat/conversations/start', { recipientId });
        if (res.data?.success && res.data.conversation) {
          const conv = res.data.conversation;
          setConversations((prev) => {
            const exists = prev.some((c) => String(c._id) === String(conv._id));
            return exists
              ? prev.map((c) => (String(c._id) === String(conv._id) ? conv : c))
              : [conv, ...prev];
          });
          setNewChatOpen(false);
          setMediaError('');
          await loadThreadMessages(conv);
        }
      } catch (err) {
        console.error('openOrStartConversation Error:', err);
        setMediaError(err.response?.data?.message || 'Unable to open conversation.');
      }
    },
    [loadThreadMessages]
  );

  // Handle deep-link initialRecipientId from Feed / Employer / Scorecard
  useEffect(() => {
    if (!initialRecipientId) return;
    let cancelled = false;
    const openDeepLink = async () => {
      try {
        const res = await API.post('/chat/conversations/start', {
          recipientId: initialRecipientId,
        });
        if (!cancelled && res.data?.success && res.data.conversation) {
          const conv = res.data.conversation;
          setConversations((prev) => {
            const exists = prev.some((c) => String(c._id) === String(conv._id));
            return exists
              ? prev.map((c) => (String(c._id) === String(conv._id) ? conv : c))
              : [conv, ...prev];
          });
          setNewChatOpen(false);
          await loadThreadMessages(conv);
        }
      } catch (err) {
        console.error('openOrStartConversation Error:', err);
      } finally {
        if (!cancelled) onRecipientHandled?.();
      }
    };
    openDeepLink();
    return () => {
      cancelled = true;
    };
  }, [initialRecipientId, loadThreadMessages, onRecipientHandled]);

  // Search directory users for "New Chat"
  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoadingDirectory(true);
      try {
        const res = await API.get('/chat/users', { params: { q: userSearchQuery.trim() } });
        if (active && res.data?.success) {
          setDirectoryUsers(res.data.users || []);
        }
      } catch (err) {
        console.error('searchChatUsers Error:', err);
      } finally {
        if (active) setLoadingDirectory(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [newChatOpen, userSearchQuery]);

  // Socket.IO Real-Time Event Listeners
  useEffect(() => {
    if (!socket || !user?._id) return;

    const handleReceiveMessage = ({ conversationId, message, conversation } = {}) => {
      if (!message || !conversationId) return;
      const cid = String(conversationId);
      const isViewingThis = activeConvIdRef.current === cid;
      const isIncoming = String(message.sender) !== String(user._id);

      // Update active thread messages (deduplicated by _id)
      if (isViewingThis) {
        setMessages((prev) => {
          if (prev.some((m) => String(m._id) === String(message._id))) return prev;
          return [...prev, message];
        });
        scrollToBottom();

        if (isIncoming) {
          API.patch(`/chat/conversations/${cid}/read`)
            .then(() => refreshUnreadCount?.())
            .catch(() => { });
        }
      }

      // Update conversation list snippet & order
      setConversations((prev) => {
        const idx = prev.findIndex((c) => String(c._id) === cid);
        const existing = idx >= 0 ? prev[idx] : null;
        const merged = {
          ...(existing || {}),
          ...(conversation || {}),
          lastMessageText:
            message.text?.slice(0, 120) ||
            (message.mediaType === 'video'
              ? '🎥 Sent a video'
              : message.mediaType === 'image'
                ? '📷 Sent a photo'
                : conversation?.lastMessageText || ''),
          lastMessageSender: message.sender,
          lastMessageAt: message.createdAt || new Date().toISOString(),
          unreadCount: isViewingThis
            ? 0
            : isIncoming
              ? (existing?.unreadCount || 0) + 1
              : existing?.unreadCount || 0,
        };
        const rest = prev.filter((c) => String(c._id) !== cid);
        const nextList = [merged, ...rest];
        const total = nextList.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
        if (setTotalUnreadMessages) setTotalUnreadMessages(total);
        return nextList;
      });
    };

    const handleTyping = ({ conversationId } = {}) => {
      if (!conversationId) return;
      setTypingMap((prev) => ({ ...prev, [String(conversationId)]: true }));
    };

    const handleStopTyping = ({ conversationId } = {}) => {
      if (!conversationId) return;
      setTypingMap((prev) => ({ ...prev, [String(conversationId)]: false }));
    };

    const handleMessagesDelivered = ({ receiverId, deliveredAt, conversationIds } = {}) => {
      const activeId = activeConvIdRef.current;
      if (!activeId) return;
      if (Array.isArray(conversationIds) && !conversationIds.includes(activeId)) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m.sender) === String(user._id) &&
            (!receiverId || String(m.receiver) === String(receiverId)) &&
            !m.deliveredAt
            ? { ...m, deliveredAt: deliveredAt || new Date().toISOString() }
            : m
        )
      );
    };

    const handleMessagesRead = ({ conversationId, readAt } = {}) => {
      if (!conversationId) return;
      if (activeConvIdRef.current === String(conversationId)) {
        const ts = readAt || new Date().toISOString();
        setMessages((prev) =>
          prev.map((m) =>
            String(m.sender) === String(user._id) && !m.readAt
              ? { ...m, readAt: ts, deliveredAt: m.deliveredAt || ts }
              : m
          )
        );
      }
    };

    const handleMessageDeletedEveryone = ({
      conversationId,
      messageId,
      deletedForEveryoneAt,
      isLatest,
    } = {}) => {
      if (!conversationId || !messageId) return;
      const cid = String(conversationId);
      if (activeConvIdRef.current === cid) {
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(messageId)
              ? {
                ...m,
                deletedForEveryone: true,
                deletedForEveryoneAt: deletedForEveryoneAt || new Date().toISOString(),
                text: '',
                mediaType: 'none',
                mediaUrl: '',
              }
              : m
          )
        );
      }
      if (isLatest) {
        setConversations((prev) =>
          prev.map((c) =>
            String(c._id) === cid
              ? { ...c, lastMessageText: '🚫 This message was deleted' }
              : c
          )
        );
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('typing', handleTyping);
    socket.on('stop_typing', handleStopTyping);
    socket.on('messages_delivered', handleMessagesDelivered);
    socket.on('messages_read', handleMessagesRead);
    socket.on('message_deleted_everyone', handleMessageDeletedEveryone);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('typing', handleTyping);
      socket.off('stop_typing', handleStopTyping);
      socket.off('messages_delivered', handleMessagesDelivered);
      socket.off('messages_read', handleMessagesRead);
      socket.off('message_deleted_everyone', handleMessageDeletedEveryone);
    };
  }, [socket, user?._id, scrollToBottom, refreshUnreadCount, setTotalUnreadMessages]);

  useEffect(() => {
    if (!openDeleteMenuId) return;
    const handleOutside = (e) => {
      if (!e.target?.closest?.('[data-delete-menu]')) {
        setOpenDeleteMenuId(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpenDeleteMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openDeleteMenuId]);

  const handleDeleteMessage = async (msgId, scope) => {
    if (!msgId || deletingMsgId) return;
    setDeletingMsgId(msgId);
    setOpenDeleteMenuId(null);
    try {
      const res = await API.delete(`/chat/messages/${msgId}`, { params: { scope } });
      if (res.data?.success) {
        if (scope === 'me') {
          setMessages((prev) => prev.filter((m) => String(m._id) !== String(msgId)));
        } else {
          setMessages((prev) => {
            const next = prev.map((m) =>
              String(m._id) === String(msgId)
                ? { ...m, deletedForEveryone: true, text: '', mediaType: 'none', mediaUrl: '' }
                : m
            );
            const last = next[next.length - 1];
            if (last && String(last._id) === String(msgId) && activeConv?._id) {
              setConversations((convs) =>
                convs.map((c) =>
                  String(c._id) === String(activeConv._id)
                    ? { ...c, lastMessageText: '🚫 This message was deleted' }
                    : c
                )
              );
            }
            return next;
          });
        }
      }
    } catch (err) {
      console.error('deleteMessage Error:', err);
    } finally {
      setDeletingMsgId(null);
    }
  };

  const emitStopTyping = () => {
    if (!socket || !activeConv?.otherParticipant?._id || !activeConv?._id) return;
    if (isTypingRef.current) {
      isTypingRef.current = false;
      socket.emit('stop_typing', {
        toUserId: activeConv.otherParticipant._id,
        conversationId: activeConv._id,
      });
    }
  };

  const handleInputChange = (val) => {
    setMessageInput(val);
    if (!socket || !activeConv?.otherParticipant?._id || !activeConv?._id) return;

    if (!isTypingRef.current && val.trim()) {
      isTypingRef.current = true;
      socket.emit('typing', {
        toUserId: activeConv.otherParticipant._id,
        conversationId: activeConv._id,
      });
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitStopTyping();
    }, 1400);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const clean = messageInput.trim();
    if ((!clean && !mediaFile) || !activeConv?._id || sending || activeConv.canMessage === false) {
      return;
    }

    setSending(true);
    setMediaError('');
    setMessageInput('');
    emitStopTyping();

    try {
      let res;
      if (mediaFile) {
        const formData = new FormData();
        formData.append('text', clean);
        formData.append('media', mediaFile);
        res = await API.post(`/chat/conversations/${activeConv._id}/messages`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await API.post(`/chat/conversations/${activeConv._id}/messages`, {
          text: clean,
        });
      }

      if (res.data?.success && res.data.message) {
        const savedMsg = res.data.message;
        setMessages((prev) => {
          if (prev.some((m) => String(m._id) === String(savedMsg._id))) return prev;
          return [...prev, savedMsg];
        });
        clearChatMedia();
        scrollToBottom();
      }
    } catch (err) {
      console.error('sendMessage Error:', err);
      setMessageInput(clean);
      if (err.response?.data?.code === 'FOLLOW_REQUIRED' || err.response?.data?.code === 'PRIVATE_ACCOUNT') {
        setActiveConv((prev) => (prev ? { ...prev, canMessage: false, isFollowing: false } : prev));
        setMediaError(
          err.response?.data?.message || 'This account is private. Follow them to send messages.'
        );
      } else {
        setMediaError(err.response?.data?.message || 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSendVoiceNote = async ({ blob, duration }) => {
    if (!blob || !activeConv?._id || sending || activeConv.canMessage === false) return;
    setSending(true);
    setMediaError('');
    try {
      const ext = blob.type.includes('mp4')
        ? 'm4a'
        : blob.type.includes('ogg')
          ? 'ogg'
          : 'webm';
      const formData = new FormData();
      formData.append('media', blob, `voice-note.${ext}`);
      formData.append('mediaType', 'audio');
      formData.append('audioDuration', String(duration || 0));

      const res = await API.post(`/chat/conversations/${activeConv._id}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data.message) {
        const savedMsg = res.data.message;
        setMessages((prev) => {
          if (prev.some((m) => String(m._id) === String(savedMsg._id))) return prev;
          return [...prev, savedMsg];
        });
        setVoiceRecorderOpen(false);
        scrollToBottom();
      }
    } catch (err) {
      console.error('handleSendVoiceNote Error:', err);
      if (err.response?.data?.code === 'FOLLOW_REQUIRED' || err.response?.data?.code === 'PRIVATE_ACCOUNT') {
        setActiveConv((prev) => (prev ? { ...prev, canMessage: false, isFollowing: false } : prev));
        setMediaError(
          err.response?.data?.message || 'This account is private. Follow them to send messages.'
        );
      } else {
        setMediaError(err.response?.data?.message || 'Failed to send voice note.');
      }
    } finally {
      setSending(false);
    }
  };

  const filteredConversations = conversations.filter((conv) => {
    if (!convSearch.trim()) return true;
    const other = conv.otherParticipant || {};
    const q = convSearch.trim().toLowerCase();
    return (
      (other.name || '').toLowerCase().includes(q) ||
      (conv.lastMessageText || '').toLowerCase().includes(q) ||
      (other.role || '').toLowerCase().includes(q)
    );
  });

  const activeOther = activeConv?.otherParticipant || null;
  const isOtherOnline = Boolean(activeOther?._id && onlineUserIds.has(String(activeOther._id)));
  const isOtherTyping = Boolean(activeConv?._id && typingMap[String(activeConv._id)]);
  const activeRolePill = ROLE_PILLS[activeOther?.role] || ROLE_PILLS.worker;

  return (
    <div className="h-[calc(100dvh-8.5rem)] md:h-[calc(100vh-11rem)] min-h-[420px] md:min-h-[540px] w-full min-w-0 bg-white border border-slate-200/85 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
      {/* ================================================================= */}
      {/* LEFT COLUMN: CONVERSATIONS LIST + NEW CHAT SEARCH                 */}
      {/* ================================================================= */}
      <div
        className={`md:col-span-4 border-r border-slate-200/80 flex flex-col min-h-0 bg-white ${activeConv ? 'hidden md:flex' : 'flex'
          }`}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="h-4 w-4 text-[#16A34A] shrink-0" />
            <h2 className="text-sm font-extrabold text-slate-900 truncate">
              {t('chat.messages', 'Messages')}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMyDmPrivacy}
              disabled={privacyBusy}
              title={t('social.dmPrivacyDesc', 'Control who can send you private 1-on-1 messages.')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10.5px] font-bold transition cursor-pointer disabled:opacity-60 ${user?.dmPrivacy === 'followers_only'
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/70'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-[#15803D] hover:border-emerald-200'
                }`}
            >
              {user?.dmPrivacy === 'followers_only' ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Globe className="h-3 w-3 text-[#16A34A]" />
              )}
              <span className="hidden sm:inline">
                {user?.dmPrivacy === 'followers_only'
                  ? t('social.dmFollowersOnly', 'Followers Only')
                  : t('social.dmPublic', 'Public')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNewChatOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs transition"
            >
              {newChatOpen ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
              <span>{newChatOpen ? t('common.close', 'Close') : t('chat.newChat', 'New Chat')}</span>
            </button>
          </div>
        </div>

        {/* New Chat Directory Picker OR Conversation Filter */}
        {newChatOpen ? (
          <div className="flex-1 flex flex-col min-h-0 bg-[#F8FAFC]">
            <div className="p-3 border-b border-slate-200/80 bg-white">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder={t('chat.searchPeople', 'Search people or chats...')}
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:bg-white focus:border-[#16A34A] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingDirectory ? (
                <ChatListSkeleton count={4} />
              ) : directoryUsers.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title={t('chat.noMatchingPeople', 'No matching people found')}
                  description={t('chat.noMatchingPeopleDesc', 'Try searching another name, trade, college, or company.')}
                  compact
                />
              ) : (
                directoryUsers.map((u) => {
                  const rPill = ROLE_PILLS[u.role] || ROLE_PILLS.worker;
                  const uName = getPublicDisplayName(u);
                  const uAvatar = getPublicAvatar(u);
                  const uOnline = onlineUserIds.has(String(u._id)) || u.isOnline;
                  const sub =
                    u.employerProfile?.companyName ||
                    u.studentProfile?.college ||
                    u.workerProfile?.localTrades?.[0] ||
                    '';
                  return (
                    <button
                      key={u._id}
                      type="button"
                      onClick={() => openOrStartConversation(u._id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-emerald-50/50 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <UserAvatar src={uAvatar} name={uName} size="md" />
                          {uOnline && (
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {uName}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.2 text-[9px] font-bold ${rPill.cls}`}
                            >
                              {rPill.label}
                            </span>
                          </div>
                          {sub && (
                            <div className="text-[11px] text-slate-400 truncate">{sub}</div>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10.5px] font-bold text-[#15803D]">
                        {t('chat.startChat', 'Start Chat')}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="p-3 border-b border-slate-100 shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={convSearch}
                  onChange={(e) => setConvSearch(e.target.value)}
                  placeholder={t('chat.searchPeople', 'Search people or chats...')}
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:bg-white focus:border-[#16A34A] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingConvs ? (
                <ChatListSkeleton count={5} />
              ) : filteredConversations.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title={t('chat.noConversations', 'No conversations yet')}
                  description={t(
                    'chat.noConversationsDesc',
                    'Message any Worker, Employer, Student, or Admin in real time.'
                  )}
                  actionLabel={t('chat.newChat', 'Start a New Chat')}
                  onAction={() => setNewChatOpen(true)}
                  compact
                />
              ) : (
                filteredConversations.map((conv) => {
                  const other = conv.otherParticipant || {};
                  const otherName = getPublicDisplayName(other, 'User');
                  const otherAvatar = getPublicAvatar(other);
                  const rPill = ROLE_PILLS[other.role] || ROLE_PILLS.worker;
                  const isSelected = activeConv && String(activeConv._id) === String(conv._id);
                  const isOnline =
                    Boolean(other._id && onlineUserIds.has(String(other._id))) || conv.isOnline;
                  const isTyping = Boolean(typingMap[String(conv._id)]);

                  return (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => loadThreadMessages(conv)}
                      className={`w-full px-4 py-3 flex items-start gap-3 text-left transition ${isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-slate-50'
                        }`}
                    >
                      <div className="relative shrink-0">
                        <UserAvatar src={otherAvatar} name={otherName} size="md" />
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {otherName}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.2 text-[9px] font-bold shrink-0 ${rPill.cls}`}
                            >
                              {rPill.label}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatConvDate(conv.lastMessageAt, t)}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`text-[11.5px] truncate ${isTyping
                                ? 'font-semibold text-[#16A34A]'
                                : conv.unreadCount > 0
                                  ? 'font-semibold text-slate-800'
                                  : 'text-slate-500'
                              }`}
                          >
                            {isTyping
                              ? t('chat.typing', 'Typing...')
                              : conv.lastMessageText || 'Start a conversation'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="shrink-0 rounded-full bg-[#16A34A] text-white px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>

      {/* ================================================================= */}
      {/* RIGHT COLUMN: ACTIVE 1-ON-1 REAL-TIME MESSAGE THREAD              */}
      {/* ================================================================= */}
      <div
        className={`md:col-span-8 flex flex-col min-h-0 bg-[#F8FAFC] ${activeConv ? 'flex' : 'hidden md:flex'
          }`}
      >
        {!activeConv ? (
          <EmptyState
            icon={MessageSquare}
            title={t('chat.selectConversation', 'Select a conversation')}
            description={t(
              'chat.noConversationsDesc',
              'Choose an existing conversation on the left or start a new chat in real time.'
            )}
            actionLabel={t('chat.newChat', 'Start a New Chat')}
            onAction={() => setNewChatOpen(true)}
            className="flex-1"
          />
        ) : (
          <>
            {/* Active Chat Header */}
            <div className="bg-white border-b border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveConv(null)}
                  className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0 min-h-[38px]"
                  aria-label={t('chat.backToConversations', 'Back to conversations')}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t('common.back', 'Back')}</span>
                </button>

                <div className="relative shrink-0">
                  <UserAvatar
                    src={getPublicAvatar(activeOther)}
                    name={getPublicDisplayName(activeOther, 'User')}
                    size="md"
                  />
                  {isOtherOnline && (
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {getPublicDisplayName(activeOther, 'User')}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${activeRolePill.cls}`}
                    >
                      {activeRolePill.label}
                    </span>
                    {activeOther?.workerProfile?.isVerifiedWorker && (
                      <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" title={t('trustProof.verifiedWorker', 'Verified Worker')} />
                    )}
                  </div>
                  <div className="text-[11px] font-medium mt-0.5">
                    {isOtherTyping ? (
                      <span className="text-[#16A34A] font-semibold">
                        {t('chat.typing', 'Typing...')}
                      </span>
                    ) : isOtherOnline ? (
                      <span className="text-[#16A34A]">{t('chat.online', 'Online')}</span>
                    ) : (
                      <span className="text-slate-400">{t('chat.offline', 'Offline')}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeOther?._id && (
                  <FollowButton
                    targetUserId={activeOther._id}
                    initialFollowing={Boolean(activeConv?.isFollowing)}
                    size="xs"
                    onToggle={({ isFollowing }) => {
                      const nextCanMsg =
                        user?.role === 'admin' ||
                        (activeConv?.dmPrivacy || 'public') === 'public' ||
                        isFollowing;
                      setActiveConv((prev) =>
                        prev ? { ...prev, isFollowing, canMessage: nextCanMsg } : prev
                      );
                      setConversations((prev) =>
                        prev.map((c) =>
                          String(c._id) === String(activeConv._id)
                            ? { ...c, isFollowing, canMessage: nextCanMsg }
                            : c
                        )
                      );
                    }}
                  />
                )}
                {activeOther?._id && activeOther.role !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => setSafetyReportOpen(true)}
                    title={t('safety.reportModalTitle', 'Report Safety / Harassment')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/80 hover:bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-700 transition"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                    <span className="hidden sm:inline">{t('safety.reportBtn', 'Report')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {loadingMessages ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-[#16A34A]" />
                </div>
              ) : messages.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Say hello to {activeOther?.name || 'your connection'}!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = String(msg.sender) === String(user?._id);
                  const isDeletedEveryone = Boolean(msg.deletedForEveryone);
                  const resolvedMedia =
                    !isDeletedEveryone && msg.mediaUrl ? resolveUploadUrl(msg.mediaUrl) : '';
                  const menuOpen = openDeleteMenuId === String(msg._id);
                  return (
                    <div
                      key={msg._id}
                      className={`group flex items-end gap-1.5 ${isMine ? 'justify-end' : 'justify-start'
                        }`}
                    >
                      {isMine && !isDeletedEveryone && (
                        <div className="relative self-center" data-delete-menu>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenDeleteMenuId((prev) =>
                                prev === String(msg._id) ? null : String(msg._id)
                              )
                            }
                            disabled={deletingMsgId === msg._id}
                            aria-label={t('chat.messageActions', 'Message actions')}
                            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>

                          {menuOpen && (
                            <div className="absolute right-0 bottom-7 z-40 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg._id, 'me')}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                                <span>{t('chat.deleteForMe', 'Delete for me')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg._id, 'everyone')}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                <span>{t('chat.deleteForEveryone', 'Delete for everyone')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`max-w-[78%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm shadow-2xs ${isMine
                            ? 'bg-[#DCFCE7] text-slate-900 border border-emerald-200/80 rounded-br-sm'
                            : 'bg-white border border-slate-200/90 text-slate-800 rounded-bl-sm'
                          }`}
                      >
                        {isDeletedEveryone ? (
                          <p className="italic text-slate-400 text-xs leading-relaxed">
                            {t('chat.messageDeletedPlaceholder', '🚫 This message was deleted')}
                          </p>
                        ) : (
                          <>
                            {resolvedMedia && msg.mediaType === 'image' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxPhoto({
                                    url: msg.mediaUrl,
                                    caption: `${isMine ? user?.name : activeOther?.name || 'Chat'} • ${formatTimeShort(msg.createdAt)}`,
                                  })
                                }
                                className="block mb-1.5 rounded-xl overflow-hidden border border-black/10 bg-black/5 hover:opacity-95 transition"
                              >
                                <img
                                  src={resolvedMedia}
                                  alt={t('social.photoLabel', 'Photo')}
                                  loading="lazy"
                                  decoding="async"
                                  onError={handleMediaImgError}
                                  className="max-h-60 w-auto max-w-full object-cover"
                                />
                              </button>
                            )}

                            {resolvedMedia && msg.mediaType === 'video' && (
                              <video
                                src={resolvedMedia}
                                controls
                                preload="metadata"
                                className="mb-1.5 max-h-60 w-full rounded-xl bg-slate-950 border border-black/15"
                              />
                            )}

                            {resolvedMedia &&
                              (msg.mediaType === 'audio' || msg.messageType === 'audio') && (
                                <div className="mb-1.5 min-w-[200px] sm:min-w-[235px]">
                                  <CompactAudioPlayer
                                    src={resolvedMedia}
                                    duration={msg.audioDuration}
                                    variant={isMine ? 'chat-sent' : 'chat-received'}
                                  />
                                </div>
                              )}

                            {msg.text && (
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {msg.text}
                              </p>
                            )}
                          </>
                        )}

                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${isMine ? 'text-slate-500' : 'text-slate-400'
                            }`}
                        >
                          <span>{formatTimeShort(msg.createdAt)}</span>
                          {isMine &&
                            !isDeletedEveryone &&
                            (msg.readAt ? (
                              <CheckCheck
                                className="w-3.5 h-3.5 text-[#0284C7]"
                                title={t('chat.seen', 'Seen')}
                              />
                            ) : msg.deliveredAt ? (
                              <CheckCheck
                                className="w-3.5 h-3.5 text-slate-400"
                                title={t('chat.delivered', 'Delivered')}
                              />
                            ) : (
                              <Check
                                className="w-3.5 h-3.5 text-slate-400"
                                title={t('chat.sent', 'Sent')}
                              />
                            ))}
                        </div>
                      </div>

                      {!isMine && !isDeletedEveryone && (
                        <div className="relative self-center" data-delete-menu>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenDeleteMenuId((prev) =>
                                prev === String(msg._id) ? null : String(msg._id)
                              )
                            }
                            disabled={deletingMsgId === msg._id}
                            aria-label={t('chat.messageActions', 'Message actions')}
                            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>

                          {menuOpen && (
                            <div className="absolute left-0 bottom-7 z-40 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg._id, 'me')}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                                <span>{t('chat.deleteForMe', 'Delete for me')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Input Composer OR Followers-Only Lock Banner */}
            {activeConv.canMessage === false ? (
              <div className="bg-amber-50/90 border-t border-amber-200/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-amber-200 text-amber-700">
                    <Lock className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-amber-950">
                      {t('social.followToMessage', {
                        name: activeOther?.name || 'this user',
                        defaultValue: `Follow ${activeOther?.name || 'this user'} to send a message`,
                      })}
                    </div>
                    <p className="text-[11px] text-amber-800/85 mt-0.5">
                      {t(
                        'social.followToMessageDesc',
                        'This member only accepts direct messages from people who follow them.'
                      )}
                    </p>
                  </div>
                </div>
                {activeOther?._id && (
                  <FollowButton
                    targetUserId={activeOther._id}
                    initialFollowing={Boolean(activeConv?.isFollowing)}
                    size="sm"
                    onToggle={({ isFollowing }) => {
                      const nextCanMsg =
                        user?.role === 'admin' ||
                        (activeConv?.dmPrivacy || 'public') === 'public' ||
                        isFollowing;
                      setActiveConv((prev) =>
                        prev ? { ...prev, isFollowing, canMessage: nextCanMsg } : prev
                      );
                      setConversations((prev) =>
                        prev.map((c) =>
                          String(c._id) === String(activeConv._id)
                            ? { ...c, isFollowing, canMessage: nextCanMsg }
                            : c
                        )
                      );
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="bg-white border-t border-slate-200/80 shrink-0">
                {mediaError && (
                  <div className="mx-3 mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{mediaError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMediaError('')}
                      className="text-rose-500 hover:text-rose-700 shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {mediaPreviewUrl && (
                  <div className="px-3 pt-2.5 flex items-center gap-2.5">
                    <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      {mediaKind === 'video' ? (
                        <video
                          src={mediaPreviewUrl}
                          className="h-20 w-32 object-cover bg-slate-950"
                        />
                      ) : (
                        <img
                          src={mediaPreviewUrl}
                          alt="Attachment preview"
                          className="h-20 w-24 object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={clearChatMedia}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900 transition"
                        aria-label={t('chat.removeAttachment', 'Remove attachment')}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 truncate">
                      {mediaFile?.name}
                    </span>
                  </div>
                )}

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleSelectChatMedia(e, 'image')}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => handleSelectChatMedia(e, 'video')}
                />

                {voiceRecorderOpen && (
                  <div className="px-3 pt-2.5 pb-1 border-b border-slate-100 bg-emerald-50/35">
                    <VoiceRecorder
                      maxDuration={30}
                      compact
                      recordLabel="Tap to Record Voice Note (30s)"
                      submitLabel={t('chat.sendVoice', 'Send Voice Note')}
                      submitting={sending}
                      onSubmit={handleSendVoiceNote}
                      onDiscard={() => setVoiceRecorderOpen(false)}
                    />
                  </div>
                )}

                <form
                  onSubmit={handleSendMessage}
                  className="p-2.5 sm:p-3 bg-white flex items-center gap-1.5 sm:gap-2 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    title={t('social.attachPhoto', 'Photo')}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-emerald-50 hover:border-emerald-200 text-slate-600 hover:text-[#15803D] transition"
                  >
                    <ImageIcon className="h-4 w-4 text-[#16A34A]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    title={t('social.attachVideo', 'Video')}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-emerald-50 hover:border-emerald-200 text-slate-600 hover:text-[#15803D] transition"
                  >
                    <Video className="h-4 w-4 text-sky-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceRecorderOpen((prev) => !prev)}
                    title={t('chat.recordVoiceNote', 'Record Voice Note')}
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${voiceRecorderOpen
                        ? 'border-[#16A34A] bg-emerald-50 text-[#15803D]'
                        : 'border-slate-200 bg-[#F8FAFC] hover:bg-emerald-50 hover:border-emerald-200 text-slate-600 hover:text-[#15803D]'
                      }`}
                  >
                    <Mic className="h-4 w-4 text-[#16A34A]" />
                  </button>
                  <input
                    type="text"
                    maxLength={2000}
                    value={messageInput}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={t('chat.typeMessage', 'Type a message...')}
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 sm:px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-emerald-500/15 transition"
                  />
                  <button
                    type="submit"
                    disabled={sending || (!messageInput.trim() && !mediaFile)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 sm:px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50 shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">{t('chat.send', 'Send')}</span>
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      {lightboxPhoto && (
        <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
      )}
      {safetyToast && (
        <div className="fixed bottom-6 right-6 z-[60] flex max-w-md items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-xl">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{safetyToast}</span>
        </div>
      )}
      {activeOther?._id && activeOther.role !== 'admin' && (
        <SafetyReportModal
          isOpen={safetyReportOpen}
          reportedUserId={activeOther._id}
          reportedUserName={getPublicDisplayName(activeOther, 'User')}
          onClose={() => setSafetyReportOpen(false)}
          onSubmitted={(res) => {
            setSafetyToast(
              res?.message ||
              t('safety.reportSubmittedToast', 'Safety report submitted to Admins.')
            );
            setTimeout(() => setSafetyToast(''), 4000);
            if (res?.blocked || res?.blockedUserId) {
              setActiveConv((prev) =>
                prev
                  ? {
                    ...prev,
                    canMessage: false,
                    privacyReason: t(
                      'safety.blockedBannerDesc',
                      'Messaging and calls are disabled with this user.'
                    ),
                  }
                  : prev
              );
            }
          }}
        />
      )}
    </div>
  );
}
