import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import API from '../api/axios';
import CustomSelect from '../components/CustomSelect';
import SidebarLayout from '../components/SidebarLayout';
import AdminOverview from '../components/dashboard/AdminOverview';
import AdminIdVerificationPanel from '../components/dashboard/AdminIdVerificationPanel';
import AdminSafetyReportsPanel from '../components/dashboard/AdminSafetyReportsPanel';
import AdminDisputesPanel from '../components/dashboard/AdminDisputesPanel';
import UserAvatar from '../components/UserAvatar';
import GlobalFeedSection from '../components/GlobalFeedSection';
import ChatSection from '../components/ChatSection';
import NotificationsSection from '../components/NotificationsSection';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';

const USER_ROLE_OPTIONS = [
  { value: 'all', label: 'All Roles' },
  { value: 'worker', label: 'Worker', dotColor: '#3b82f6' },
  { value: 'employer', label: 'Employer', dotColor: '#10b981' },
  { value: 'student', label: 'Student', dotColor: '#6366f1' },
  { value: 'admin', label: 'Admin', dotColor: '#a855f7' },
];

const USER_STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active', dotColor: '#10b981' },
  { value: 'suspended', label: 'Suspended', dotColor: '#ef4444' },
];

const ADMIN_JOB_STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'open', label: 'Open', dotColor: '#10b981' },
  { value: 'filled', label: 'Filled', dotColor: '#3b82f6' },
  { value: 'cancelled', label: 'Cancelled', dotColor: '#ef4444' },
];

const JOB_FLAG_OPTIONS = [
  { value: 'all', label: 'All Listings' },
  { value: 'flagged', label: 'Flagged Only', dotColor: '#f43f5e' },
  { value: 'clean', label: 'Clean Only', dotColor: '#10b981' },
];

