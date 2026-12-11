import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import UserAvatar from './UserAvatar';
import CustomSelect from './CustomSelect';
import WorkPhotoLightbox from './WorkPhotoLightbox';
import FollowButton from './FollowButton';
import EmptyState from './EmptyState';
import VoiceMicButton from './VoiceMicButton';
import { appendSpokenText } from '../hooks/useVoiceInput';
import { FeedPostListSkeleton, ChatListSkeleton } from './Skeletons';
import { resolveUploadUrl, handleMediaImgError } from '../utils/mediaUrl';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import {
  Globe,
  Image as ImageIcon,
  Video,
  UploadCloud,
  Send,
  Heart,
  MessageCircle,
  Trash2,
  X,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Tag,
  MessageSquare,
  Search,
  UserCheck,
  Lock,
  Check,
} from 'lucide-react';

const MAX_FEED_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const ROLE_BADGES = {
  worker: { label: 'Worker', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  employer: { label: 'Employer', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  student: { label: 'Student', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  admin: { label: 'Admin', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
};

function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(dateInput).toLocaleDateString();
}

export default function GlobalFeedSection({ onStartChat }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket || null;
  const pendingFollowRequestsCount = socketCtx?.pendingFollowRequestsCount || 0;
  const setPendingFollowRequestsCount = socketCtx?.setPendingFollowRequestsCount;

  // People Search & Instagram Follow Requests state
  const [peopleQuery, setPeopleQuery] = useState('');
  const [peopleResults, setPeopleResults] = useState([]);
  const [searchingPeople, setSearchingPeople] = useState(false);
  const [peopleDropdownOpen, setPeopleDropdownOpen] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [followRequests, setFollowRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [respondingId, setRespondingId] = useState(null);
  const [privacyBusy, setPrivacyBusy] = useState(false);

  const peopleSearchRef = useRef(null);
  const requestsPopoverRef = useRef(null);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');

  // Composer state
  const [content, setContent] = useState('');
  const [categoryTag, setCategoryTag] = useState('general');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');
  const [mediaKind, setMediaKind] = useState(''); // 'image' | 'video' | ''
  const [posting, setPosting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [isComposerDragging, setIsComposerDragging] = useState(false);
  const composerDragDepthRef = useRef(0);

  // Comments & Lightbox state
  const [openComments, setOpenComments] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [sendingCommentId, setSendingCommentId] = useState(null);
  const [deletingPostId, setDeletingPostId] = useState(null);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  const tagOptions = [
    { value: 'general', label: t('feed.tagGeneral', 'General') },
    { value: 'work_showcase', label: t('feed.tagWorkShowcase', 'Work Showcase') },
    { value: 'hiring_update', label: t('feed.tagHiringUpdate', 'Hiring Update') },
    { value: 'project_demo', label: t('feed.tagProjectDemo', 'Project Demo') },
    { value: 'tips', label: t('feed.tagTips', 'Tips') },
  ];

  const getTagLabel = (tagVal) => {
    const found = tagOptions.find((opt) => opt.value === tagVal);
    return found ? found.label : '';
  };

  // Cleanup preview object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    };
  }, [mediaPreviewUrl]);

  // Debounced People Search inside Global Feed
  useEffect(() => {
    if (!peopleDropdownOpen && !peopleQuery.trim()) return;
    let active = true;
    const timer = setTimeout(async () => {
      setSearchingPeople(true);
      try {
        const res = await API.get('/social/search', {
          params: { q: peopleQuery.trim() },
        });
        if (active && res.data?.success) {
          setPeopleResults(res.data.users || []);
        }
      } catch (err) {
        console.error('searchPeople Error:', err);
      } finally {
        if (active) setSearchingPeople(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [peopleQuery, peopleDropdownOpen]);

  // Close People Search & Follow Requests popovers on outside click / Escape
  useEffect(() => {
    if (!peopleDropdownOpen && !requestsOpen) return;
    const handleOutside = (e) => {
      if (
        peopleDropdownOpen &&
        peopleSearchRef.current &&
        !peopleSearchRef.current.contains(e.target)
      ) {
        setPeopleDropdownOpen(false);
      }
      if (
        requestsOpen &&
        requestsPopoverRef.current &&
        !requestsPopoverRef.current.contains(e.target)
      ) {
        setRequestsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setPeopleDropdownOpen(false);
        setRequestsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [peopleDropdownOpen, requestsOpen]);

  const loadFollowRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const res = await API.get('/users/follow-requests');
      if (res.data?.success) {
        setFollowRequests(res.data.requests || []);
        setPendingFollowRequestsCount?.(Number(res.data.count) || 0);
      }
    } catch (err) {
      console.error('loadFollowRequests Error:', err);
    } finally {
      setLoadingRequests(false);
    }
  }, [setPendingFollowRequestsCount]);

  useEffect(() => {
    if (!socket || !requestsOpen) return;
    const handleIncomingReq = () => {
      loadFollowRequests();
    };
    socket.on('follow_request_received', handleIncomingReq);
    socket.on('new_follow_request', handleIncomingReq);
    return () => {
      socket.off('follow_request_received', handleIncomingReq);
      socket.off('new_follow_request', handleIncomingReq);
    };
  }, [socket, requestsOpen, loadFollowRequests]);

  const handleToggleRequestsPopover = () => {
    const nextOpen = !requestsOpen;
    setRequestsOpen(nextOpen);
    if (nextOpen) {
      loadFollowRequests();
    }
  };

  const handleRespondRequest = async (requesterId, action) => {
    if (!requesterId || respondingId) return;
    setRespondingId(requesterId);
    try {
      const res = await API.post(`/users/follow-requests/${requesterId}/${action}`);
      if (res.data?.success) {
        setFollowRequests((prev) => prev.filter((r) => String(r._id) !== String(requesterId)));
        setPendingFollowRequestsCount?.(Number(res.data.remainingCount) || 0);
        updateUser({
          followersCount: res.data.followersCount,
          followRequests: res.data.followRequests,
          followRequestsReceived: res.data.followRequestsReceived,
        });
      }
    } catch (err) {
      console.error('respondToFollowRequest Error:', err);
    } finally {
      setRespondingId(null);
    }
  };

  const handleToggleAccountPrivacy = async () => {
    if (privacyBusy) return;
    const nextPrivate = !(user?.isPrivate || user?.isPrivateAccount);
    setPrivacyBusy(true);
    try {
      const res = await API.patch('/users/privacy', {
        isPrivate: nextPrivate,
      });
      if (res.data?.success) {
        if (res.data.user) {
          updateUser(res.data.user);
        } else {
          updateUser({
            isPrivate: res.data.isPrivate,
            isPrivateAccount: res.data.isPrivate,
          });
        }
        if (!res.data.isPrivate) {
          setFollowRequests([]);
          setPendingFollowRequestsCount?.(0);
        }
      }
    } catch (err) {
      console.error('toggleAccountPrivacy Error:', err);
    } finally {
      setPrivacyBusy(false);
    }
  };

  const fetchFeed = useCallback(
    async (targetPage = 1, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      try {
        const params =
          roleFilter === 'following'
            ? { followingOnly: 'true', page: targetPage, limit: 15 }
            : { role: roleFilter, page: targetPage, limit: 15 };
        const res = await API.get('/feed', { params });
        if (res.data?.success) {
          const incoming = res.data.posts || [];
          setPosts((prev) => (append ? [...prev, ...incoming] : incoming));
          setPage(res.data.page || targetPage);
          setHasMore(Boolean(res.data.hasMore));
        }
      } catch (err) {
        console.error('fetchFeed Error:', err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [roleFilter]
  );

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const params =
          roleFilter === 'following'
            ? { followingOnly: 'true', page: 1, limit: 15 }
            : { role: roleFilter, page: 1, limit: 15 };
        const res = await API.get('/feed', { params });
        if (!cancelled && res.data?.success) {
          setPosts(res.data.posts || []);
          setPage(res.data.page || 1);
          setHasMore(Boolean(res.data.hasMore));
        }
      } catch (err) {
        console.error('fetchFeed Error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [roleFilter]);

  const clearMedia = () => {
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(null);
    setMediaPreviewUrl('');
    setMediaKind('');
  };

  const handleSelectMediaFile = (file, expectedKind = null) => {
    setComposerError('');
    if (!file) return;

    if (file.size > MAX_FEED_BYTES) {
      setComposerError('Media file exceeds the 25 MB maximum size limit.');
      return;
    }

    const kind =
      expectedKind ||
      (ALLOWED_VIDEO_MIMES.has(file.type)
        ? 'video'
        : ALLOWED_IMAGE_MIMES.has(file.type)
          ? 'image'
          : '');

    if (kind === 'image' && !ALLOWED_IMAGE_MIMES.has(file.type)) {
      setComposerError('Please choose a valid JPG, PNG, or WebP image.');
      return;
    }
    if (kind === 'video' && !ALLOWED_VIDEO_MIMES.has(file.type)) {
      setComposerError('Please choose a valid MP4, WebM, or MOV video.');
      return;
    }
    if (!kind) {
      setComposerError(
        t('fileUpload.invalidType', 'Unsupported file format. Please choose a valid image or video.')
      );
      return;
    }

    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(file);
    setMediaKind(kind);
    setMediaPreviewUrl(URL.createObjectURL(file));
  };

  const handleSelectMedia = (e, expectedKind) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    handleSelectMediaFile(file, expectedKind);
  };

  const handleComposerDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    composerDragDepthRef.current += 1;
    setIsComposerDragging(true);
  };

  const handleComposerDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isComposerDragging) setIsComposerDragging(true);
  };

  const handleComposerDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    composerDragDepthRef.current = Math.max(0, composerDragDepthRef.current - 1);
    if (composerDragDepthRef.current === 0) setIsComposerDragging(false);
  };

  const handleComposerDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    composerDragDepthRef.current = 0;
    setIsComposerDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleSelectMediaFile(file, null);
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setComposerError('');
    const trimmed = content.trim();
    if (!trimmed && !mediaFile) {
      setComposerError('Write a message or attach a photo/video to publish.');
      return;
    }

    setPosting(true);
    try {
      let res;
      if (mediaFile) {
        const formData = new FormData();
        formData.append('content', trimmed);
        formData.append('categoryTag', categoryTag);
        formData.append('media', mediaFile);
        // Let the shared API interceptor attach Authorization and let Axios set the multipart boundary
        res = await API.post('/feed', formData);
      } else {
        res = await API.post('/feed', {
          content: trimmed,
          categoryTag,
        });
      }

      if (res.data?.success && res.data.post) {
        if (roleFilter === 'all' || roleFilter === res.data.post.authorRole) {
          setPosts((prev) => [res.data.post, ...prev]);
        }
        setContent('');
        setCategoryTag('general');
        clearMedia();
      }
    } catch (err) {
      setComposerError(err.response?.data?.message || 'Failed to publish post.');
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (postId) => {
    const myId = String(user?._id || '');
    if (!myId) return;

    // Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p._id !== postId) return p;
        const likedNow = (p.likes || []).some((id) => String(id) === myId);
        const nextLikes = likedNow
          ? (p.likes || []).filter((id) => String(id) !== myId)
          : [...(p.likes || []), myId];
        return { ...p, likes: nextLikes };
      })
    );

    try {
      const res = await API.post(`/feed/${postId}/like`);
      if (res.data?.success && Array.isArray(res.data.likes)) {
        setPosts((prev) =>
          prev.map((p) => (p._id === postId ? { ...p, likes: res.data.likes } : p))
        );
      }
    } catch {
      fetchFeed(1, false);
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;

    setSendingCommentId(postId);
    try {
      const res = await API.post(`/feed/${postId}/comments`, { text });
      if (res.data?.success) {
        setPosts((prev) =>
          prev.map((p) => (p._id === postId ? { ...p, comments: res.data.comments || [] } : p))
        );
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
        setOpenComments((prev) => ({ ...prev, [postId]: true }));
      }
    } catch (err) {
      console.error('addComment Error:', err);
    } finally {
      setSendingCommentId(null);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm(t('feed.deletePost', 'Delete this post?'))) return;
    setDeletingPostId(postId);
    try {
      const res = await API.delete(`/feed/${postId}`);
      if (res.data?.success) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
      }
    } catch (err) {
      console.error('deleteFeedPost Error:', err);
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const res = await API.delete(`/feed/${postId}/comments/${commentId}`);
      if (res.data?.success) {
        setPosts((prev) =>
          prev.map((p) => (p._id === postId ? { ...p, comments: res.data.comments || [] } : p))
        );
      }
    } catch (err) {
      console.error('deleteComment Error:', err);
    }
  };

  const roleFilters = [
    { id: 'all', label: t('feed.allPosts', 'All Posts') },
    { id: 'following', label: t('social.followingFeed', 'Following') },
    { id: 'worker', label: t('feed.workers', 'Workers') },
    { id: 'employer', label: t('feed.employers', 'Employers') },
    { id: 'student', label: t('feed.students', 'Students') },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header Banner + People Search + Follow Requests */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-[#16A34A]">
              <Globe className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {t('feed.globalFeed', 'Global Feed')}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  'feed.feedSubtitle',
                  'Share work updates, project demos, hiring alerts, photos & short videos with the entire JobMatch community.'
                )}
              </p>
            </div>
          </div>

          {/* Follow Requests & Privacy Popover Trigger */}
          <div className="relative" ref={requestsPopoverRef}>
            <button
              type="button"
              onClick={handleToggleRequestsPopover}
              className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                requestsOpen
                  ? 'border-[#16A34A] bg-emerald-50 text-[#15803D]'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-emerald-50/70 hover:border-emerald-200 hover:text-[#15803D]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 text-[#16A34A]" />
              <span>{t('social.followRequests', 'Follow Requests')}</span>
              {pendingFollowRequestsCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                  {pendingFollowRequestsCount}
                </span>
              )}
            </button>

            {requestsOpen && (
              <div className="absolute right-0 mt-2 z-40 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                {/* Account Privacy Toggle Strip */}
                <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      {user?.isPrivateAccount ? (
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-[#16A34A]" />
                      )}
                      <span>
                        {user?.isPrivateAccount
                          ? t('social.privateAccount', 'Private Account')
                          : t('social.publicAccount', 'Public Account')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {user?.isPrivateAccount
                        ? t(
                            'social.privateAccountDesc',
                            'Only people you approve can follow you and view your following feed status.'
                          )
                        : t(
                            'social.publicAccountDesc',
                            'Anyone can follow your profile immediately without approval.'
                          )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAccountPrivacy}
                    disabled={privacyBusy}
                    aria-label={t('social.accountPrivacy', 'Account Privacy')}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-60 ${
                      user?.isPrivateAccount ? 'bg-[#16A34A]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        user?.isPrivateAccount ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Incoming Requests List */}
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {loadingRequests ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-[#16A34A]" />
                    </div>
                  ) : followRequests.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-400">
                      {t('social.noFollowRequests', 'No pending follow requests')}
                    </div>
                  ) : (
                    followRequests.map((reqUser) => {
                      const rBadge = ROLE_BADGES[reqUser.role] || ROLE_BADGES.worker;
                      const reqName = getPublicDisplayName(reqUser);
                      const reqAvatar = getPublicAvatar(reqUser);
                      const sub = toTitleCase(
                        reqUser.employerProfile?.companyName ||
                          reqUser.studentProfile?.college ||
                          reqUser.workerProfile?.trades?.[0] ||
                          ''
                      );
                      const isActing = respondingId === reqUser._id;
                      return (
                        <div
                          key={reqUser._id}
                          className="px-4 py-3 flex items-center justify-between gap-2.5"
                        >
                          <div
                            onClick={() => {
                              setRequestsOpen(false);
                              navigate(`/profile/${reqUser._id}`);
                            }}
                            className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
                          >
                            <UserAvatar src={reqAvatar} name={reqName} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900 truncate group-hover:underline">
                                  {reqName}
                                </span>
                                <span
                                  className={`rounded-full border px-1.5 py-0.2 text-[9px] font-bold shrink-0 ${rBadge.cls}`}
                                >
                                  {rBadge.label}
                                </span>
                              </div>
                              {sub && (
                                <div className="text-[11px] text-slate-400 truncate">{sub}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(reqUser._id, 'accept')}
                              disabled={isActing}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-2.5 py-1 text-[11px] font-bold text-white transition disabled:opacity-60"
                            >
                              <Check className="h-3 w-3" />
                              <span>{t('social.accept', 'Accept')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(reqUser._id, 'decline')}
                              disabled={isActing}
                              className="inline-flex items-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 transition disabled:opacity-60"
                            >
                              {t('social.decline', 'Decline')}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Instagram-Style People Search Bar */}
        <div className="relative" ref={peopleSearchRef}>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={peopleQuery}
            onFocus={() => setPeopleDropdownOpen(true)}
            onChange={(e) => {
              setPeopleQuery(e.target.value);
              setPeopleDropdownOpen(true);
            }}
            placeholder={t(
              'social.searchPeoplePlaceholder',
              'Search people by name, trade, college, or company...'
            )}
            className="w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] py-2 pl-10 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-emerald-500/15 transition"
          />
          {peopleQuery && (
            <button
              type="button"
              onClick={() => setPeopleQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
              aria-label={t('feed.clearSearch', 'Clear search')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {peopleDropdownOpen && (
            <div
              onMouseDown={(e) => e.preventDefault()}
              className="absolute left-0 right-0 w-full max-w-full mt-1.5 z-30 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden"
            >
              <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                <span>
                  {peopleQuery.trim()
                    ? t('common.matchesCount', { count: peopleResults.filter((p) => p.role !== 'admin').length, defaultValue: '{{count}} matches' })
                    : t('social.suggestedPeople', 'Suggested People')}
                </span>
                <button
                  type="button"
                  onClick={() => setPeopleDropdownOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {searchingPeople ? (
                  <ChatListSkeleton count={3} />
                ) : peopleResults.filter((p) => p.role !== 'admin').length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title={t('feed.noMatchingPeoplePosts', 'No matching people or posts')}
                    description={t('feed.noMatchingPeoplePostsDesc', 'Try searching a different name, trade, college, or company.')}
                    actionLabel={peopleQuery.trim() ? t('feed.clearSearch', 'Clear search') : undefined}
                    onAction={peopleQuery.trim() ? () => setPeopleQuery('') : undefined}
                    compact
                  />
                ) : (
                  peopleResults
                    .filter((p) => p.role !== 'admin')
                    .map((person) => {
                      const pBadge = ROLE_BADGES[person.role] || ROLE_BADGES.worker;
                      const pName = getPublicDisplayName(person);
                      const pAvatar = getPublicAvatar(person);
                      const pSub = toTitleCase(
                        person.employerProfile?.companyName ||
                          person.studentProfile?.college ||
                          person.workerProfile?.trades?.[0] ||
                          ''
                      );
                      const isPrivLocked = Boolean(
                        (person.isPrivate || person.isPrivateAccount) &&
                          person.followStatus !== 'following' &&
                          user?.role !== 'admin'
                      );
                      return (
                        <div
                          key={person._id}
                          onClick={() => {
                            setPeopleDropdownOpen(false);
                            navigate(`/profile/${person._id}`);
                          }}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-emerald-50/50 cursor-pointer transition group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar src={pAvatar} name={pName} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-900 truncate group-hover:underline">
                                  {pName}
                                </span>
                                <span
                                  className={`rounded-full border px-1.5 py-0.2 text-[9px] font-bold ${pBadge.cls}`}
                                >
                                  {pBadge.label}
                                </span>
                                {(person.isPrivate || person.isPrivateAccount) && (
                                  <Lock
                                    className="h-3 w-3 text-slate-400 shrink-0"
                                    title={t('social.privateAccount', 'Private Account')}
                                  />
                                )}
                                {person.workerProfile?.isVerifiedWorker && (
                                  <ShieldCheck className="h-3 w-3 text-[#16A34A] shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {pSub && !isPrivLocked ? `${pSub} • ` : ''}
                                {person.followersCount || 0} {t('social.followers', 'Followers')}
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <FollowButton
                              targetUserId={person._id}
                              initialStatus={person.followStatus}
                              isFollowedBy={Boolean(person.isFollowedBy)}
                              size="xs"
                              onToggle={({ followStatus, targetFollowersCount }) => {
                                setPeopleResults((prev) =>
                                  prev.map((item) =>
                                    String(item._id) === String(person._id)
                                      ? {
                                          ...item,
                                          followStatus,
                                          followersCount: targetFollowersCount,
                                        }
                                      : item
                                  )
                                );
                              }}
                            />
                            {onStartChat && !isPrivLocked && person.canMessage !== false && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPeopleDropdownOpen(false);
                                  onStartChat(person._id);
                                }}
                                title={t('chat.messageUser', 'Message')}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 text-slate-600 hover:text-[#15803D] transition"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-[#16A34A]" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Post Composer Card */}
      <form
        onSubmit={handlePublish}
        onDragEnter={handleComposerDragEnter}
        onDragOver={handleComposerDragOver}
        onDragLeave={handleComposerDragLeave}
        onDrop={handleComposerDrop}
        className={`relative bg-white border rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-3.5 transition-colors ${
          isComposerDragging
            ? 'border-2 border-dashed border-emerald-500 bg-emerald-50/40'
            : 'border-slate-200/90'
        }`}
      >
        {isComposerDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-emerald-50/90 backdrop-blur-[1px]">
            <UploadCloud className="h-8 w-8 text-emerald-600" />
            <p className="mt-1.5 text-sm font-bold text-emerald-800">
              {t('fileUpload.dropHere', 'Drop file here')}
            </p>
          </div>
        )}
        <div className="flex items-start gap-3">
          <UserAvatar src={user?.avatarUrl} name={user?.name} size="md" />
          <textarea
            rows={3}
            maxLength={1000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t(
              'feed.writePlaceholder',
              'Share a completed shift, project demo, hiring update, or tip...'
            )}
            className="flex-1 resize-none rounded-xl border border-slate-200/90 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-emerald-500/15 transition"
          />
        </div>

        {/* Live Attachment Preview */}
        {mediaPreviewUrl && (
          <div className="relative rounded-xl border border-slate-200 bg-slate-950/5 overflow-hidden">
            <button
              type="button"
              onClick={clearMedia}
              aria-label={t('feed.removeAttachment', 'Remove attachment')}
              className="absolute top-2.5 right-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900 transition"
            >
              <X className="h-4 w-4" />
            </button>
            {mediaKind === 'video' ? (
              <video
                src={mediaPreviewUrl}
                controls
                className="w-full max-h-[340px] bg-slate-950 rounded-xl"
              />
            ) : (
              <img
                src={mediaPreviewUrl}
                alt="Attachment preview"
                className="w-full max-h-[340px] object-contain bg-slate-100"
              />
            )}
          </div>
        )}

        {composerError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{composerError}</span>
          </div>
        )}

        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleSelectMedia(e, 'image')}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => handleSelectMedia(e, 'video')}
        />

        {/* Composer Footer Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#15803D] transition"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#16A34A]" />
              <span>{t('feed.addPhoto', 'Photo')}</span>
            </button>

            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#15803D] transition"
            >
              <Video className="h-3.5 w-3.5 text-sky-600" />
              <span>{t('feed.addVideo', 'Video')}</span>
            </button>

            <VoiceMicButton
              append
              showLabel
              className="[&_button]:min-h-[40px] sm:[&_button]:min-h-[36px]"
              onTranscript={(spoken) =>
                setContent((prev) => appendSpokenText(prev, spoken, 1000))
              }
            />

            <div className="min-w-[140px] flex-1 sm:flex-initial sm:w-40">
              <CustomSelect
                value={categoryTag}
                onChange={(val) => setCategoryTag(val)}
                options={tagOptions}
                icon={Tag}
                size="sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={posting || (!content.trim() && !mediaFile)}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50 shrink-0"
          >
            {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>{posting ? t('feed.posting', 'Posting...') : t('feed.postBtn', 'Post')}</span>
          </button>
        </div>
      </form>

      {/* Role Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {roleFilters.map((rf) => (
          <button
            key={rf.id}
            type="button"
            onClick={() => setRoleFilter(rf.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${roleFilter === rf.id
              ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
              : 'bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:text-slate-900'
              }`}
          >
            {rf.label}
          </button>
        ))}
      </div>

      {/* Feed Stream */}
      {loading ? (
        <FeedPostListSkeleton count={3} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Globe}
          title={
            roleFilter !== 'all'
              ? 'No matching people or posts'
              : t('feed.noPostsYet', 'No posts yet — be the first to share an update!')
          }
          description={
            roleFilter !== 'all'
              ? 'No posts match the selected role filter yet.'
              : 'Share an update, completed job photo, or hiring announcement above.'
          }
          actionLabel={roleFilter !== 'all' ? 'Clear Search' : undefined}
          onAction={roleFilter !== 'all' ? () => setRoleFilter('all') : undefined}
          className="rounded-xl border border-dashed border-slate-200/80 bg-white"
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const author = post.author || {};
            const roleKey = author.role || post.authorRole || 'worker';
            const badge = ROLE_BADGES[roleKey] || ROLE_BADGES.worker;
            const authorName = getPublicDisplayName(author, 'JobMatch Member');
            const authorAvatar = getPublicAvatar(author);
            const myId = String(user?._id || '');
            const isAuthor = Boolean(myId && author._id && String(author._id) === myId);
            const isAdmin = user?.role === 'admin';
            const isLiked = (post.likes || []).some((id) => String(id) === myId);
            const likesCount = (post.likes || []).length;
            const comments = post.comments || [];
            const isCommentsOpen = Boolean(openComments[post._id]);
            const isAuthorLocked = Boolean(
              (author.isPrivate || author.isPrivateAccount) &&
                post.followStatus !== 'following' &&
                !isAuthor &&
                !isAdmin
            );
            const subtitle = toTitleCase(
              author.employerProfile?.companyName ||
                author.studentProfile?.college ||
                author.workerProfile?.localTrades?.[0] ||
                ''
            );
            const resolvedMediaUrl = post.mediaUrl ? resolveUploadUrl(post.mediaUrl) : '';

            return (
              <article
                key={post._id}
                className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-3.5"
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3">
                  <div
                    onClick={() => author._id && navigate(`/profile/${author._id}`)}
                    className={`flex items-start gap-3 min-w-0 ${author._id ? 'cursor-pointer group' : ''}`}
                  >
                    <UserAvatar
                      src={authorAvatar}
                      name={authorName}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 truncate group-hover:underline">
                          {authorName}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {roleKey === 'admin' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            <ShieldCheck className="h-3 w-3 text-amber-600" />
                            {t('feed.officialBadge', 'Official')}
                          </span>
                        )}
                        {author.workerProfile?.isVerifiedWorker && (
                          <span
                            title={t('trustProof.verifiedWorker', 'Verified Worker')}
                            className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]"
                          >
                            <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                            {t('common.verified', 'Verified')}
                          </span>
                        )}
                        {post.categoryTag && post.categoryTag !== 'general' && (
                          <span className="rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {getTagLabel(post.categoryTag)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                        {subtitle && (
                          <>
                            <span className="font-medium text-slate-500 truncate max-w-[200px]">
                              {subtitle}
                            </span>
                            <span>•</span>
                          </>
                        )}
                        <span>{formatRelativeTime(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isAuthor && author._id && roleKey !== 'admin' && (
                      <FollowButton
                        targetUserId={author._id}
                        initialStatus={post.followStatus}
                        initialFollowing={Boolean(post.isFollowingAuthor)}
                        isFollowedBy={Boolean(post.isFollowedByAuthor || author.isFollowedBy)}
                        size="xs"
                      />
                    )}
                    {!isAuthor && author._id && onStartChat && !isAuthorLocked && post.canMessageAuthor !== false && (
                      <button
                        type="button"
                        onClick={() => onStartChat(author._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 text-[11px] font-bold text-[#15803D] transition"
                        title={t('chat.messageUser', 'Message')}
                      >
                        <MessageSquare className="h-3 w-3 text-[#16A34A]" />
                        <span>{t('chat.messageUser', 'Message')}</span>
                      </button>
                    )}

                    {(isAuthor || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post._id)}
                        disabled={deletingPostId === post._id}
                        title={t('feed.deletePost', 'Delete Post')}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition disabled:opacity-50 shrink-0"
                      >
                        {deletingPostId === post._id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Text Content */}
                {post.content && (
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {post.content}
                  </p>
                )}

                {/* Media Attachment */}
                {resolvedMediaUrl && post.mediaType === 'image' && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: post.mediaUrl,
                        caption: `${author.name || 'Community'} • ${formatRelativeTime(post.createdAt)}`,
                      })
                    }
                    className="block w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50 hover:border-[#16A34A] transition"
                  >
                    <img
                      src={resolvedMediaUrl}
                      alt="Community post"
                      loading="lazy"
                      decoding="async"
                      onError={handleMediaImgError}
                      className="w-full max-h-[440px] object-cover"
                    />
                  </button>
                )}

                {resolvedMediaUrl && post.mediaType === 'video' && (
                  <video
                    src={resolvedMediaUrl}
                    controls
                    preload="metadata"
                    className="w-full max-h-[440px] rounded-xl bg-slate-950 border border-slate-200/80"
                  />
                )}

                {/* Like & Comment Action Bar */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post._id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${isLiked
                      ? 'bg-rose-50 border-rose-200 text-rose-600'
                      : 'bg-slate-50/70 border-slate-200/80 text-slate-600 hover:bg-rose-50/60 hover:text-rose-600'
                      }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`}
                    />
                    <span>{likesCount}</span>
                    <span>{isLiked ? t('feed.liked', 'Liked') : t('feed.like', 'Like')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({ ...prev, [post._id]: !prev[post._id] }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border border-slate-200/80 bg-slate-50/70 text-slate-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-[#15803D] transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{comments.length}</span>
                    <span>{t('feed.comments', 'Comments')}</span>
                  </button>
                </div>

                {/* Expandable Comments Thread */}
                {isCommentsOpen && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    {comments.length > 0 && (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {comments.map((c) => {
                          const cUser = c.user || {};
                          const cRole = ROLE_BADGES[cUser.role] || ROLE_BADGES.worker;
                          const cName = getPublicDisplayName(cUser, 'Member');
                          const cAvatar = getPublicAvatar(cUser);
                          const canDeleteComment =
                            isAdmin ||
                            isAuthor ||
                            (myId && cUser._id && String(cUser._id) === myId);

                          return (
                            <div
                              key={c._id}
                              className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-2.5"
                            >
                              <div
                                onClick={() => cUser._id && navigate(`/profile/${cUser._id}`)}
                                className={cUser._id ? 'cursor-pointer shrink-0' : 'shrink-0'}
                              >
                                <UserAvatar
                                  src={cAvatar}
                                  name={cName}
                                  size="xs"
                                  className="mt-0.5"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      onClick={() => cUser._id && navigate(`/profile/${cUser._id}`)}
                                      className={`text-xs font-bold text-slate-900 ${
                                        cUser._id ? 'cursor-pointer hover:underline' : ''
                                      }`}
                                    >
                                      {cName}
                                    </span>
                                    <span
                                      className={`rounded-full border px-1.5 py-0.2 text-[9px] font-bold ${cRole.cls}`}
                                    >
                                      {cRole.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {formatRelativeTime(c.createdAt)}
                                    </span>
                                  </div>
                                  {canDeleteComment && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(post._id, c._id)}
                                      className="text-slate-400 hover:text-rose-600 transition p-0.5"
                                      title={t('feed.deleteComment', 'Delete comment')}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-slate-700 whitespace-pre-wrap">
                                  {c.text}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post._id)}
                      className="flex items-center gap-2"
                    >
                      <UserAvatar src={user?.avatarUrl} name={user?.name} size="xs" />
                      <input
                        type="text"
                        maxLength={500}
                        value={commentInputs[post._id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [post._id]: e.target.value }))
                        }
                        placeholder={t('feed.writeCommentPlaceholder', 'Write a comment...')}
                        className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-[#16A34A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={
                          sendingCommentId === post._id || !(commentInputs[post._id] || '').trim()
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white transition disabled:opacity-50"
                      >
                        {sendingCommentId === post._id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        <span>{t('feed.send', 'Send')}</span>
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => fetchFeed(page + 1, true)}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16A34A]" />}
                <span>{t('feed.loadMore', 'Load More Posts')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
}