const FEEDBACK_CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'Suggestion', label: 'Suggestion', dotColor: '#10b981' },
  { value: 'Bug Report', label: 'Bug Report', dotColor: '#ef4444' },
  { value: 'App Experience', label: 'App Experience', dotColor: '#3b82f6' },
  { value: 'Safety & Trust', label: 'Safety & Trust', dotColor: '#a855f7' },
  { value: 'Other', label: 'Other', dotColor: '#64748b' },
];
import {
  ShieldCheck,
  ShieldAlert,
  Users,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Search,
  Loader2,
  UserX,
  UserCheck,
  Trash2,
  Flag,
  FlagOff,
  Phone,
  IndianRupee,
  Building2,
  Receipt,
  Ban,
  MessageSquareQuote,
  CheckCheck,
  Eye,
  LayoutGrid,
  RefreshCw,
  Globe,
  MessageSquare,
  Bell,
} from 'lucide-react';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const socketCtx = useSocket();
  const totalUnreadMessages = socketCtx?.totalUnreadMessages || 0;
  const unreadNotificationsCount = socketCtx?.unreadNotificationsCount || 0;
  const pendingFollowRequestsCount = socketCtx?.pendingFollowRequestsCount || 0;
  const socketAdminSosAlerts = socketCtx?.adminSosAlerts || [];
  const notifBadgeCount = Math.max(unreadNotificationsCount, pendingFollowRequestsCount);

  // Active Tab: 'overview' | 'users' | 'jobs' | 'verifications' | 'safety' | 'feedback' | 'feed' | 'notifications' | 'messages'
  const [activeTab, setActiveTab] = useState(() => {
    if (searchParams.get('chatWith')) return 'messages';
    const tabParam = searchParams.get('tab');
    const validTabs = new Set(['overview', 'users', 'jobs', 'verifications', 'safety', 'disputes', 'feedback', 'feed', 'notifications', 'messages']);
    return tabParam && validTabs.has(tabParam) ? tabParam : 'overview';
  });
  const [chatRecipientId, setChatRecipientId] = useState(() => searchParams.get('chatWith'));
  const handleStartChat = (targetUserId) => {
    if (!targetUserId) return;
    setChatRecipientId(targetUserId);
    setActiveTab('messages');
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const chatParam = searchParams.get('chatWith');
    if (!tabParam && !chatParam) return;
    const validTabs = new Set(['overview', 'users', 'jobs', 'verifications', 'safety', 'disputes', 'feedback', 'feed', 'notifications', 'messages']);
    queueMicrotask(() => {
      if (chatParam) {
        setChatRecipientId(chatParam);
        setActiveTab('messages');
      } else if (tabParam && validTabs.has(tabParam)) {
        setActiveTab(tabParam);
      }
      setSearchParams({}, { replace: true });
    });
  }, [searchParams, setSearchParams]);

  // KPI Analytics State
  const [stats, setStats] = useState(null);

  // Users Management State
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [actionUserId, setActionUserId] = useState(null);

  // Jobs Moderation State
  const [jobsList, setJobsList] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [jobFlagFilter, setJobFlagFilter] = useState('all');
  const [actionJobId, setActionJobId] = useState(null);

  // User Feedback State
  const [feedbackList, setFeedbackList] = useState([]);
  const [loadingFeedback, setLoadingFeedback] = useState(true);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState(0);
  const [openDisputesCount, setOpenDisputesCount] = useState(0);
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('all');
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState('all');
  const [actionFeedbackId, setActionFeedbackId] = useState(null);

  // Toast Notification Banner
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message: string }
  const [initialActiveSosAlerts, setInitialActiveSosAlerts] = useState([]);
  const [resolvedSosIds, setResolvedSosIds] = useState([]);

  // Auto-dismiss toast banner
  useEffect(() => {
    if (banner) {
      const timer = setTimeout(() => setBanner(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [banner]);

  // ---------------------------------------------------------------------------
  // API: Fetch Platform Analytics (KPIs)
  // ---------------------------------------------------------------------------
  const fetchStats = useCallback(async () => {
    try {
      const res = await API.get('/admin/stats');
      if (res.data?.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error('FetchStats Error:', err);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // API: Fetch All Users
  // ---------------------------------------------------------------------------
  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await API.get('/admin/users');
      if (res.data?.success) {
        setUsersList(res.data.data || []);
      }
    } catch (err) {
      console.error('FetchUsers Error:', err);
      setBanner({ type: 'error', message: 'Failed to fetch registered users.' });
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // API: Fetch All Jobs
  // ---------------------------------------------------------------------------
  const fetchJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const res = await API.get('/admin/jobs');
      if (res.data?.success) {
        setJobsList(res.data.data || []);
      }
    } catch (err) {
      console.error('FetchJobs Error:', err);
      setBanner({ type: 'error', message: 'Failed to fetch job posts.' });
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // API: Fetch All User Feedback
  // ---------------------------------------------------------------------------
  const fetchFeedback = useCallback(async () => {
    setLoadingFeedback(true);
    try {
      const res = await API.get('/feedback');
      if (res.data?.success) {
        setFeedbackList(res.data.data || []);
        if (typeof res.data.unreadCount === 'number') {
          setUnreadFeedbackCount(res.data.unreadCount);
        }
      }
    } catch (err) {
      console.error('FetchFeedback Error:', err);
      setBanner({ type: 'error', message: 'Failed to fetch user feedback.' });
    } finally {
      setLoadingFeedback(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadDashboard = async () => {
      const [statsRes, usersRes, jobsRes, feedbackRes, sosRes, disputesRes] = await Promise.allSettled([
        API.get('/admin/stats'),
        API.get('/admin/users'),
        API.get('/admin/jobs'),
        API.get('/feedback'),
        API.get('/safety/sos-alerts'),
        API.get('/disputes/admin/all'),
      ]);
      if (cancelled) return;
      if (statsRes.status === 'fulfilled' && statsRes.value.data?.success) {
        setStats(statsRes.value.data.data);
      }
      if (usersRes.status === 'fulfilled' && usersRes.value.data?.success) {
        setUsersList(usersRes.value.data.data || []);
      }
      if (jobsRes.status === 'fulfilled' && jobsRes.value.data?.success) {
        setJobsList(jobsRes.value.data.data || []);
      }
      if (feedbackRes.status === 'fulfilled' && feedbackRes.value.data?.success) {
        setFeedbackList(feedbackRes.value.data.data || []);
        if (typeof feedbackRes.value.data.unreadCount === 'number') {
          setUnreadFeedbackCount(feedbackRes.value.data.unreadCount);
        }
      }
      if (sosRes.status === 'fulfilled' && sosRes.value.data?.success) {
        setInitialActiveSosAlerts(
          (sosRes.value.data.data || []).filter((item) => item.status === 'sos_active')
        );
      }
      if (disputesRes.status === 'fulfilled' && disputesRes.value.data?.success) {
        setOpenDisputesCount(
          (disputesRes.value.data.disputes || []).filter(
            (d) => d.status === 'open' || d.status === 'proof_submitted'
          ).length
        );
      }
      setLoadingUsers(false);
      setLoadingJobs(false);
      setLoadingFeedback(false);
    };
    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Action: Update Feedback Status
  // ---------------------------------------------------------------------------
  const handleUpdateFeedbackStatus = async (feedbackItem, newStatus) => {
    setActionFeedbackId(feedbackItem._id);
    try {
      const res = await API.patch(`/feedback/${feedbackItem._id}/status`, {
        status: newStatus,
      });

      if (res.data?.success) {
        setFeedbackList((prev) =>
          prev.map((f) => (f._id === feedbackItem._id ? res.data.data : f))
        );
        if (typeof res.data.unreadCount === 'number') {
          setUnreadFeedbackCount(res.data.unreadCount);
        }
        setBanner({
          type: 'success',
          message: `Feedback marked as ${newStatus}.`,
        });
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update feedback status.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionFeedbackId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Action: Permanently Delete Feedback
  // ---------------------------------------------------------------------------
  const handleDeleteFeedback = async (feedbackItem) => {
    const confirmed = window.confirm(
      `Permanently delete feedback from "${feedbackItem.user?.name || 'User'}"?\n\nSubject: "${feedbackItem.subject}"`
    );
    if (!confirmed) return;

    setActionFeedbackId(feedbackItem._id);
    try {
      const res = await API.delete(`/feedback/${feedbackItem._id}`);
      if (res.data?.success) {
        setFeedbackList((prev) => prev.filter((f) => f._id !== feedbackItem._id));
        if (typeof res.data.unreadCount === 'number') {
          setUnreadFeedbackCount(res.data.unreadCount);
        }
        setBanner({
          type: 'success',
          message: 'Feedback entry permanently deleted.',
        });
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete feedback.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionFeedbackId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Action: Toggle User Account Status (active <-> suspended)
  // ---------------------------------------------------------------------------
  const handleToggleUserStatus = async (targetUser) => {
    if (targetUser._id === currentUser?._id) {
      setBanner({ type: 'error', message: 'You cannot suspend your own admin account.' });
      return;
    }

    const newStatus = targetUser.status === 'suspended' ? 'active' : 'suspended';
    setActionUserId(targetUser._id);

    try {
      const res = await API.patch(`/admin/users/${targetUser._id}/status`, {
        status: newStatus,
      });

      if (res.data?.success) {
        setUsersList((prev) =>
          prev.map((u) => (u._id === targetUser._id ? { ...u, status: newStatus } : u))
        );
        setBanner({
          type: 'success',
          message: `User '${targetUser.name}' is now ${newStatus}.`,
        });
        fetchStats();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update user status.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionUserId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Action: Permanently Delete User
  // ---------------------------------------------------------------------------
  const handleDeleteUser = async (targetUser) => {
    if (targetUser._id === currentUser?._id) {
      setBanner({ type: 'error', message: 'You cannot delete your own admin account.' });
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete user "${targetUser.name}" (${targetUser.phone})?\n\nThis will remove their account and all associated jobs and applications, freeing the phone number for new registration.`
    );
    if (!confirmed) return;

    setActionUserId(targetUser._id);
    try {
      const res = await API.delete(`/admin/users/${targetUser._id}`);
      if (res.data?.success) {
        setUsersList((prev) => prev.filter((u) => u._id !== targetUser._id));
        setBanner({
          type: 'success',
          message: `User '${targetUser.name}' was permanently deleted.`,
        });
        fetchStats();
        fetchJobs();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete user.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionUserId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Action: Toggle Job Flag (flagged <-> clean)
  // ---------------------------------------------------------------------------
  const handleToggleJobFlag = async (job) => {
    const newFlagged = !job.flagged;
    setActionJobId(job._id);

    try {
      const res = await API.patch(`/admin/jobs/${job._id}/moderate`, {
        flagged: newFlagged,
        flagReason: newFlagged ? 'Flagged by Administrator for inspection' : '',
      });

      if (res.data?.success) {
        setJobsList((prev) =>
          prev.map((j) =>
            j._id === job._id
              ? {
                ...j,
                flagged: newFlagged,
                flagReason: newFlagged ? 'Flagged by Administrator for inspection' : '',
              }
              : j
          )
        );
        setBanner({
          type: 'success',
          message: newFlagged
            ? `Job '${job.requiredSkill}' has been flagged and hidden from the geo-feed.`
            : `Job '${job.requiredSkill}' has been unflagged and restored.`,
        });
        fetchStats();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to moderate job.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionJobId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Action: Force-Cancel Job
  // ---------------------------------------------------------------------------
  const handleForceCancelJob = async (job) => {
    if (job.status === 'cancelled') return;
    setActionJobId(job._id);

    try {
      const res = await API.patch(`/jobs/${job._id}/status`, {
        status: 'cancelled',
      });

      if (res.data?.success) {
        setJobsList((prev) =>
          prev.map((j) => (j._id === job._id ? { ...j, status: 'cancelled' } : j))
        );
        setBanner({
          type: 'success',
          message: `Job '${job.requiredSkill}' has been force-cancelled.`,
        });
        fetchStats();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to force-cancel job.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setActionJobId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Filtering Logic
  // ---------------------------------------------------------------------------
  const filteredUsers = usersList.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.phone?.includes(userSearch);
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    const matchesStatus = userStatusFilter === 'all' || u.status === userStatusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const filteredJobs = jobsList.filter((j) => {
    const query = jobSearch.toLowerCase();
    const employerName =
      j.employer?.employerProfile?.companyName || j.employer?.name || '';
    const matchesSearch =
      j.requiredSkill?.toLowerCase().includes(query) ||
      j.title?.toLowerCase().includes(query) ||
      employerName.toLowerCase().includes(query) ||
      j.description?.toLowerCase().includes(query);

    const matchesStatus = jobStatusFilter === 'all' || j.status === jobStatusFilter;
    const matchesFlag =
      jobFlagFilter === 'all' ||
      (jobFlagFilter === 'flagged' && j.flagged) ||
      (jobFlagFilter === 'clean' && !j.flagged);

    return matchesSearch && matchesStatus && matchesFlag;
  });

  const filteredFeedback = feedbackList.filter((f) => {
    const matchesStatus =
      feedbackStatusFilter === 'all' || f.status === feedbackStatusFilter;
    const matchesCategory =
      feedbackCategoryFilter === 'all' || f.category === feedbackCategoryFilter;
    return matchesStatus && matchesCategory;
  });

  const flaggedJobsCount = jobsList.filter((j) => j.flagged).length;
  const resolvedSosSet = new Set(resolvedSosIds);
  const activeSosIds = new Set(
    [...initialActiveSosAlerts, ...socketAdminSosAlerts]
      .filter((item) => item?._id && item.status === 'sos_active' && !resolvedSosSet.has(String(item._id)))
      .map((item) => String(item._id))
  );
  const activeSosCount = activeSosIds.size;

  const adminTabs = [
    {
      id: 'overview',
      label: t('common.overview', 'Overview'),
      labelKey: 'common.overview',
      icon: LayoutGrid,
    },
    {
      id: 'users',
      label: t('admin.usersTab', 'User Accounts'),
      labelKey: 'admin.usersTab',
      icon: Users,
      badge: usersList.length,
    },
    {
      id: 'jobs',
      label: t('admin.jobsTab', 'Job Moderation'),
      labelKey: 'admin.jobsTab',
      icon: Briefcase,
      badge: flaggedJobsCount > 0 ? flaggedJobsCount : jobsList.length,
    },
    {
      id: 'verifications',
      label: t('trustProof.idVerificationsTab', 'ID Verifications'),
      labelKey: 'trustProof.idVerificationsTab',
      icon: ShieldCheck,
      liveDot: pendingVerificationsCount > 0,
      badge: pendingVerificationsCount > 0 ? pendingVerificationsCount : undefined,
    },
    {
      id: 'safety',
      label: t('safety.adminTabTitle', 'Safety Reports'),
      labelKey: 'safety.adminTabTitle',
      icon: ShieldAlert,
      liveDot: activeSosCount > 0,
      badge: activeSosCount > 0 ? activeSosCount : undefined,
      badgeVariant: 'danger',
    },
    {
      id: 'disputes',
      label: t('dispute.panelTitle', 'Payment Disputes'),
      labelKey: 'dispute.panelTitle',
      icon: Receipt,
      badge: openDisputesCount > 0 ? openDisputesCount : undefined,
      badgeVariant: 'danger',
    },
    {
      id: 'feedback',
      label: t('admin.feedbackTab', 'User Feedback'),
      labelKey: 'admin.feedbackTab',
      icon: MessageSquareQuote,
      liveDot: unreadFeedbackCount > 0,
      badge: unreadFeedbackCount > 0 ? undefined : feedbackList.length,
    },
    {
      id: 'feed',
      label: t('feed.globalFeed', 'Global Feed'),
      labelKey: 'feed.globalFeed',
      icon: Globe,
    },
    {
      id: 'notifications',
      label: t('notifications.title', 'Notifications'),
      labelKey: 'notifications.title',
      icon: Bell,
      badge: notifBadgeCount > 0 ? notifBadgeCount : undefined,
      badgeVariant: 'danger',
    },
    {
      id: 'messages',
      label: t('chat.messages', 'Messages'),
      labelKey: 'chat.messages',
      icon: MessageSquare,
      badge: totalUnreadMessages > 0 ? totalUnreadMessages : undefined,
      liveDot: totalUnreadMessages > 0,
    },
  ];

  const adminPrimaryAction = (
    <button
      type="button"
      onClick={() => {
        fetchStats();
        fetchUsers();
        fetchJobs();
        fetchFeedback();
      }}
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold px-3.5 py-2 shadow-xs transition"
    >
      <RefreshCw className="h-3.5 w-3.5" />
      <span>{t('admin.refreshAudit', 'Refresh Audit')}</span>
    </button>
  );

  return (
    <SidebarLayout
      tabs={adminTabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={userSearch}
      onSearchChange={setUserSearch}
      searchPlaceholder={t('admin.searchHeaderPlaceholder', 'Search users, phone, jobs...')}
      primaryAction={adminPrimaryAction}
    >
      <div className="space-y-5">

        {/* High-Priority Sticky Live SOS Emergency Banner */}
        {activeSosCount > 0 && (
          <div className="sticky top-2 z-30 rounded-2xl border border-rose-400 bg-rose-600 px-4 py-3 text-white shadow-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="h-5 w-5 shrink-0 text-white animate-pulse" />
              <span className="text-xs sm:text-sm font-extrabold tracking-tight">
                {t('safety.sos.adminStickyBanner', {
                  count: activeSosCount,
                  defaultValue: `EMERGENCY: ${activeSosCount} Active Shift SOS Alert(s) Need Attention`,
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('safety')}
              className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-50 shadow-2xs transition shrink-0"
            >
              {t('safety.sos.adminViewNowBtn', 'Open Live SOS Alerts')}
            </button>
          </div>
        )}

        {/* Banner */}
        {banner && (
          <div
            className={`fixed bottom-6 right-6 z-[60] flex max-w-md items-center gap-3 rounded-2xl border px-5 py-4 shadow-xl transition-all ${banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
            )}
            <p className="text-sm font-medium leading-snug">{banner.message}</p>
          </div>
        )}

        {/* Clean Executive Page Header Row (Overview only) */}
        {activeTab === 'overview' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <UserAvatar src="" name="Admin" size="lg" shape="rounded" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-[22px] font-extrabold text-slate-900 tracking-tight leading-tight">
                    {t('admin.adminGovernance', 'Admin Governance Portal')}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                    Admin
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('admin.systemGovernance', 'System-wide oversight, user account moderation, and job post compliance')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {usersList.length} Users
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {jobsList.length} Job Postings
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {unreadFeedbackCount} Unread Feedback
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {currentUser?.followersCount ?? (currentUser?.followers?.length || 0)} {t('social.followers', 'Followers')} • {currentUser?.followingCount ?? (currentUser?.following?.length || 0)} {t('social.following', 'Following')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* OVERVIEW TAB (12-Column Executive Bento) */}
        {activeTab === 'overview' && (
          <AdminOverview
            stats={stats}
            usersList={usersList}
            jobsList={jobsList}
            feedbackList={feedbackList}
            unreadFeedbackCount={unreadFeedbackCount}
            onSwitchTab={setActiveTab}
          />
        )}

        {/* GLOBAL COMMUNITY FEED TAB */}
        {activeTab === 'feed' && <GlobalFeedSection onStartChat={handleStartChat} />}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && <NotificationsSection />}

        {/* REAL-TIME 1-ON-1 CHAT TAB */}
        {activeTab === 'messages' && (
          <ChatSection
            initialRecipientId={chatRecipientId}
            onRecipientHandled={() => setChatRecipientId(null)}
          />
        )}

        {/* WORKER ID VERIFICATIONS QUEUE TAB */}
        {activeTab === 'verifications' && (
          <AdminIdVerificationPanel
            onNotify={(type, message) => setBanner({ type, message })}
            onPendingCountChange={setPendingVerificationsCount}
          />
        )}

        {/* ==================================================================== */}
        {/* TAB 1: USER MANAGEMENT */}
        {/* ==================================================================== */}
        {activeTab === 'users' && (
          <div className="mt-6 space-y-6">
            {/* Search & Filter Toolbar */}
            <div className="glass-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={t('admin.searchUsersPlaceholder', 'Search user by name or phone...')}
                    className="w-full rounded-xl border border-stone-200/80 bg-white/70 py-2 pl-10 pr-4 text-sm transition focus:border-purple-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/10"
                  />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="w-40">
                    <CustomSelect
                      value={userRoleFilter}
                      onChange={(val) => setUserRoleFilter(val)}
                      options={USER_ROLE_OPTIONS}
                      size="sm"
                    />
                  </div>

                  <div className="w-36">
                    <CustomSelect
                      value={userStatusFilter}
                      onChange={(val) => setUserStatusFilter(val)}
                      options={USER_STATUS_OPTIONS}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Users Table / Mobile Cards */}
            {loadingUsers ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-dashed border-gray-200 bg-white p-12">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
              </div>
            ) : filteredUsers.length > 0 ? (
              <div className="glass-card overflow-hidden shadow-sm">
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-600">
                    <thead className="border-b border-gray-200 bg-gray-50/75 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      <tr>
                        <th className="px-6 py-4">{t('admin.colUser', 'User')}</th>
                        <th className="px-6 py-4">{t('admin.colPhone', 'Phone')}</th>
                        <th className="px-6 py-4">{t('admin.colRole', 'Role')}</th>
                        <th className="px-6 py-4">{t('admin.colStatus', 'Status')}</th>
                        <th className="px-6 py-4">{t('admin.colJoined', 'Joined')}</th>
                        <th className="px-6 py-4 text-right">{t('admin.colModerationAction', 'Moderation Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredUsers.map((u) => {
                        const isSelf = u._id === currentUser?._id;
                        const isSuspended = u.status === 'suspended';
                        const isUpdating = actionUserId === u._id;

                        const displayName = getPublicDisplayName(u);
                        const displayAvatar = getPublicAvatar(u);
                        return (
                          <tr key={u._id} className="transition hover:bg-gray-50/60">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <UserAvatar src={displayAvatar} name={displayName} size="sm" shape="rounded" />
                                <div>
                                  <div className="font-semibold text-gray-900">{displayName}</div>
                                  {isSelf && (
                                    <span className="text-[11px] font-medium text-purple-600">
                                      (You)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <div className="flex items-center gap-1.5 font-medium text-gray-700">
                                <Phone className="h-3.5 w-3.5 text-gray-400" />
                                <span>{u.role === 'admin' ? 'Protected' : u.phone}</span>
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${u.role === 'worker'
                                  ? 'bg-blue-100 text-blue-800'
                                  : u.role === 'employer'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : u.role === 'student'
                                      ? 'bg-indigo-100 text-indigo-800'
                                      : 'bg-purple-100 text-purple-800'
                                  }`}
                              >
                                {u.role}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${isSuspended
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                                  }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${isSuspended ? 'bg-rose-500' : 'bg-emerald-500'
                                    }`}
                                />
                                {u.status}
                              </span>
                            </td>

                            <td className="px-6 py-4 text-xs text-gray-400">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>

                            <td className="px-6 py-4 text-right">
                              {isSelf ? (
                                <span className="text-xs text-gray-400 italic">{t('admin.selfAccount', 'Self Account')}</span>
                              ) : u.role === 'admin' ? (
                                <span className="text-xs text-gray-400 italic">{t('admin.protectedAdmin', 'Protected Admin')}</span>
                              ) : (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleToggleUserStatus(u)}
                                    disabled={isUpdating}
                                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${isSuspended
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                                      }`}
                                  >
                                    {isUpdating ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : isSuspended ? (
                                      <UserCheck className="h-3.5 w-3.5" />
                                    ) : (
                                      <UserX className="h-3.5 w-3.5" />
                                    )}
                                    {isSuspended ? 'Reactivate' : 'Suspend'}
                                  </button>
                                  <button
                                    onClick={() => handleDeleteUser(u)}
                                    disabled={isUpdating}
                                    title={t('admin.deleteUserTooltip', 'Permanently delete user account and associated data')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 transition hover:bg-rose-100 active:scale-95 disabled:opacity-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>{t('common.delete', 'Delete')}</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Layout */}
                <div className="divide-y divide-gray-100 md:hidden">
                  {filteredUsers.map((u) => {
                    const isSelf = u._id === currentUser?._id;
                    const isSuspended = u.status === 'suspended';
                    const isUpdating = actionUserId === u._id;

                    return (
                      <div key={u._id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar src={getPublicAvatar(u)} name={getPublicDisplayName(u)} size="sm" shape="rounded" />
                            <div>
                              <div className="font-semibold text-gray-900">{getPublicDisplayName(u)}</div>
                              <div className="flex items-center gap-1 text-xs text-gray-500">
                                <Phone className="h-3 w-3 text-gray-400" />
                                <span>{u.role === 'admin' ? 'Protected' : u.phone}</span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${u.role === 'worker'
                              ? 'bg-blue-100 text-blue-800'
                              : u.role === 'employer'
                                ? 'bg-emerald-100 text-emerald-800'
                                : u.role === 'student'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                          >
                            {u.role}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-gray-50 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${isSuspended
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                              }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${isSuspended ? 'bg-rose-500' : 'bg-emerald-500'
                                }`}
                            />
                            {u.status}
                          </span>

                          <span className="text-gray-400">
                            Joined {new Date(u.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="pt-2">
                          {isSelf ? (
                            <span className="text-xs text-gray-400 italic block text-center">
                              Self Account (Cannot suspend or delete)
                            </span>
                          ) : u.role === 'admin' ? (
                            <span className="text-xs text-gray-400 italic block text-center">
                              Protected Admin
                            </span>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleToggleUserStatus(u)}
                                disabled={isUpdating}
                                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${isSuspended
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                                  }`}
                              >
                                {isUpdating ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : isSuspended ? (
                                  <UserCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <UserX className="h-3.5 w-3.5" />
                                )}
                                {isSuspended ? 'Reactivate' : 'Suspend'}
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                disabled={isUpdating}
                                title={t('admin.deleteUserTooltip', 'Permanently delete user account')}
                                className="flex items-center justify-center gap-1 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 border border-rose-200 transition hover:bg-rose-100 active:scale-95 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>{t('common.delete', 'Delete')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <Users className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-700">{t('admin.noMatchingUsers', 'No matching users found')}</p>
                <p className="text-xs text-gray-500">{t('admin.noMatchingHint', 'Try adjusting your search query or filter selection.')}</p>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 2: JOB MODERATION */}
        {/* ==================================================================== */}
        {activeTab === 'jobs' && (
          <div className="mt-6 space-y-6">
            {/* Search & Filter Toolbar */}
            <div className="glass-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    placeholder={t('admin.searchJobsPlaceholder', 'Search jobs by skill, title, employer, description...')}
                    className="w-full rounded-xl border border-stone-200/80 bg-white/70 py-2 pl-10 pr-4 text-sm transition focus:border-purple-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/10"
                  />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="w-40">
                    <CustomSelect
                      value={jobStatusFilter}
                      onChange={(val) => setJobStatusFilter(val)}
                      options={ADMIN_JOB_STATUS_OPTIONS}
                      size="sm"
                    />
                  </div>

                  <div className="w-40">
                    <CustomSelect
                      value={jobFlagFilter}
                      onChange={(val) => setJobFlagFilter(val)}
                      options={JOB_FLAG_OPTIONS}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Jobs List / Cards */}
            {loadingJobs ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-dashed border-gray-200 bg-white p-12">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
              </div>
            ) : filteredJobs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredJobs.map((j) => {
                  const employerName =
                    j.employer?.employerProfile?.companyName ||
                    j.employer?.name ||
                    'Unknown Employer';
                  const isFlagged = j.flagged;
                  const isUpdating = actionJobId === j._id;

                  return (
                    <div
                      key={j._id}
                      className={`glass-card flex flex-col justify-between p-5 transition hover:shadow-md ${isFlagged ? 'border-rose-300 bg-rose-50/40' : ''
                        }`}
                    >
                      <div>
                        {/* Top Skill & Badges */}
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700">
                            {j.requiredSkill}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {isFlagged ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                                <Flag className="h-3 w-3 fill-rose-600 text-rose-600" />
                                Flagged
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Clean
                              </span>
                            )}

                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${j.status === 'open'
                                ? 'bg-blue-100 text-blue-800'
                                : j.status === 'filled'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-gray-100 text-gray-700'
                                }`}
                            >
                              {j.status}
                            </span>
                          </div>
                        </div>

                        {/* Title & Wage */}
                        <div className="mt-3 flex items-start justify-between gap-2">
                          {j.title && (
                            <h3 className="text-base font-bold text-gray-900 leading-snug">
                              {j.title}
                            </h3>
                          )}
                          <div className="flex items-center font-bold text-emerald-700 text-sm shrink-0 ml-auto">
                            <IndianRupee className="h-3.5 w-3.5" />
                            <span>{j.dailyWage?.toLocaleString('en-IN')}</span>
                            <span className="text-[11px] text-gray-500 font-normal">/day</span>
                          </div>
                        </div>

                        {/* Employer & Date */}
                        <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-gray-400" />
                            <span className="font-medium text-gray-700">{employerName}</span>
                          </div>
                          <span>{new Date(j.createdAt).toLocaleDateString()}</span>
                        </div>

                        {/* Description */}
                        {j.description && (
                          <p className="mt-3 text-xs text-gray-600 line-clamp-3 leading-relaxed">
                            {j.description}
                          </p>
                        )}

                        {/* Flag Reason if flagged */}
                        {isFlagged && j.flagReason && (
                          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                            <span className="font-semibold block">{t('admin.flagReasonLabel', 'Flag Reason:')}</span>
                            <span className="mt-0.5 block">{j.flagReason}</span>
                          </div>
                        )}
                      </div>

                      {/* Moderation Actions Footer */}
                      <div className="mt-5 pt-3 border-t border-gray-100 flex items-center gap-2">
                        {/* Flag / Unflag Button */}
                        <button
                          onClick={() => handleToggleJobFlag(j)}
                          disabled={isUpdating}
                          className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${isFlagged
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                            }`}
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isFlagged ? (
                            <FlagOff className="h-3.5 w-3.5" />
                          ) : (
                            <Flag className="h-3.5 w-3.5" />
                          )}
                          {isFlagged ? 'Unflag Listing' : 'Flag Listing'}
                        </button>

                        {/* Force-Cancel Button */}
                        {j.status !== 'cancelled' && (
                          <button
                            onClick={() => handleForceCancelJob(j)}
                            disabled={isUpdating}
                            title={t('admin.forceCancelTooltip', 'Force cancel inappropriate or outdated job')}
                            className="flex items-center justify-center gap-1 rounded-xl bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200 active:scale-95 disabled:opacity-50"
                          >
                            <Ban className="h-3.5 w-3.5 text-rose-600" />
                            <span>{t('common.cancel', 'Cancel')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <Briefcase className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-700">{t('admin.noMatchingJobs', 'No matching jobs found')}</p>
                <p className="text-xs text-gray-500">{t('admin.noMatchingHint', 'Try adjusting your search query or filter selection.')}</p>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 3: USER FEEDBACK & SUGGESTIONS */}
        {/* ==================================================================== */}
        {activeTab === 'safety' && (
          <div className="mt-6">
            <AdminSafetyReportsPanel
              onNotify={(type, message) => setBanner({ type, message })}
              sosRefreshTrigger={socketAdminSosAlerts.length}
              onSosResolved={(id) =>
                setResolvedSosIds((prev) => Array.from(new Set([...prev, String(id)])))
              }
            />
          </div>
        )}

        {activeTab === 'disputes' && (
          <div className="mt-6">
            <AdminDisputesPanel
              onCountChange={setOpenDisputesCount}
              onNotify={(type, message) => setBanner({ type, message })}
            />
          </div>
        )}

        {activeTab === 'feedback' && (
          <div className="mt-6 space-y-6">
            {/* Filter Toolbar */}
            <div className="glass-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {[
                    { key: 'all', label: 'All Feedback', count: feedbackList.length },
                    {
                      key: 'unread',
                      label: t('admin.unread', 'Unread'),
                      count: feedbackList.filter((f) => f.status === 'unread').length,
                      pillColor: 'text-amber-700 bg-amber-50',
                    },
                    {
                      key: 'reviewed',
                      label: t('admin.reviewed', 'Reviewed'),
                      count: feedbackList.filter((f) => f.status === 'reviewed').length,
                      pillColor: 'text-sky-700 bg-sky-50',
                    },
                    {
                      key: 'resolved',
                      label: t('admin.resolved', 'Resolved'),
                      count: feedbackList.filter((f) => f.status === 'resolved').length,
                      pillColor: 'text-emerald-700 bg-emerald-50',
                    },
                  ].map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setFeedbackStatusFilter(s.key)}
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${feedbackStatusFilter === s.key
                        ? 'bg-purple-800 text-white shadow-xs'
                        : 'bg-white/80 text-stone-600 hover:bg-stone-100 border border-stone-200/60'
                        }`}
                    >
                      <span>{s.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${feedbackStatusFilter === s.key
                          ? 'bg-purple-900 text-white'
                          : s.pillColor || 'bg-stone-100 text-stone-700'
                          }`}
                      >
                        {s.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Category Dropdown Filter */}
                <div className="w-48">
                  <CustomSelect
                    value={feedbackCategoryFilter}
                    onChange={(val) => setFeedbackCategoryFilter(val)}
                    options={FEEDBACK_CATEGORY_OPTIONS}
                    size="sm"
                  />
                </div>
              </div>
            </div>

            {/* Feedback Cards Feed */}
            {loadingFeedback ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-gray-200 bg-white p-8">
                <div className="flex flex-col items-center gap-2 text-purple-600">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <span className="text-xs font-semibold">Loading feedback entries…</span>
                </div>
              </div>
            ) : filteredFeedback.length > 0 ? (
              <div className="space-y-4">
                {filteredFeedback.map((item) => {
                  const isActionPending = actionFeedbackId === item._id;

                  // Category pill styling
                  const categoryStyles = {
                    'Bug Report': 'bg-rose-50 text-rose-700 border-rose-200',
                    Suggestion: 'bg-amber-50 text-amber-800 border-amber-200',
                    'App Experience': 'bg-blue-50 text-blue-700 border-blue-200',
                    'Safety & Trust': 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    Other: 'bg-stone-100 text-stone-700 border-stone-200',
                  };

                  // Status pill styling
                  const statusStyles = {
                    unread: 'bg-amber-100 text-amber-800 border-amber-200',
                    reviewed: 'bg-sky-100 text-sky-800 border-sky-200',
                    resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                  };

                  return (
                    <div
                      key={item._id}
                      className={`glass-card p-5 transition shadow-xs ${item.status === 'unread'
                        ? 'border-amber-200 bg-amber-50/40'
                        : ''
                        }`}
                    >
                      {/* Header Row */}
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        {/* Sender Info */}
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-700 font-bold text-sm">
                            {item.user?.name ? item.user.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-gray-900">
                                {item.user?.name || 'Anonymous User'}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${item.userRole === 'employer'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-blue-100 text-blue-700'
                                  }`}
                              >
                                {item.userRole}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Phone className="h-3 w-3 text-gray-400" />
                              {item.user?.phone || 'No phone'}
                            </p>
                          </div>
                        </div>

                        {/* Badges & Timestamp */}
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                          {/* Category */}
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${categoryStyles[item.category] || categoryStyles.Other
                              }`}
                          >
                            {item.category}
                          </span>

                          {/* Status */}
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[item.status]
                              }`}
                          >
                            {item.status === 'unread' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-pulse" />
                            )}
                            {item.status}
                          </span>

                          {/* Date */}
                          <span className="text-[11px] text-gray-400 font-medium">
                            {new Date(item.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Subject */}
                      <div className="mt-3.5">
                        <h3 className="text-sm sm:text-base font-bold text-gray-900">
                          {item.subject}
                        </h3>
                      </div>

                      {/* Message Body */}
                      <div className="mt-2 rounded-xl bg-gray-50/80 border border-gray-100 p-3.5 text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                        {item.message}
                      </div>

                      {/* Actions Row */}
                      <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Mark Reviewed */}
                          {item.status !== 'reviewed' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateFeedbackStatus(item, 'reviewed')}
                              disabled={isActionPending}
                              className="flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition active:scale-95 disabled:opacity-50"
                            >
                              {isActionPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                              <span>{t('admin.markReviewed', 'Mark Reviewed')}</span>
                            </button>
                          )}

                          {/* Mark Resolved */}
                          {item.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateFeedbackStatus(item, 'resolved')}
                              disabled={isActionPending}
                              className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition active:scale-95 disabled:opacity-50"
                            >
                              {isActionPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCheck className="h-3.5 w-3.5" />
                              )}
                              <span>{t('admin.markResolved', 'Mark Resolved')}</span>
                            </button>
                          )}

                          {/* Mark Unread (if reviewed or resolved) */}
                          {item.status !== 'unread' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateFeedbackStatus(item, 'unread')}
                              disabled={isActionPending}
                              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition active:scale-95 disabled:opacity-50"
                            >
                              <span>{t('admin.markAsUnread', 'Mark as Unread')}</span>
                            </button>
                          )}
                        </div>

                        {/* Delete Action */}
                        <button
                          type="button"
                          onClick={() => handleDeleteFeedback(item)}
                          disabled={isActionPending}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition active:scale-95 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t('common.delete', 'Delete')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <MessageSquareQuote className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-700">{t('admin.noFeedbackFound', 'No feedback entries found')}</p>
                <p className="text-xs text-gray-500">
                  {feedbackStatusFilter !== 'all' || feedbackCategoryFilter !== 'all'
                    ? 'Try selecting a different status or category filter.'
                    : 'Submissions from workers and employers will appear here in real time.'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
