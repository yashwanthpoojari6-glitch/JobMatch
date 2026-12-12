import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import API from '../api/axios';
import {
  Briefcase,
  Home,
  Users,
  PlusCircle,
  IndianRupee,
  Search,
  CheckCircle2,
  XCircle,
  Phone,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Calendar,
  RotateCcw,
  MessageCircle,
  GraduationCap,
  Trophy,
  Heart,
  X,
  FileText,
  Hammer,
  Laptop,
  Pencil,
  Zap,
  User as UserIcon,
  Sparkles,
  LayoutGrid,
  ShieldCheck,
  Star,
  Wallet,
  Check,
  ExternalLink,
  Globe,
  MessageSquare,
  Bell,
  Radio,
  Handshake,
  Award,
  BarChart3,
} from 'lucide-react';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../utils/contactLinks';
import { resolveUploadUrl, handleMediaImgError } from '../utils/mediaUrl';
import CompanyAutocompleteSelector from '../components/CompanyAutocompleteSelector';
import CustomSelect from '../components/CustomSelect';
import SidebarLayout from '../components/SidebarLayout';
import EmployerProfileSection from '../components/profiles/EmployerProfileSection';
import EmployerOverview from '../components/dashboard/EmployerOverview';
import AnalyticsPanel from '../components/AnalyticsPanel';
import ShiftRatingModal from '../components/ShiftRatingModal';
import WorkPhotoLightbox from '../components/WorkPhotoLightbox';
import PerformanceScorecardModal, { ScoreTierBadge } from '../components/PerformanceScorecardModal';
import UserAvatar from '../components/UserAvatar';
import GlobalFeedSection from '../components/GlobalFeedSection';
import ChatSection from '../components/ChatSection';
import NotificationsSection from '../components/NotificationsSection';
import FollowButton from '../components/FollowButton';
import LiveShiftRadarPanel from '../components/employer/LiveShiftRadarPanel';
import WorkerCard from '../components/employer/WorkerCard';
import ShiftHandshakePinCard from '../components/employer/ShiftHandshakePinCard';
import VoiceMicButton from '../components/VoiceMicButton';
import { appendSpokenText } from '../hooks/useVoiceInput';
import EmptyState from '../components/EmptyState';
import OfferNegotiationModal from '../components/OfferNegotiationModal';
import OfferSummaryBlock from '../components/OfferSummaryBlock';
import { requestDisputesSubTab, countActiveDisputes } from '../utils/notificationNav';
import PerformanceRatingModal from '../components/PerformanceRatingModal';
import ModalPortal from '../components/ModalPortal';
import { WorkerCardGridSkeleton, JobCardGridSkeleton } from '../components/SkeletonCards';
import { getPublicDisplayName } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import CompactAudioPlayer from '../components/CompactAudioPlayer';
import GenderBadge from '../components/GenderBadge';
import ApplicationPipelineStepper from '../components/ApplicationPipelineStepper';
import ScheduleInterviewModal from '../components/employer/ScheduleInterviewModal';
import CertificateModal from '../components/CertificateModal';
import {
  CATEGORY_GROUPS,
  WORK_FORMAT_OPTIONS,
  WORK_MODE_OPTIONS,
  PAY_UNIT_OPTIONS,
  TIME_SLOT_PRESETS,
  COMFORT_PREFERENCE_OPTIONS,
  GENDER_FILTER_OPTIONS,
  inferCategoryGroup,
  canUseComfortPreference,
} from '../constants/tradeCategories';
import {
  PAYOUT_OPTIONS,
  SHIFT_TIMING_OPTIONS,
  PERK_ITEMS,
  getShiftTimingIcon,
  ShiftTimingIcon,
  PerkIcon,
} from '../constants/shiftPerksCatalog';

const JOB_STATUS_SELECT_OPTIONS = [
  { value: 'open', label: 'Open', dotColor: '#10b981' },
  { value: 'filled', label: 'Filled', dotColor: '#3b82f6' },
  { value: 'closed', label: 'Closed', dotColor: '#64748b' },
  { value: 'cancelled', label: 'Cancelled', dotColor: '#ef4444' },
];

const GithubIcon = ({ className = 'h-4 w-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const LinkedinIcon = ({ className = 'h-4 w-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9h2.77v8.37H6.46v-8.37M7.84 6.88a1.62 1.62 0 1 0 0 3.24 1.62 1.62 0 0 0 0-3.24" />
  </svg>
);

export default function EmployerDashboard() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const socketCtx = useSocket();
  const totalUnreadMessages = socketCtx?.totalUnreadMessages || 0;
  const unreadNotificationsCount = socketCtx?.unreadNotificationsCount || 0;
  const pendingFollowRequestsCount = socketCtx?.pendingFollowRequestsCount || 0;
  const acceptedShiftAlerts = socketCtx?.acceptedShiftAlerts || [];
  const dismissAcceptedShiftAlert = socketCtx?.dismissAcceptedShiftAlert;

  // Tab State: 'overview' | 'liveRadar' | 'readyToday' | 'jobs' | 'applications' | 'students' | 'feed' | 'notifications' | 'messages' | 'profile'
  const [activeTab, setActiveTab] = useState(() => {
    if (searchParams.get('chatWith')) return 'messages';
    const tabParam = searchParams.get('tab');
    const validTabs = new Set(['overview', 'liveRadar', 'readyToday', 'jobs', 'applications', 'students', 'feed', 'notifications', 'messages', 'profile']);
    return tabParam && validTabs.has(tabParam) ? tabParam : 'overview';
  });
  const [overviewView, setOverviewView] = useState('summary');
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
    const validTabs = new Set(['overview', 'liveRadar', 'readyToday', 'jobs', 'applications', 'students', 'feed', 'notifications', 'messages', 'profile']);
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

  // Banner Notifications
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message: string }
  const [scorecardUserId, setScorecardUserId] = useState(null);

  // -------------------------------------------------------------------------
  // Form State: Post a Job
  // -------------------------------------------------------------------------
  const [jobType, setJobType] = useState('local'); // 'local' | 'skilled'
  const [title, setTitle] = useState('');
  const [requiredSkill, setRequiredSkill] = useState('');
  const [dailyWage, setDailyWage] = useState('');
  const [description, setDescription] = useState('');
  const [workersNeeded, setWorkersNeeded] = useState(1);
  const [payoutFrequency, setPayoutFrequency] = useState('same_day_upi_cash');
  const [shiftTiming, setShiftTiming] = useState('full_day');
  const [categoryGroup, setCategoryGroup] = useState('home_kitchen');
  const [workFormat, setWorkFormat] = useState('one_time');
  const [workMode, setWorkMode] = useState('on_site');
  const [careerRestartFriendly, setCareerRestartFriendly] = useState(false);
  const [payUnit, setPayUnit] = useState('per_day');
  const [timeSlot, setTimeSlot] = useState('');
  const [isInHomeJob, setIsInHomeJob] = useState(false);
  const [comfortPreference, setComfortPreference] = useState('open_to_all');
  const [pairFriendly, setPairFriendly] = useState(false);
  const [perks, setPerks] = useState([]);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [isUrgent, setIsUrgent] = useState(false);
  const [allowDirectCall, setAllowDirectCall] = useState(false);
  const [contactPhone, setContactPhone] = useState(user?.phone || '');

  const togglePerk = (perkKey) => {
    setPerks((prev) =>
      prev.includes(perkKey) ? prev.filter((k) => k !== perkKey) : [...prev, perkKey]
    );
  };

  // Geocoding State (Nominatim)
  const [cityQuery, setCityQuery] = useState('');
  const [location, setLocation] = useState(null); // { type: 'Point', coordinates: [lon, lat] }
  const [locationName, setLocationName] = useState('');
  const [exactAddress, setExactAddress] = useState('');
  const [jobCity, setJobCity] = useState('');
  const [jobPincode, setJobPincode] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');

  // -------------------------------------------------------------------------
  // "Ready Today" Nearby Workers State
  // -------------------------------------------------------------------------
  const [readyWorkers, setReadyWorkers] = useState([]);
  const [loadingReadyWorkers, setLoadingReadyWorkers] = useState(false);
  const [readyTradeSearch, setReadyTradeSearch] = useState('');
  const [readyCityFilter, setReadyCityFilter] = useState('');
  const [readyAvailableOnly, setReadyAvailableOnly] = useState(true);
  const [readyTrackFilter, setReadyTrackFilter] = useState('all');
  const [readyCategoryGroup, setReadyCategoryGroup] = useState('all');
  const [readyWorkFormat, setReadyWorkFormat] = useState('all');
  const [readyDaytimeOnly, setReadyDaytimeOnly] = useState(false);
  const [readyGenderFilter, setReadyGenderFilter] = useState('all');
  const [readyBestMatch, setReadyBestMatch] = useState(false);
  const [endorseWorkerTarget, setEndorseWorkerTarget] = useState(null);
  const [endorseTags, setEndorseTags] = useState(['onTime']);
  const [submittingEndorse, setSubmittingEndorse] = useState(false);

  // -------------------------------------------------------------------------
  // Employer Jobs State
  // -------------------------------------------------------------------------
  const [myJobs, setMyJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [repostingJobId, setRepostingJobId] = useState(null);

  // -------------------------------------------------------------------------
  // Applications State
  // -------------------------------------------------------------------------
  const [applications, setApplications] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [updatingAppId, setUpdatingAppId] = useState(null);
  const [completingAppId, setCompletingAppId] = useState(null);
  const [ratingWorkerApp, setRatingWorkerApp] = useState(null);
  const [perfRatingTarget, setPerfRatingTarget] = useState(null);
  const [givenReviewsByApp, setGivenReviewsByApp] = useState({});
  const [myDisputes, setMyDisputes] = useState([]);
  const activeDisputesCount = countActiveDisputes(myDisputes);
  const notifBadgeCount =
    Math.max(unreadNotificationsCount, pendingFollowRequestsCount) + activeDisputesCount;
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [counterOfferApp, setCounterOfferApp] = useState(null);
  const [interviewModalApp, setInterviewModalApp] = useState(null);
  const [certificateAppId, setCertificateAppId] = useState(null);
  const [updatingPipelineId, setUpdatingPipelineId] = useState(null);

  // -------------------------------------------------------------------------
  // Student & Fresher Talent State
  // -------------------------------------------------------------------------
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentPeriod, setStudentPeriod] = useState('weekly'); // 'weekly' | 'alltime'
  const [studentArenaMeta, setStudentArenaMeta] = useState({
    weekKey: '',
    nextResetLabel: 'Resets Monday 12:00 AM IST',
    lastWeekChampion: null,
  });
  const [studentSkillFilter, setStudentSkillFilter] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [endorsingStudentId, setEndorsingStudentId] = useState(null);

  // -------------------------------------------------------------------------
  // Edit Organization Modal State
  // -------------------------------------------------------------------------
  const [editCompanyModalOpen, setEditCompanyModalOpen] = useState(false);
  const [editingCompanyName, setEditingCompanyName] = useState(
    user?.employerProfile?.companyName || ''
  );
  const [savingCompany, setSavingCompany] = useState(false);

  const handleSaveCompany = async () => {
    if (!editingCompanyName.trim()) return;
    setSavingCompany(true);
    try {
      const res = await API.put('/auth/employer-profile', {
        companyName: editingCompanyName.trim(),
      });
      if (res.data?.success) {
        if (updateUser) {
          updateUser((prev) =>
            prev
              ? {
                ...prev,
                employerProfile: {
                  ...(prev.employerProfile || {}),
                  companyName: editingCompanyName.trim(),
                },
              }
              : prev
          );
        }
        setBanner({ type: 'success', message: 'Organization name updated successfully!' });
        setEditCompanyModalOpen(false);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update company name.',
      });
    } finally {
      setSavingCompany(false);
    }
  };

  // Auto-dismiss banner
  useEffect(() => {
    if (banner) {
      const timer = setTimeout(() => setBanner(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [banner]);

  // -------------------------------------------------------------------------
  // API: Fetch Employer's Created Jobs
  // -------------------------------------------------------------------------
  const fetchMyJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const res = await API.get('/jobs/employer');
      if (res.data?.success) {
        setMyJobs(res.data.data || []);
      }
    } catch (err) {
      console.error('FetchMyJobs Error:', err);
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // API: Fetch Received Applications
  // -------------------------------------------------------------------------
  const fetchApplications = useCallback(async () => {
    setLoadingApps(true);
    try {
      const res = await API.get('/applications/employer');
      if (res.data?.success) {
        setApplications(res.data.data || []);
      }
    } catch (err) {
      console.error('FetchApplications Error:', err);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      const [jobsRes, appsRes, disputesRes, reviewsRes] = await Promise.allSettled([
        API.get('/jobs/employer'),
        API.get('/applications/employer'),
        API.get('/disputes/my'),
        API.get('/reviews/my-given'),
      ]);
      if (cancelled) return;
      if (jobsRes.status === 'fulfilled' && jobsRes.value.data?.success) {
        setMyJobs(jobsRes.value.data.data || []);
      }
      if (appsRes.status === 'fulfilled' && appsRes.value.data?.success) {
        setApplications(appsRes.value.data.data || []);
      }
      if (disputesRes.status === 'fulfilled' && disputesRes.value.data?.success) {
        setMyDisputes(disputesRes.value.data.disputes || []);
      }
      if (reviewsRes.status === 'fulfilled' && reviewsRes.value.data?.success) {
        setGivenReviewsByApp(reviewsRes.value.data.byApplicationId || {});
      }
      setLoadingJobs(false);
      setLoadingApps(false);
    };
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------------------------
  // API: Fetch Student & Fresher Talent (Arena Leaderboard)
  // -------------------------------------------------------------------------
  const fetchStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const params = { period: studentPeriod };
      if (studentSkillFilter.trim()) params.skill = studentSkillFilter.trim();
      if (studentSearch.trim()) params.search = studentSearch.trim();
      const res = await API.get('/students/leaderboard', { params });
      if (res.data?.success) {
        setStudents(res.data.students || res.data.data || []);
        setStudentArenaMeta({
          weekKey: res.data.weekKey || '',
          nextResetLabel: res.data.nextResetLabel || 'Resets Monday 12:00 AM IST',
          lastWeekChampion: res.data.lastWeekChampion || null,
        });
      }
    } catch (err) {
      console.error('FetchStudents Error:', err);
    } finally {
      setLoadingStudents(false);
    }
  }, [studentPeriod, studentSkillFilter, studentSearch]);

  useEffect(() => {
    if (activeTab !== 'students' && activeTab !== 'overview') return;
    let cancelled = false;
    const loadStudents = async () => {
      try {
        const params = { period: studentPeriod };
        if (studentSkillFilter.trim()) params.skill = studentSkillFilter.trim();
        if (studentSearch.trim()) params.search = studentSearch.trim();
        const res = await API.get('/students/leaderboard', { params });
        if (!cancelled && res.data?.success) {
          setStudents(res.data.students || res.data.data || []);
          setStudentArenaMeta({
            weekKey: res.data.weekKey || '',
            nextResetLabel: res.data.nextResetLabel || 'Resets Monday 12:00 AM IST',
            lastWeekChampion: res.data.lastWeekChampion || null,
          });
        }
      } catch (err) {
        console.error('FetchStudents Error:', err);
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    };
    loadStudents();
    return () => {
      cancelled = true;
    };
  }, [activeTab, studentPeriod, studentSkillFilter, studentSearch]);

  // -------------------------------------------------------------------------
  // API: Fetch Nearby & Ready Today Workers
  // -------------------------------------------------------------------------
  const fetchReadyWorkers = useCallback(async () => {
    setLoadingReadyWorkers(true);
    try {
      const params = {
        availableOnly: readyAvailableOnly ? 'true' : 'false',
      };
      if (readyTradeSearch.trim()) params.trade = readyTradeSearch.trim();
      if (readyCityFilter.trim()) {
        const cleaned = readyCityFilter.trim();
        if (/^\d{4,6}$/.test(cleaned)) {
          params.pincode = cleaned;
        } else {
          params.city = cleaned;
        }
      }
      if (readyTrackFilter !== 'all') params.track = readyTrackFilter;
      if (readyCategoryGroup !== 'all') params.categoryGroup = readyCategoryGroup;
      if (readyWorkFormat !== 'all') params.workFormat = readyWorkFormat;
      if (readyDaytimeOnly) params.preferredShiftTime = 'daytime_only';
      if (readyGenderFilter !== 'all') params.gender = readyGenderFilter;
      if (readyBestMatch) params.sort = 'best_match';
      const res = await API.get('/workers/nearby', { params });
      if (res.data?.success) {
        setReadyWorkers(res.data.data || []);
      }
    } catch (err) {
      console.error('FetchReadyWorkers Error:', err);
    } finally {
      setLoadingReadyWorkers(false);
    }
  }, [readyTradeSearch, readyCityFilter, readyAvailableOnly, readyTrackFilter, readyCategoryGroup, readyWorkFormat, readyDaytimeOnly, readyGenderFilter, readyBestMatch]);

  const lastWorkerAvailabilityAt = socketCtx?.lastWorkerAvailabilityEvent?.receivedAt || 0;
  const socket = socketCtx?.socket || null;

  useEffect(() => {
    if (!socket) return undefined;
    const handleHandshakeEvent = (evt) => {
      if (!evt?.applicationId || !evt?.handshake) return;
      setApplications((prev) =>
        prev.map((app) =>
          String(app._id) === String(evt.applicationId)
            ? { ...app, shiftHandshake: evt.handshake }
            : app
        )
      );
      if (evt.type === 'checked_in') {
        setBanner({
          type: 'success',
          message: t('safety.handshake.employerCheckedInToast', {
            name: evt.workerName || 'Worker',
            job: evt.jobTitle || 'Shift',
            defaultValue: `${evt.workerName || 'Worker'} verified Start PIN & checked in!`,
          }),
        });
      } else if (evt.type === 'checked_out') {
        setBanner({
          type: 'success',
          message: t('safety.handshake.employerCheckedOutToast', {
            name: evt.workerName || 'Worker',
            job: evt.jobTitle || 'Shift',
            defaultValue: `${evt.workerName || 'Worker'} verified End PIN — shift completed safely!`,
          }),
        });
      } else if (evt.type === 'pin_regenerated') {
        setBanner({
          type: 'info',
          message: t('safety.handshake.employerPinRefreshedToast', {
            job: evt.jobTitle || 'Shift',
            defaultValue: `A fresh shift PIN was generated for ${evt.jobTitle || 'your shift'}.`,
          }),
        });
      }
    };
    socket.on('shift_handshake_updated', handleHandshakeEvent);
    return () => {
      socket.off('shift_handshake_updated', handleHandshakeEvent);
    };
  }, [socket, t]);

  useEffect(() => {
    if (activeTab !== 'readyToday' && activeTab !== 'overview') return undefined;
    if (lastWorkerAvailabilityAt < 0) return undefined;
    let cancelled = false;
    const loadReadyWorkers = async () => {
      try {
        const params = {
          availableOnly: readyAvailableOnly ? 'true' : 'false',
        };
        if (readyTradeSearch.trim()) params.trade = readyTradeSearch.trim();
        if (readyCityFilter.trim()) {
          const cleaned = readyCityFilter.trim();
          if (/^\d{4,6}$/.test(cleaned)) {
            params.pincode = cleaned;
          } else {
            params.city = cleaned;
          }
        }
        if (readyTrackFilter !== 'all') params.track = readyTrackFilter;
        if (readyCategoryGroup !== 'all') params.categoryGroup = readyCategoryGroup;
        if (readyWorkFormat !== 'all') params.workFormat = readyWorkFormat;
        if (readyDaytimeOnly) params.preferredShiftTime = 'daytime_only';
        if (readyGenderFilter !== 'all') params.gender = readyGenderFilter;
        if (readyBestMatch) params.sort = 'best_match';
        const res = await API.get('/workers/nearby', { params });
        if (!cancelled && res.data?.success) {
          setReadyWorkers(res.data.data || []);
        }
      } catch (err) {
        console.error('FetchReadyWorkers Error:', err);
      } finally {
        if (!cancelled) setLoadingReadyWorkers(false);
      }
    };
    loadReadyWorkers();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    readyTradeSearch,
    readyCityFilter,
    readyAvailableOnly,
    readyTrackFilter,
    readyCategoryGroup,
    readyWorkFormat,
    readyDaytimeOnly,
    readyGenderFilter,
    readyBestMatch,
    lastWorkerAvailabilityAt,
  ]);

  const handleToggleEndorseTag = (key) => {
    setEndorseTags((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmitWorkerEndorsement = async () => {
    if (!endorseWorkerTarget || endorseTags.length === 0 || submittingEndorse) return;
    setSubmittingEndorse(true);
    try {
      const res = await API.post(`/workers/${endorseWorkerTarget._id}/endorse`, {
        tags: endorseTags,
      });
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message });
        setEndorseWorkerTarget(null);
        fetchReadyWorkers();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to record endorsement.',
      });
    } finally {
      setSubmittingEndorse(false);
    }
  };

  const handleEndorseStudent = async (studentId) => {
    setEndorsingStudentId(studentId);
    try {
      const res = await API.post(`/students/${studentId}/endorse`);
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message });
        fetchStudents();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to endorse student.',
      });
    } finally {
      setEndorsingStudentId(null);
    }
  };

  const getStudentWhatsAppUrl = (phone, name) => {
    if (!phone) return '#';
    let clean = phone.replace(/\D/g, '');
    if (clean.length === 10) clean = `91${clean}`;
    const text = encodeURIComponent(
      `Hello ${name || 'there'}! We reviewed your profile and projects on the JobMatch Student Arena. We'd love to connect regarding opportunities with our team.`
    );
    return `https://wa.me/${clean}?text=${text}`;
  };

  // -------------------------------------------------------------------------
  // Nominatim Geocoding Handler
  // -------------------------------------------------------------------------
  const handleGeocode = async () => {
    if (!cityQuery.trim()) {
      setGeoError('Please enter a city or area.');
      return;
    }

    setGeoLoading(true);
    setGeoError('');
    setLocation(null);
    setLocationName('');

    try {
      const res = await axios.get(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(
          cityQuery.trim()
        )}&limit=1`,
        {
          headers: {
            'User-Agent': 'JobMatchPortal/1.0',
          },
        }
      );

      if (!res.data || res.data.length === 0) {
        setGeoError('Location not found. Try a more specific city or area name.');
        return;
      }

      const place = res.data[0];
      const lon = parseFloat(place.lon);
      const lat = parseFloat(place.lat);
      const addr = place.address || {};

      setLocation({
        type: 'Point',
        coordinates: [lon, lat],
      });
      setLocationName(place.display_name);
      setJobCity(addr.city || addr.town || addr.suburb || addr.state_district || cityQuery.trim());
      setJobPincode(addr.postcode || '');
    } catch {
      setGeoError('Failed to geocode location. Check your internet connection.');
    } finally {
      setGeoLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Form Submit: Create Job
  // -------------------------------------------------------------------------
  const handleCreateJob = async (e) => {
    e.preventDefault();

    if (!requiredSkill.trim()) {
      setBanner({ type: 'error', message: 'Required skill is mandatory.' });
      return;
    }
    if (!dailyWage || Number(dailyWage) <= 0) {
      setBanner({ type: 'error', message: 'Please provide a valid daily wage.' });
      return;
    }
    if (workMode !== 'remote' && (!location || !location.coordinates)) {
      setBanner({ type: 'error', message: 'Please locate the job location using the search tool.' });
      return;
    }

    setSubmittingJob(true);
    try {
      const effectiveLocation =
        workMode === 'remote' && (!location || !location.coordinates)
          ? { type: 'Point', coordinates: [0, 0] }
          : location;

      const payload = {
        title: title.trim(),
        requiredSkill: requiredSkill.trim(),
        dailyWage: Number(dailyWage),
        description: description.trim(),
        location: effectiveLocation,
        city: jobCity || cityQuery.trim() || (workMode === 'remote' ? 'Remote' : ''),
        pincode: jobPincode,
        locationName: locationName || (workMode === 'remote' ? 'Remote' : ''),
        exactAddress: workMode === 'remote' ? '' : exactAddress.trim(),
        workersNeeded: Math.max(1, Math.min(50, Number(workersNeeded) || 1)),
        jobType,
        isUrgent,
        allowDirectCall,
        contactPhone: allowDirectCall ? contactPhone.trim() : '',
        payoutFrequency,
        shiftTiming,
        categoryGroup: jobType === 'local' ? categoryGroup || inferCategoryGroup(requiredSkill) : inferCategoryGroup(requiredSkill),
        workFormat,
        workMode,
        careerRestartFriendly: Boolean(careerRestartFriendly),
        payUnit,
        timeSlot: timeSlot.trim(),
        isInHomeJob: Boolean(isInHomeJob),
        comfortPreference: canUseComfortPreference(categoryGroup, isInHomeJob, jobType)
          ? comfortPreference
          : 'open_to_all',
        pairFriendly: Boolean(pairFriendly),
        perks,
      };

      const res = await API.post('/jobs', payload);
      if (res.data?.success) {
        setBanner({ type: 'success', message: 'Job post published successfully!' });
        // Reset form
        setJobType('local');
        setTitle('');
        setRequiredSkill('');
        setDailyWage('');
        setDescription('');
        setWorkersNeeded(1);
        setPayoutFrequency('same_day_upi_cash');
        setShiftTiming('full_day');
        setCategoryGroup('home_kitchen');
        setWorkFormat('one_time');
        setWorkMode('on_site');
        setCareerRestartFriendly(false);
        setPayUnit('per_day');
        setTimeSlot('');
        setIsInHomeJob(false);
        setComfortPreference('open_to_all');
        setPairFriendly(false);
        setPerks([]);
        setIsUrgent(false);
        setAllowDirectCall(false);
        setContactPhone(user?.phone || '');
        setCityQuery('');
        setLocation(null);
        setLocationName('');
        setExactAddress('');
        // Refresh job list
        fetchMyJobs();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to post job.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setSubmittingJob(false);
    }
  };

  // -------------------------------------------------------------------------
  // API: Re-Post Job (Duplicate Shift)
  // -------------------------------------------------------------------------
  const handleRepostJob = async (jobId) => {
    setRepostingJobId(jobId);
    try {
      const res = await API.post(`/jobs/${jobId}/repost`);
      if (res.data?.success) {
        setBanner({
          type: 'success',
          message: 'Shift duplicated & published as a fresh open listing!',
        });
        fetchMyJobs();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to repost job.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setRepostingJobId(null);
    }
  };

  // -------------------------------------------------------------------------
  // API: Update Job Status (open / filled / closed / cancelled)
  // -------------------------------------------------------------------------
  const handleStatusChange = async (jobId, newStatus) => {
    try {
      const res = await API.patch(`/jobs/${jobId}/status`, { status: newStatus });
      if (res.data?.success) {
        setMyJobs((prev) =>
          prev.map((job) => (job._id === jobId ? { ...job, status: newStatus } : job))
        );
        setBanner({
          type: 'success',
          message: `Job marked as ${newStatus}.`,
        });
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update job status.';
      setBanner({ type: 'error', message: msg });
    }
  };

  // -------------------------------------------------------------------------
  // API: Accept / Reject Worker Application (Auto-Closes when filled)
  // -------------------------------------------------------------------------
  const handleApplicationStatus = async (appId, newStatus) => {
    setUpdatingAppId(appId);
    try {
      const res = await API.patch(`/applications/${appId}/status`, { status: newStatus });
      if (res.data?.success) {
        setApplications((prev) =>
          prev.map((app) => (app._id === appId ? { ...app, status: newStatus } : app))
        );
        setBanner({
          type: 'success',
          message: res.data.message || `Application ${newStatus === 'accepted' ? 'Accepted' : 'Rejected'}!`,
        });
        // Refresh jobs to reflect updated hiredCount & potential auto-close
        fetchMyJobs();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update application.';
      setBanner({ type: 'error', message: msg });
    } finally {
      setUpdatingAppId(null);
    }
  };

  // API: Offer Decision (Accept / Counter-Offer / Decline)
  // -------------------------------------------------------------------------
  const handleOfferDecision = async (appId, body) => {
    setUpdatingAppId(appId);
    try {
      const res = await API.patch(`/applications/${appId}/offer-decision`, body);
      if (res.data?.success) {
        const action = body?.action;
        const msg =
          action === 'counter'
            ? t('offer.counterSentMsg', 'Counter-offer sent to applicant!')
            : action === 'accept'
              ? res.data.message || t('offer.offerAcceptedMsg', 'Offer accepted and terms locked!')
              : t('offer.offerDeclinedMsg', 'Offer declined.');
        setBanner({ type: 'success', message: msg });
        fetchApplications();
        if (action === 'accept') {
          fetchMyJobs();
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('offer.actionFailedErr', 'Could not process offer update.');
      setBanner({ type: 'error', message: msg });
      if (body?.action === 'counter') {
        throw err;
      }
    } finally {
      setUpdatingAppId(null);
    }
  };

  // -------------------------------------------------------------------------
  // Mutual Shift Completion & Worker Rating Handlers
  // -------------------------------------------------------------------------
  const handleCompleteShift = async (app) => {
    const jobId = app.job?._id || app.job;
    setCompletingAppId(app._id);
    try {
      const res = await API.patch(`/jobs/${jobId}/applications/${app._id}/complete`);
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message || 'Shift marked completed!' });
        fetchApplications();
        fetchReadyWorkers();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to mark shift completed.' });
    } finally {
      setCompletingAppId(null);
    }
  };

  const handlePipelineStage = async (appId, stage) => {
    setUpdatingPipelineId(appId);
    try {
      const res = await API.patch(`/applications/${appId}/pipeline`, { stage });
      if (res.data?.success && res.data?.data) {
        setApplications((prev) =>
          prev.map((a) => (String(a._id) === String(appId) ? { ...a, ...res.data.data } : a))
        );
        setBanner({
          type: 'success',
          message: res.data.message || t('pipeline.updatedToast', 'Pipeline stage updated!'),
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || t('pipeline.updateError', 'Failed to update pipeline.'),
      });
    } finally {
      setUpdatingPipelineId(null);
    }
  };

  const handleSubmitWorkerRating = async (payload) => {
    if (!ratingWorkerApp) return;
    const jobId = ratingWorkerApp.job?._id || ratingWorkerApp.job;
    const res = await API.post(`/jobs/${jobId}/applications/${ratingWorkerApp._id}/rate-worker`, payload);
    if (res.data?.success) {
      setBanner({ type: 'success', message: 'Worker rating submitted!' });
      fetchApplications();
      fetchReadyWorkers();
    }
  };

  const isEmployerProfileIncomplete = !user?.employerProfile?.companyName;
  const pendingApps = applications.filter((a) => a.status === 'pending').length;
  const employerTabs = [
    {
      id: 'overview',
      label: t('common.overview', 'Overview'),
      labelKey: 'common.overview',
      icon: LayoutGrid,
    },
    {
      id: 'liveRadar',
      label: t('employer.liveRadarTab', 'Hire Today / Live Radar'),
      labelKey: 'employer.liveRadarTab',
      icon: Radio,
      liveDot: true,
    },
    {
      id: 'readyToday',
      label: t('employer.readyTodayTab', 'Ready Today'),
      labelKey: 'employer.readyTodayTab',
      icon: Zap,
      liveDot: true,
    },
    {
      id: 'jobs',
      label: t('employer.postListingsTab', 'Post & Listings'),
      labelKey: 'employer.postListingsTab',
      icon: Briefcase,
      badge: myJobs.length,
    },
    {
      id: 'applications',
      label: t('employer.applicationsTab', 'Applications'),
      labelKey: 'employer.applicationsTab',
      icon: Users,
      badge: pendingApps > 0 ? pendingApps : applications.length,
    },
    {
      id: 'students',
      label: t('employer.talentArenaTab', 'Talent Arena'),
      labelKey: 'employer.talentArenaTab',
      icon: GraduationCap,
      badge: students.length,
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
    {
      id: 'profile',
      label: t('profile.myProfile', 'My Profile'),
      labelKey: 'profile.myProfile',
      icon: UserIcon,
    },
  ];

  const employerPrimaryAction = (
    <button
      type="button"
      onClick={() => setActiveTab('jobs')}
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold px-3.5 py-2 shadow-xs transition"
    >
      <PlusCircle className="h-3.5 w-3.5" />
      <span>{t('employer.postNewShiftBtn', '+ Post New Shift')}</span>
    </button>
  );

  return (
    <SidebarLayout
      tabs={employerTabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={studentSearch}
      onSearchChange={setStudentSearch}
      searchPlaceholder={t('employer.searchHeaderPlaceholder', 'Search workers, skills, shifts...')}
      primaryAction={employerPrimaryAction}
    >
      <div className="space-y-6">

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
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            )}
            <p className="text-sm font-medium leading-snug">{banner.message}</p>
          </div>
        )}

        {myDisputes.some((d) => d.status === 'open') && activeTab !== 'notifications' && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span className="text-xs sm:text-sm font-bold">
                {t('dispute.panelTitle', 'Payment Disputes')} ·{' '}
                {t('dispute.openCountBadge', {
                  count: myDisputes.filter((d) => d.status === 'open').length,
                  defaultValue: `${myDisputes.filter((d) => d.status === 'open').length} Pending`,
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                requestDisputesSubTab();
                setActiveTab('notifications');
              }}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition"
            >
              {t('dispute.submitProofBtn', 'Submit Payment Proof')}
            </button>
          </div>
        )}

        {/* Real-Time Urgent Shift Accepted Notifications */}
        {acceptedShiftAlerts.length > 0 && (
          <div className="space-y-2">
            {acceptedShiftAlerts.map((item) => {
              const acceptedContact = normalizeIndianPhone(item.worker?.phone);
              return (
                <div
                  key={item.shiftId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-extrabold text-emerald-950">
                        {t('workerEco.acceptedShiftBanner', { name: item.worker?.name || t('sidebar.roleWorker', 'Worker'), defaultValue: `Urgent Shift Accepted by ${item.worker?.name || 'Worker'}!` })}
                      </p>
                      <p className="text-xs text-emerald-800">
                        {item.title} ({item.tradeCategory}) • ₹{Number(item.payAmount || 0).toLocaleString('en-IN')}/{item.payType}
                        {item.worker?.phone ? ` • ${t('workerEco.phoneInline', { phone: item.worker.phone, defaultValue: `Phone: ${item.worker.phone}` })}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {acceptedContact.valid && (
                      <a
                        href={acceptedContact.telHref}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {t('instantHire.callNow', 'Call Now')}
                      </a>
                    )}
                    {item.worker?._id && (
                      <button
                        type="button"
                        onClick={() => handleStartChat(item.worker._id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        {t('common.chat', 'Chat')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dismissAcceptedShiftAlert?.(item.shiftId)}
                      className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                      aria-label={t('notifications.toasts.dismiss', 'Dismiss notification')}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Clean Executive Page Header Row (Overview only) */}
        {activeTab === 'overview' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <UserAvatar
                src={user?.avatarUrl}
                name={user?.employerProfile?.companyName || user?.name}
                size="lg"
                className="mt-0.5 shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-xl sm:text-[22px] font-extrabold text-slate-900 tracking-tight leading-tight">
                  {t('overview.welcomeBack', {
                    name: toTitleCase(user?.employerProfile?.companyName) || getPublicDisplayName(user, t('sidebar.roleEmployer', 'Employer')),
                    defaultValue: `Welcome back, ${toTitleCase(user?.employerProfile?.companyName) || getPublicDisplayName(user, 'Employer')}`,
                  })}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('employer.manageOrgSub', 'Manage your multi-worker job postings and coordinate directly with local applicants')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {t('overview.activeShiftsCount', { count: myJobs.filter((j) => j.status === 'open').length, defaultValue: `${myJobs.filter((j) => j.status === 'open').length} Active Shifts` })}
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {t('overview.applicantsCount', { count: applications.length, defaultValue: `${applications.length} Applicants` })}
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {t('overview.verifiedStudentDevsCount', { count: students.length, defaultValue: `${students.length} Verified Student Devs` })}
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {user?.followersCount ?? (user?.followers?.length || 0)} {t('social.followers', 'Followers')} • {user?.followingCount ?? (user?.following?.length || 0)} {t('social.following', 'Following')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex min-h-[42px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-500" />
                <span>{t('profile.myProfile', 'My Profile')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Complete Your Profile Prompt Banner */}
        {isEmployerProfileIncomplete && activeTab !== 'profile' && (
          <div className="bg-white border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  {t('profile.completeProfileTitle', 'Complete Your Profile')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('profile.completeProfileEmployerDesc', 'Add your company details and workplace location to build trust with local applicants.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="shrink-0 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3.5 py-2 text-xs font-semibold transition"
            >
              {t('profile.setupProfileBtn', 'Set Up Profile →')}
            </button>
          </div>
        )}

        {/* TAB: OVERVIEW (12-Column Executive Bento / Spend Analytics) */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 w-fit max-w-full shadow-2xs">
              <button
                type="button"
                onClick={() => setOverviewView('summary')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${overviewView === 'summary'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span>{t('common.overview', 'Overview')}</span>
              </button>
              <button
                type="button"
                onClick={() => setOverviewView('analytics')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${overviewView === 'analytics'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                <span>{t('analytics.spendTab', 'Spend & Analytics')}</span>
              </button>
            </div>

            {overviewView === 'analytics' ? (
              <AnalyticsPanel role="employer" />
            ) : (
              <EmployerOverview
                user={user}
                myJobs={myJobs}
                applications={applications}
                readyWorkers={readyWorkers}
                students={students}
                onSwitchTab={setActiveTab}
              />
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 1: Post a Job & My Listings */}
        {/* ==================================================================== */}
        {activeTab === 'jobs' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Post a Job Form (5 cols on lg) */}
            <div className="lg:col-span-5">
              <div className="glass-card sticky top-20 p-6">
                <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100">
                  <PlusCircle className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-gray-900">{t('employer.postNewJobTitle', 'Post a New Job')}</h2>
                </div>

                <form onSubmit={handleCreateJob} className="mt-5 space-y-4">
                  {/* 2-Option Job Track Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">
                      Job Category Track *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setJobType('local')}
                        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition border ${jobType === 'local'
                          ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs'
                          : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                          }`}
                      >
                        <Hammer className="h-4 w-4 text-amber-600" />
                        Local / Daily-Wage
                      </button>
                      <button
                        type="button"
                        onClick={() => setJobType('skilled')}
                        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition border ${jobType === 'skilled'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs'
                          : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                          }`}
                      >
                        <Laptop className="h-4 w-4 text-indigo-600" />
                        Skilled / Technical
                      </button>
                    </div>
                  </div>

                  {/* Quick-Pick Inclusive Categories or Technical Roles */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                        {jobType === 'local'
                          ? t('inclusive.labels.categoryGroup', 'Work Category')
                          : 'Quick-Pick Technical Roles'}
                      </span>
                    </div>
                    {jobType === 'local' ? (
                      <div className="space-y-2">
                        <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1 scrollbar-none min-w-0">
                          {CATEGORY_GROUPS.map((grp) => (
                            <button
                              key={grp.id}
                              type="button"
                              onClick={() => setCategoryGroup(grp.id)}
                              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold border transition whitespace-nowrap ${categoryGroup === grp.id
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                              {t(grp.labelKey, grp.fallbackLabel)}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5 p-2 border border-gray-100 rounded-xl bg-gray-50/70">
                          {(CATEGORY_GROUPS.find((g) => g.id === categoryGroup)?.trades || []).map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                setRequiredSkill(chip);
                                if (!title.trim()) {
                                  setTitle(t(`trades.${chip}`, chip));
                                }
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition border ${requiredSkill === chip
                                ? 'bg-amber-100 border-amber-300 text-amber-900'
                                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
                                }`}
                            >
                              {t(`trades.${chip}`, chip)}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 border border-gray-100 rounded-xl bg-gray-50/70">
                        {[
                          'Web Designing',
                          'Data Analytics',
                          'Tally Course',
                          'Excel Course (Advanced Excel)',
                          'Digital Marketing Course',
                          'Data Science',
                          'Graphic Designing',
                          'Cybersecurity',
                          'Financial Modelling Course',
                        ].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              setRequiredSkill(chip);
                              if (!title.trim()) {
                                setTitle(`${chip} Needed`);
                              }
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition border ${requiredSkill === chip
                              ? 'bg-indigo-100 border-indigo-300 text-indigo-900'
                              : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
                              }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Job Title / Role */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Job Title (Optional)
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t('employer.jobTitlePlaceholder', 'e.g. Residential Wiring, Wall Painter')}
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  {/* Required Skill */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Required Skill *
                    </label>
                    <input
                      type="text"
                      value={requiredSkill}
                      onChange={(e) => {
                        setRequiredSkill(e.target.value);
                        const inferred = inferCategoryGroup(e.target.value);
                        if (inferred !== 'other') setCategoryGroup(inferred);
                      }}
                      placeholder={t('inclusive.labels.customTradePlaceholder', 'Or enter custom role (e.g. Receptionist, Baker)...')}
                      required
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  {/* Work Mode + Work Format + Pay Unit */}
                  <div className="space-y-3 rounded-2xl border border-slate-200/85 bg-slate-50/60 p-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('workMode.label', 'Work Mode')}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        {WORK_MODE_OPTIONS.map((modeOpt) => {
                          const active = workMode === modeOpt.value;
                          return (
                            <button
                              key={modeOpt.value}
                              type="button"
                              onClick={() => setWorkMode(modeOpt.value)}
                              className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition flex items-center justify-center gap-1.5 ${active
                                ? modeOpt.value === 'remote'
                                  ? 'bg-indigo-50 border-indigo-600 text-indigo-800 shadow-2xs'
                                  : 'bg-emerald-50 border-[#16A34A] text-[#15803D] shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                              {modeOpt.value === 'remote' ? (
                                <Laptop className="h-3.5 w-3.5 shrink-0" />
                              ) : modeOpt.value === 'home_based' ? (
                                <Home className="h-3.5 w-3.5 shrink-0" />
                              ) : null}
                              <span className="truncate">{t(modeOpt.labelKey, modeOpt.fallback)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('inclusive.labels.workFormat', 'Work Format')}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        {WORK_FORMAT_OPTIONS.map((fmt) => (
                          <button
                            key={fmt.key}
                            type="button"
                            onClick={() => {
                              setWorkFormat(fmt.key);
                              if (fmt.key === 'monthly_recurring' && payUnit === 'per_day') {
                                setPayUnit('per_month');
                                setPayoutFrequency('monthly');
                              }
                            }}
                            className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${workFormat === fmt.key
                              ? 'bg-emerald-50 border-[#16A34A] text-[#15803D] shadow-2xs'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                          >
                            {t(fmt.labelKey, fmt.fallback)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('inclusive.labels.payUnit', 'Pay Unit')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {PAY_UNIT_OPTIONS.map((u) => (
                          <button
                            key={u.key}
                            type="button"
                            onClick={() => setPayUnit(u.key)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${payUnit === u.key
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                          >
                            {t(u.labelKey, u.fallback)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('inclusive.labels.timeSlot', 'Shift Timing Slot (Optional)')}
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {TIME_SLOT_PRESETS.map((slot) => {
                          const label = t(slot.labelKey, slot.fallback);
                          return (
                            <button
                              key={slot.key}
                              type="button"
                              onClick={() => setTimeSlot(timeSlot === label ? '' : label)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${timeSlot === label
                                ? 'bg-sky-50 border-sky-400 text-sky-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        maxLength={100}
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        placeholder={t('inclusive.slots.customSlotPlaceholder', 'e.g. 7:00 AM - 9:00 AM or Daytime (9 AM - 5 PM)')}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600"
                      />
                    </div>

                    {/* Optional In-Home Comfort Preference */}
                    <div className="pt-2.5 border-t border-slate-200/70 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-gray-700">
                          {t('inclusive.comfort.title', 'In-Home Comfort Preference (Optional)')}
                        </span>
                        {jobType !== 'skilled' && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isInHomeJob}
                              onChange={(e) => setIsInHomeJob(e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>{t('inclusive.comfort.inHomeToggle', 'In-Home / Household Work')}</span>
                          </label>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {COMFORT_PREFERENCE_OPTIONS.map((opt) => {
                          const comfortAllowed = canUseComfortPreference(categoryGroup, isInHomeJob, jobType);
                          const disabled = opt.key !== 'open_to_all' && !comfortAllowed;
                          const activeVal = comfortAllowed ? comfortPreference : 'open_to_all';
                          const active = activeVal === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={disabled}
                              onClick={() => setComfortPreference(opt.key)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                } disabled:opacity-45 disabled:cursor-not-allowed`}
                            >
                              {t(opt.labelKey, opt.fallback)}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {canUseComfortPreference(categoryGroup, isInHomeJob, jobType)
                          ? t('inclusive.comfort.helperNote', 'All jobs welcome everyone by default. Use comfort preference only for personal or in-home care roles.')
                          : t('inclusive.comfort.restrictedNote', 'Available for Home & Kitchen, Care & Support, Personal Services, or when In-Home Work is enabled.')}
                      </p>
                    </div>
                  </div>

                  {/* Grid for Daily Wage & Headcount */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* Daily Wage */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Daily Wage (₹/day) *
                      </label>
                      <div className="relative">
                        <IndianRupee className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                          type="number"
                          min="100"
                          step="50"
                          value={dailyWage}
                          onChange={(e) => setDailyWage(e.target.value)}
                          placeholder="e.g. 800"
                          required
                          className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>

                    {/* Workers Needed (Headcount) */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Workers Needed *
                      </label>
                      <div className="relative">
                        <Users className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={workersNeeded}
                          onChange={(e) => {
                            const nextCount = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                            setWorkersNeeded(nextCount);
                            if (nextCount >= 2) setPairFriendly(true);
                          }}
                          required
                          className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Compensation, Shift Timing & Perks Clarity */}
                  <div className="rounded-2xl border border-slate-200/85 bg-slate-50/70 p-3.5 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        {t('shiftPerks.sectionTitle', 'Compensation & Shift Perks')}
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#15803D]">
                        {t('shiftPerks.same_day_upi_cash', 'Same-Day UPI / Cash')}
                      </span>
                    </div>

                    {/* Payout Frequency (3 Segmented Buttons) */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('shiftPerks.payoutFrequency', 'Payout Frequency')}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {PAYOUT_OPTIONS.map((opt) => {
                          const OptIcon = opt.icon;
                          const active = payoutFrequency === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setPayoutFrequency(opt.key)}
                              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition select-none ${active
                                ? 'bg-emerald-50 border-[#16A34A] text-[#15803D] font-semibold shadow-2xs'
                                : 'bg-white border-slate-200/85 text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                                }`}
                            >
                              <OptIcon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#16A34A]' : 'text-slate-400'}`} />
                              <span className="truncate">{t(`shiftPerks.${opt.key}`, opt.defaultLabel)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Shift Timing Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('shiftPerks.shiftTiming', 'Shift Timing')}
                      </label>
                      <CustomSelect
                        value={shiftTiming}
                        onChange={(val) => setShiftTiming(val)}
                        options={SHIFT_TIMING_OPTIONS.map((opt) => ({
                          value: opt.key,
                          label: t(`shiftPerks.${opt.key}`, opt.defaultLabel),
                        }))}
                        icon={getShiftTimingIcon(shiftTiming)}
                        size="md"
                      />
                    </div>

                    {/* Included Perks Multi-Select Chips */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        {t('shiftPerks.includedPerks', 'Included Perks')}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {PERK_ITEMS.map((perk) => {
                          const ItemPerkIcon = perk.icon;
                          const isSelected = perks.includes(perk.key);
                          return (
                            <button
                              key={perk.key}
                              type="button"
                              onClick={() => togglePerk(perk.key)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition select-none ${isSelected
                                ? 'bg-emerald-50 border-[#16A34A] text-[#15803D] font-semibold shadow-2xs'
                                : 'bg-white border-slate-200/85 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50/40 font-medium'
                                }`}
                            >
                              <ItemPerkIcon className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#16A34A]' : 'text-slate-400'}`} />
                              <span>{t(`shiftPerks.${perk.key}`, perk.defaultLabel)}</span>
                              {isSelected && <Check className="h-3 w-3 text-[#16A34A] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Job Description */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-gray-700">
                        Work Description
                      </label>
                      <VoiceMicButton
                        append
                        showLabel
                        onTranscript={(spoken) =>
                          setDescription((prev) => appendSpokenText(prev, spoken, 2000))
                        }
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t('employer.descriptionPlaceholder', 'Specify project scope, timings, or tools needed...')}
                      className="w-full rounded-xl border border-gray-300 p-3 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  {/* Location Search (Nominatim Geocoding) */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Job Location (City / Area) *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cityQuery}
                        onChange={(e) => {
                          setCityQuery(e.target.value);
                          setGeoError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleGeocode();
                          }
                        }}
                        placeholder={t('employer.locationPlaceholder', 'e.g. Indiranagar, Bengaluru')}
                        className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="button"
                        onClick={handleGeocode}
                        disabled={geoLoading}
                        className="flex items-center gap-1.5 rounded-xl bg-gray-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-gray-700 disabled:opacity-60"
                      >
                        {geoLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Search className="h-3.5 w-3.5" />
                        )}
                        Locate
                      </button>
                    </div>

                    {geoError && (
                      <p className="mt-1.5 text-xs text-rose-600">{geoError}</p>
                    )}

                    {location && locationName && (
                      <div className="mt-2 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                        <div>
                          <span className="font-semibold">{t('employer.matchedLocationLabel', 'Matched Location:')}</span>
                          <p className="text-emerald-700 line-clamp-2 mt-0.5">{locationName}</p>
                        </div>
                      </div>
                    )}

                    <div className="mt-3">
                      {workMode === 'remote' ? (
                        <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-800">
                          <Laptop className="h-4 w-4 shrink-0 text-indigo-600" />
                          <span>{t('workMode.remoteNoAddressNote', 'Remote role — no physical visit required')}</span>
                        </div>
                      ) : (
                        <>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            {t('safety.exactAddressLabel', 'Exact Address (Hidden until hired)')}
                          </label>
                          <input
                            type="text"
                            maxLength={300}
                            value={exactAddress}
                            onChange={(e) => setExactAddress(e.target.value)}
                            placeholder={t('safety.exactAddressPlaceholder', 'Flat no., building name, gate/landmark (optional)')}
                            className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                          <p className="mt-1 text-[11px] text-slate-500">
                            {t('safety.exactAddressHint', 'Only visible to confirmed workers or candidates after you accept them.')}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Instant Daily-Wage Hiring Controls */}
                  <div className="space-y-3 pt-3 border-t border-gray-100">
                    {/* Career Restart Friendly Toggle */}
                    <div
                      onClick={() => setCareerRestartFriendly((prev) => !prev)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition select-none ${careerRestartFriendly
                        ? 'bg-emerald-50/80 border-emerald-300 shadow-2xs'
                        : 'bg-stone-50/70 border-stone-200/80 hover:bg-stone-100/60'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className={`p-1.5 rounded-xl ${careerRestartFriendly ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-500'}`}>
                            <Sparkles className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-gray-900">
                              {t('careerRestart.label', 'Career Restart Friendly')}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {t('careerRestart.helperNote', 'Welcomes applicants returning after a career break')}
                            </p>
                          </div>
                        </div>
                        <div
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${careerRestartFriendly ? 'bg-emerald-600' : 'bg-stone-300'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${careerRestartFriendly ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </div>
                      </div>
                    </div>
                    {/* Pair-Friendly (2 Workers Welcome) Toggle */}
                    <div
                      onClick={() => setPairFriendly((prev) => !prev)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition select-none ${pairFriendly || workersNeeded >= 2 || categoryGroup === 'home_kitchen' || categoryGroup === 'care_support'
                        ? 'bg-teal-50/80 border-teal-300 shadow-2xs'
                        : 'bg-stone-50/70 border-stone-200/80 hover:bg-stone-100/60'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className={`p-1.5 rounded-xl ${pairFriendly ? 'bg-teal-100 text-teal-700' : 'bg-stone-200 text-stone-500'}`}>
                            <Users className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-gray-900">
                              {t('pairWork.toggleLabel', 'Pair-Friendly (2 Workers Welcome)')}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {t('pairWork.toggleHint', 'Let two friends, family members, or co-workers apply and report together.')}
                            </p>
                          </div>
                        </div>
                        <div
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${pairFriendly ? 'bg-teal-600' : 'bg-stone-300'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${pairFriendly ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Urgent Shift Toggle */}
                    <div
                      onClick={() => setIsUrgent((prev) => !prev)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition select-none ${isUrgent
                        ? 'bg-rose-50/90 border-rose-300 shadow-2xs'
                        : 'bg-stone-50/70 border-stone-200/80 hover:bg-stone-100/60'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className={`p-1.5 rounded-xl ${isUrgent ? 'bg-rose-100 text-rose-600' : 'bg-stone-200 text-stone-500'}`}>
                            <Zap className={`h-4 w-4 ${isUrgent ? 'fill-rose-500' : ''}`} />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-gray-900">Urgent • Starts Today</span>
                              {isUrgent && (
                                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-rose-200 text-rose-800">
                                  Priority Feed
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              Pins shift to the top of nearby workers' feeds with urgent status
                            </p>
                          </div>
                        </div>
                        <div
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${isUrgent ? 'bg-rose-500' : 'bg-stone-300'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isUrgent ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Direct Call & WhatsApp Toggle */}
                    <div
                      className={`p-3.5 rounded-2xl border transition ${allowDirectCall
                        ? 'bg-emerald-50/90 border-emerald-300 shadow-2xs'
                        : 'bg-stone-50/70 border-stone-200/80'
                        }`}
                    >
                      <div
                        onClick={() => setAllowDirectCall((prev) => !prev)}
                        className="flex items-center justify-between gap-3 cursor-pointer select-none"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className={`p-1.5 rounded-xl ${allowDirectCall ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-500'}`}>
                            <Phone className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-gray-900">{t('employer.allowDirectCallWhatsApp', 'Allow Direct Call & WhatsApp')}</span>
                              {allowDirectCall && (
                                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-emerald-200 text-emerald-800">
                                  Direct Contact
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              Workers can reach out directly via Phone and WhatsApp
                            </p>
                          </div>
                        </div>
                        <div
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${allowDirectCall ? 'bg-emerald-600' : 'bg-stone-300'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${allowDirectCall ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </div>
                      </div>

                      {allowDirectCall && (
                        <div className="mt-3 pt-2.5 border-t border-emerald-200/70">
                          <label className="block text-[11px] font-semibold text-emerald-900 mb-1">
                            Site Supervisor / Direct Contact Phone (10-Digit)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">+91</span>
                            <input
                              type="tel"
                              maxLength={10}
                              value={contactPhone}
                              onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                              placeholder={t('employer.enter10DigitMobile', 'Enter 10-digit mobile number')}
                              className="w-full rounded-xl border border-emerald-300 bg-white py-2 pl-11 pr-3 text-xs font-semibold text-gray-800 focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submittingJob}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:opacity-60"
                  >
                    {submittingJob ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Publishing Job…
                      </>
                    ) : (
                      'Publish Job Post'
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Right Column: My Job Listings (7 cols on lg) */}
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-gray-900">
                  Your Job Listings ({myJobs.length})
                </h2>
              </div>

              {loadingJobs ? (
                <JobCardGridSkeleton count={3} className="space-y-4" />
              ) : myJobs.length > 0 ? (
                <div className="space-y-4">
                  {myJobs.map((job) => {
                    const isClosed = job.status === 'closed' || job.status === 'filled';
                    const hired = job.hiredCount || 0;
                    const needed = job.workersNeeded || 1;
                    const isHeadcountFull = hired >= needed;

                    return (
                      <div
                        key={job._id}
                        className="glass-card p-5 transition hover:shadow-md"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              {job.jobType === 'skilled' ? (
                                <span className="rounded-lg bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                                  Skilled / Technical
                                </span>
                              ) : (
                                <span className="rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                  Local / Daily-Wage
                                </span>
                              )}
                              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                                {job.requiredSkill}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${job.status === 'open'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isClosed
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-rose-100 text-rose-800'
                                  }`}
                              >
                                {job.status === 'closed' ? 'Closed' : job.status}
                              </span>
                            </div>

                            {job.title && (
                              <h3 className="mt-2 text-base font-bold text-gray-900">{job.title}</h3>
                            )}
                            <p className="mt-1 text-xs text-gray-500 line-clamp-2">{job.description}</p>

                            {/* Payout, Shift Timing & Perks Strip */}
                            {(() => {
                              const payoutKey = job.payoutFrequency || 'same_day_upi_cash';
                              const timingKey = job.shiftTiming || 'full_day';
                              const jobPerks = Array.isArray(job.perks) ? job.perks : [];
                              return (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  {payoutKey === 'same_day_upi_cash' ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200/85 px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                                      <Wallet className="h-3 w-3 text-[#16A34A]" />
                                      {t('shiftPerks.same_day_upi_cash', 'Same-Day UPI / Cash')}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200/85 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                      <Calendar className="h-3 w-3 text-slate-500" />
                                      {t(`shiftPerks.${payoutKey}`, payoutKey === 'weekly' ? 'Weekly Payout' : 'Monthly Salary')}
                                    </span>
                                  )}

                                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50/90 border border-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                    <ShiftTimingIcon timingKey={timingKey} className="h-3 w-3 text-amber-600" />
                                    {t(`shiftPerks.${timingKey}`, 'Full-Day Shift')}
                                  </span>

                                  {jobPerks.map((perkKey) => (
                                    <span
                                      key={perkKey}
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200/85 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                                    >
                                      <PerkIcon perkKey={perkKey} className="h-3 w-3 text-slate-500" />
                                      {t(`shiftPerks.${perkKey}`, perkKey)}
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}

                            {/* Headcount progress */}
                            <div className="mt-3 flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                                <Users className="h-3.5 w-3.5 text-stone-500" />
                                {hired} / {needed} Hired
                              </span>
                              {isHeadcountFull && (
                                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                  Headcount Full
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 font-bold text-emerald-700 text-lg sm:text-right shrink-0">
                            <IndianRupee className="h-4 w-4" />
                            <span>{job.dailyWage?.toLocaleString('en-IN')}</span>
                            <span className="text-xs text-gray-500 font-normal">
                              {t(`offer.shortUnits.${job.payUnit || 'per_day'}`, '/day')}
                            </span>
                          </div>
                        </div>

                        {/* Meta info & Status Toggle & Re-post Action */}
                        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-1 text-xs text-gray-400">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Posted {new Date(job.createdAt).toLocaleDateString()}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Quick Re-Post Button */}
                            <button
                              onClick={() => handleRepostJob(job._id)}
                              disabled={repostingJobId === job._id}
                              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 active:scale-95 disabled:opacity-60"
                              title={t('employer.repostTooltip', 'Duplicate shift as a fresh open listing')}
                            >
                              {repostingJobId === job._id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5" />
                              )}
                              Post Again
                            </button>

                            {/* Status Toggle Controls */}
                            <div className="flex items-center gap-1.5 w-36">
                              <CustomSelect
                                value={job.status}
                                onChange={(val) => handleStatusChange(job._id, val)}
                                options={JOB_STATUS_SELECT_OPTIONS}
                                size="sm"
                                className="w-full"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                  <Briefcase className="h-8 w-8 text-gray-300" />
                  <p className="mt-2 text-sm font-semibold text-gray-700">{t('employer.noJobsPostedYet', 'No jobs posted yet')}</p>
                  <p className="text-xs text-gray-500">{t('employer.noJobsPostedHint', 'Fill in the form on the left to publish your first opening.')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 2: Worker Applications */}
        {/* ==================================================================== */}
        {activeTab === 'applications' && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">
                Incoming Worker Applications ({applications.length})
              </h2>
            </div>

            {loadingApps ? (
              <WorkerCardGridSkeleton count={6} />
            ) : applications.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {applications.map((app) => {
                  const isPending = app.status === 'pending';
                  const isAccepted = app.status === 'accepted';

                  return (
                    <div
                      key={app._id}
                      className="glass-card flex flex-col justify-between p-5 transition hover:shadow-md"
                    >
                      <div>
                        {/* Top Bar: Job Applied & Status */}
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                            {app.job?.title || app.job?.requiredSkill || 'General Job'}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${isAccepted
                              ? 'bg-emerald-100 text-emerald-800'
                              : isPending
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                              }`}
                          >
                            {app.status}
                          </span>
                        </div>

                        {/* Worker Details */}
                        <div className="mt-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              src={app.worker?.avatarUrl}
                              name={app.worker?.name || 'Worker'}
                              size="md"
                            />
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <h3 className="text-base font-bold text-gray-900 truncate">
                                {getPublicDisplayName(app.worker, 'Worker')}
                              </h3>
                              <GenderBadge gender={app.worker?.gender} role={app.worker?.role} />
                              {app.worker?.workerProfile?.isVerifiedWorker && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                                  {t('trustProof.verifiedWorker', 'Verified Worker')}
                                </span>
                              )}
                              {app.worker?.workerProfile?.availableToday !== undefined && (
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${app.worker.workerProfile.availableToday
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-stone-100 text-stone-500'
                                  }`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${app.worker.workerProfile.availableToday ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'
                                    }`} />
                                  {app.worker.workerProfile.availableToday ? 'Available Now' : 'Booked Today'}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Verified Reputation Pill + Tamper-Proof Scorecard Badge */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                            <ScoreTierBadge
                              score={app.performanceScore ?? app.worker?.performanceScore ?? 0}
                              tier={app.performanceTier || app.worker?.performanceTier || 'Rising'}
                              onClick={() => app.worker?._id && setScorecardUserId(app.worker._id)}
                            />
                            {(app.worker?.performanceStats?.reviewCount || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                {t('ratings.badgeLabel', {
                                  rating: Number(app.worker.performanceStats.avgRating || 0).toFixed(1),
                                  count: app.worker.performanceStats.reviewCount,
                                  defaultValue: `★ ${Number(app.worker.performanceStats.avgRating || 0).toFixed(1)} (${app.worker.performanceStats.reviewCount})`,
                                })}
                              </span>
                            )}
                            {(app.worker?.workerProfile?.completedShiftsCount || 0) > 0 ? (
                              <>
                                <span>{app.worker.workerProfile.completedShiftsCount} {t('trustProof.shiftsCompleted', 'Shifts Completed')}</span>
                                {(app.worker?.workerProfile?.totalRatings || 0) > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                                    • <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                    {Number(app.worker.workerProfile.averageRating || 0).toFixed(1)}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-slate-400">{t('trustProof.newWorker', 'New Worker')}</span>
                            )}
                          </div>

                          {/* Work Portfolio Thumbnails */}
                          {app.pairWork?.isPairApplication && (
                            <div className="mt-2.5 rounded-xl border border-teal-200 bg-teal-50/80 px-3 py-2 text-xs text-teal-950 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="inline-flex items-center gap-1.5 font-extrabold text-teal-800">
                                  <Users className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                                  <span>{t('pairWork.employerPairBanner', 'Applying as a Pair (2 Workers)')}</span>
                                </span>
                                {app.pairWork.partnerUserId && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                                    <span>{t('pairWork.verifiedOnJobMatch', 'Verified on JobMatch')}</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-teal-900">
                                {[
                                  app.pairWork.partnerName || app.pairWork.partnerUserId?.name,
                                  app.pairWork.partnerRelation ? `(${app.pairWork.partnerRelation})` : '',
                                  app.pairWork.partnerPhone || '',
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                            </div>
                          )}
                          {app.worker?.workerProfile?.workPhotos?.length > 0 && (
                            <div className="mt-2.5 flex items-center gap-1.5">
                              {app.worker.workerProfile.workPhotos.slice(0, 4).map((photo, idx) => (
                                <button
                                  key={photo._id || idx}
                                  type="button"
                                  onClick={() =>
                                    setLightboxPhoto({
                                      url: photo.url,
                                      caption: photo.caption || `${app.worker?.name}'s Work Photo`,
                                    })
                                  }
                                  className="h-11 w-14 rounded-lg overflow-hidden border border-slate-200 hover:border-[#16A34A] transition shrink-0"
                                >
                                  <img
                                    src={resolveUploadUrl(photo.url)}
                                    alt={photo.caption || 'Work proof'}
                                    onError={handleMediaImgError}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}

                          {/* One-Tap Communication: Phone & WhatsApp */}
                          {(() => {
                            const contact = normalizeIndianPhone(app.worker?.phone);
                            const waUrl = buildWhatsAppUrl(
                              app.worker?.phone,
                              `Hi ${app.worker?.name || ''}, regarding your application for "${app.job?.title || app.job?.requiredSkill || 'our opening'}" on JobMatch, are you available today?`
                            );
                            return (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {contact.valid && (
                                  <a
                                    href={contact.telHref}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-emerald-700 transition shadow-2xs"
                                  >
                                    <Phone className="h-3.5 w-3.5 text-emerald-600" />
                                    Call ({contact.clean10})
                                  </a>
                                )}

                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366]/10 border border-[#25D366]/40 px-2.5 py-1 text-xs font-semibold text-[#128C7E] hover:bg-[#25D366]/20 transition shadow-2xs"
                                    title={t('employer.coordinateWhatsApp', 'Coordinate on WhatsApp')}
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                    WhatsApp
                                  </a>
                                )}

                                {app.worker?._id && (
                                  <button
                                    type="button"
                                    onClick={() => setScorecardUserId(app.worker._id)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-xs font-bold text-[#15803D] transition shadow-2xs"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                                    <span>{t('scorecard.viewScorecard', 'View Scorecard')}</span>
                                  </button>
                                )}

                                {(app.resumeUrl ||
                                  (app.worker?.role === 'student' &&
                                    (app.worker?.resumeUrl ||
                                      app.worker?.studentProfile?.codingProfiles?.resumeUrl))) && (
                                    <a
                                      href={resolveUploadUrl(
                                        app.resumeUrl ||
                                        app.worker?.resumeUrl ||
                                        app.worker?.studentProfile?.codingProfiles?.resumeUrl
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition shadow-2xs"
                                    >
                                      <FileText className="h-3.5 w-3.5 text-rose-600" />
                                      <span>{t('employer.viewResume', 'View Resume')}</span>
                                    </a>
                                  )}

                                {app.worker?._id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleStartChat(app.worker._id)}
                                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:text-[#15803D] transition shadow-2xs"
                                    >
                                      <MessageSquare className="h-3.5 w-3.5 text-[#16A34A]" />
                                      <span>{t('chat.messageUser', 'Message')}</span>
                                    </button>
                                    <FollowButton targetUserId={app.worker._id} size="xs" />
                                  </>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Worker Skills List */}
                        {app.worker?.workerProfile?.skills?.length > 0 && (
                          <div className="mt-3">
                            <span className="text-xs text-gray-400">{t('employer.skillsInlineLabel', 'Skills:')}</span>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {app.worker.workerProfile.skills.map((s, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700"
                                >
                                  {toTitleCase(s)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Cover Note & Applicant Voice Pitch */}
                        {app.coverNote && (
                          <p className="mt-3 rounded-xl bg-gray-50 p-2.5 text-xs text-gray-600 italic">
                            &ldquo;{app.coverNote}&rdquo;
                          </p>
                        )}
                        {app.voiceNoteUrl && (
                          <div className="mt-2.5">
                            <CompactAudioPlayer
                              src={app.voiceNoteUrl}
                              duration={app.voiceNoteDuration}
                              label="Applicant Voice Pitch"
                              variant="compact"
                            />
                          </div>
                        )}

                        <OfferSummaryBlock application={app} viewerRole="employer" />
                        <ApplicationPipelineStepper
                          pipelineStage={app.pipelineStage}
                          status={app.status}
                          interviewDetails={app.interviewDetails}
                          className="mt-3"
                        />
                      </div>

                      {/* Bottom Action Buttons */}
                      <div className="mt-5 pt-3 border-t border-gray-100">
                        {isPending ? (
                          <div className="space-y-2.5">
                            {/* Pipeline Action Chips (Shortlist -> Interview -> Offer) */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {app.pipelineStage !== 'shortlisted' && (
                                <button
                                  type="button"
                                  disabled={updatingPipelineId === app._id}
                                  onClick={() => handlePipelineStage(app._id, 'shortlisted')}
                                  className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                  <span>{t('pipeline.shortlistBtn', 'Shortlist')}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={updatingPipelineId === app._id}
                                onClick={() => setInterviewModalApp(app)}
                                className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/70 hover:bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800 transition disabled:opacity-50"
                              >
                                <Calendar className="h-3 w-3 shrink-0" />
                                <span>
                                  {app.interviewDetails?.scheduledAt
                                    ? t('pipeline.rescheduleBtn', 'Reschedule Interview')
                                    : t('pipeline.scheduleInterviewBtn', 'Schedule Interview')}
                                </span>
                              </button>
                              {app.pipelineStage !== 'offer_sent' && (
                                <button
                                  type="button"
                                  disabled={updatingPipelineId === app._id}
                                  onClick={() => handlePipelineStage(app._id, 'offer_sent')}
                                  className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-800 transition disabled:opacity-50"
                                >
                                  <Sparkles className="h-3 w-3 shrink-0" />
                                  <span>{t('pipeline.sendOfferStageBtn', 'Move to Offer')}</span>
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (app.negotiation?.hasCustomOffer && app.negotiation?.negotiationStatus !== 'declined') {
                                    handleOfferDecision(app._id, { action: 'accept' });
                                  } else {
                                    handleApplicationStatus(app._id, 'accepted');
                                  }
                                }}
                                disabled={updatingAppId === app._id}
                                className="flex-1 min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700 active:scale-95 disabled:opacity-60"
                              >
                                {updatingAppId === app._id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {app.negotiation?.hasCustomOffer
                                    ? t('offer.acceptOfferAction', 'Accept Offer')
                                    : t('offer.acceptStandardAction', 'Accept')}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCounterOfferApp(app)}
                                disabled={updatingAppId === app._id}
                                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition disabled:opacity-60"
                              >
                                <Handshake className="h-3.5 w-3.5 text-emerald-600" />
                                <span>{t('offer.counterOfferAction', 'Counter-Offer')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (app.negotiation?.hasCustomOffer && app.negotiation?.negotiationStatus === 'pending_employer') {
                                    handleOfferDecision(app._id, { action: 'decline' });
                                  } else {
                                    handleApplicationStatus(app._id, 'rejected');
                                  }
                                }}
                                disabled={updatingAppId === app._id}
                                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2 px-3 text-xs font-semibold text-rose-700 border border-rose-200 transition hover:bg-rose-100 active:scale-95 disabled:opacity-60"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>
                                  {app.negotiation?.hasCustomOffer && app.negotiation?.negotiationStatus === 'pending_employer'
                                    ? t('offer.declineOfferAction', 'Decline')
                                    : t('offer.rejectStandardAction', 'Reject')}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : isAccepted ? (
                          <div className="space-y-2.5">
                            <ShiftHandshakePinCard
                              handshake={app.shiftHandshake}
                              status={app.status}
                            />
                            <button
                              type="button"
                              onClick={() => setCertificateAppId(app._id)}
                              className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 py-1.5 text-xs font-bold text-emerald-800 transition"
                            >
                              <Award className="h-3.5 w-3.5 text-emerald-600" />
                              <span>{t('certificate.viewCertBtn', 'View Certificate')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCompleteShift(app)}
                              disabled={completingAppId === app._id}
                              className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
                            >
                              {completingAppId === app._id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              <span>{t('trustProof.markShiftCompleted', 'Mark Shift Completed')}</span>
                            </button>
                            {app.shiftHandshake?.endPinVerifiedAt && (
                              <button
                                type="button"
                                onClick={() => setCertificateAppId(app._id)}
                                className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 py-1.5 text-xs font-bold text-emerald-800 transition"
                              >
                                <Award className="h-3.5 w-3.5 text-emerald-600" />
                                <span>{t('certificate.viewCertBtn', 'View Certificate')}</span>
                              </button>
                            )}
                            {app.worker?._id &&
                              (givenReviewsByApp[String(app._id)] ? (
                                <div className="flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-1.5 text-xs font-bold text-emerald-800">
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                  <span>
                                    {t('ratings.ratedPill', {
                                      rating: givenReviewsByApp[String(app._id)].rating,
                                      defaultValue: `Rated ★ ${givenReviewsByApp[String(app._id)].rating}`,
                                    })}
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPerfRatingTarget({
                                      revieweeId: app.worker._id,
                                      revieweeName: getPublicDisplayName(app.worker, 'Applicant'),
                                      revieweeRole: app.worker.role || 'worker',
                                      applicationId: app._id,
                                    })
                                  }
                                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 py-1.5 text-xs font-bold text-amber-900 transition"
                                >
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                  <span>{t('ratings.ratePerformanceBtn', 'Rate Performance (★)')}</span>
                                </button>
                              ))}
                          </div>
                        ) : app.status === 'completed' ? (
                          <div className="space-y-2">
                            <ShiftHandshakePinCard
                              handshake={app.shiftHandshake}
                              status={app.status}
                            />
                            <button
                              type="button"
                              onClick={() => setCertificateAppId(app._id)}
                              className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 py-1.5 text-xs font-bold text-emerald-800 transition"
                            >
                              <Award className="h-3.5 w-3.5 text-emerald-600" />
                              <span>{t('certificate.viewCertBtn', 'View Certificate')}</span>
                            </button>
                            {app.employerRating?.ratedAt ? (
                              <div className="flex items-center justify-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{t('trustProof.alreadyRated', 'Rated')} ({app.employerRating.overall} ★)</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setRatingWorkerApp(app)}
                                className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 py-2 text-xs font-bold text-amber-800 transition"
                              >
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                <span>{t('trustProof.rateWorker', 'Rate Worker')} ★</span>
                              </button>
                            )}
                            {app.worker?._id &&
                              (givenReviewsByApp[String(app._id)] ? (
                                <div className="flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-1.5 text-xs font-bold text-emerald-800">
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                  <span>
                                    {t('ratings.ratedPill', {
                                      rating: givenReviewsByApp[String(app._id)].rating,
                                      defaultValue: `Rated ★ ${givenReviewsByApp[String(app._id)].rating}`,
                                    })}
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPerfRatingTarget({
                                      revieweeId: app.worker._id,
                                      revieweeName: getPublicDisplayName(app.worker, 'Applicant'),
                                      revieweeRole: app.worker.role || 'worker',
                                      applicationId: app._id,
                                    })
                                  }
                                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 py-1.5 text-xs font-bold text-amber-900 transition"
                                >
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                  <span>{t('ratings.ratePerformanceBtn', 'Rate Performance (★)')}</span>
                                </button>
                              ))}
                          </div>
                        ) : (
                          <div className="text-center text-xs text-gray-400 font-medium">
                            Application has been {app.status}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <Users className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-700">{t('employer.noApplicationsReceived', 'No applications received yet')}</p>
                <p className="text-xs text-gray-500">
                  When nearby workers apply for your open jobs, their applications will show up here.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB: Hire Today / Live Shift Radar (Real-Time Gig Matching)          */}
        {/* ==================================================================== */}
        {activeTab === 'liveRadar' && (
          <LiveShiftRadarPanel
            onStartChat={handleStartChat}
            onNotify={(type, message) => setBanner({ type, message })}
          />
        )}

        {/* ==================================================================== */}
        {/* TAB: Ready Today Nearby Workers (Instant Daily-Wage Connect)         */}
        {/* ==================================================================== */}
        {activeTab === 'readyToday' && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                    <Zap className="h-4 w-4 fill-emerald-600 text-emerald-600" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Ready Today Workers ({readyWorkers.length})
                  </h2>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Workers who actively flagged themselves free & available today. Contact directly for immediate shifts.
                </p>
              </div>

              {/* Track Switcher Pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All Free Workers' },
                  { id: 'local', label: 'Local Trades' },
                  { id: 'skilled', label: 'Technical' },
                ].map((trk) => (
                  <button
                    key={trk.id}
                    onClick={() => setReadyTrackFilter(trk.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition border ${readyTrackFilter === trk.id
                      ? 'bg-emerald-800 text-white border-emerald-900 shadow-2xs'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    {trk.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Inclusive Category Chips + Work Format & Daytime Only Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
              <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none min-w-0">
                <button
                  type="button"
                  onClick={() => setReadyCategoryGroup('all')}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${readyCategoryGroup === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                    }`}
                >
                  {t('inclusive.groups.allCategories', 'All')}
                </button>
                {CATEGORY_GROUPS.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setReadyCategoryGroup(grp.id)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${readyCategoryGroup === grp.id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                      }`}
                  >
                    {t(grp.labelKey, grp.fallbackLabel)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={readyWorkFormat}
                  onChange={(e) => setReadyWorkFormat(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-emerald-600"
                >
                  <option value="all">{t('inclusive.formats.allFormats', 'All Formats')}</option>
                  {WORK_FORMAT_OPTIONS.map((fmt) => (
                    <option key={fmt.key} value={fmt.key}>
                      {t(fmt.labelKey, fmt.fallback)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setReadyBestMatch((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${readyBestMatch
                      ? 'border-emerald-700 bg-emerald-600 text-white shadow-2xs'
                      : 'border-stone-200 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                >
                  <Sparkles className={`h-3 w-3 ${readyBestMatch ? 'text-white' : 'text-emerald-600'}`} />
                  <span>{t('matchScore.bestMatchSort', 'Best Match')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReadyDaytimeOnly((prev) => !prev)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${readyDaytimeOnly
                    ? 'border-amber-500 bg-amber-50 text-amber-800'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                    }`}
                >
                  {t('inclusive.labels.daytimeOnlyFilter', 'Daytime Only (8 AM–5 PM)')}
                </button>
                <div className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-0.5">
                  {GENDER_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setReadyGenderFilter(opt.key)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${readyGenderFilter === opt.key
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-stone-50'
                        }`}
                    >
                      {t(opt.labelKey, opt.fallback)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Search Bars for Trade & City/Pincode + Available Only toggle */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={readyTradeSearch}
                  onChange={(e) => setReadyTradeSearch(e.target.value)}
                  placeholder={t('employer.filterReadyWorkersPlaceholder', 'Filter by trade, skill or worker name (e.g. Electrician, Plumber)...')}
                  className="w-full rounded-2xl border border-stone-200/80 bg-white py-2.5 pl-10 pr-4 text-xs sm:text-sm text-gray-800 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                />
              </div>
              <div className="md:col-span-3">
                <input
                  type="text"
                  value={readyCityFilter}
                  onChange={(e) => setReadyCityFilter(e.target.value)}
                  placeholder={t('employer.filterCityPincodePlaceholder', 'City or Pincode...')}
                  className="w-full rounded-2xl border border-stone-200/80 bg-white py-2.5 px-3.5 text-xs sm:text-sm text-gray-800 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                />
              </div>
              <div className="md:col-span-3 flex items-center">
                <button
                  type="button"
                  onClick={() => setReadyAvailableOnly((prev) => !prev)}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${readyAvailableOnly
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${readyAvailableOnly ? 'bg-[#16A34A] animate-pulse' : 'bg-slate-400'
                      }`}
                  />
                  {readyAvailableOnly ? 'Available Now Only' : 'All Nearby Workers'}
                </button>
              </div>
            </div>

            {/* Workers Grid */}
            {loadingReadyWorkers ? (
              <WorkerCardGridSkeleton count={6} />
            ) : readyWorkers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {readyWorkers.map((worker) => (
                  <WorkerCard
                    key={worker._id}
                    worker={worker}
                    onMessage={handleStartChat}
                    onEndorse={(w) => {
                      setEndorseWorkerTarget(w);
                      setEndorseTags(['onTime']);
                    }}
                    onPhotoClick={(photo) =>
                      setLightboxPhoto({
                        url: photo.url,
                        caption: photo.caption || `${worker.name}'s Work Photo`,
                      })
                    }
                    waMessage={`Hello ${worker.name}, I found your profile on JobMatch and have an immediate shift available today. Are you free to report?`}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Zap}
                title={t('employer.noReadyWorkersMatch', 'No workers available today matching filter')}
                description='Workers who toggle "Available Now" will immediately appear here for same-day hiring.'
                className="rounded-xl border border-dashed border-slate-200/80 bg-white"
              />
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 3: Student & Fresher Talent (Arena Leaderboard)                  */}
        {/* ==================================================================== */}
        {activeTab === 'students' && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Student Developers & Fresher Talent ({students.length})
                </h2>
                <p className="text-xs text-gray-500">
                  Browse ranked developer portfolios, inspect LeetCode stats & GitHub projects, and message directly via WhatsApp or Call.
                </p>
              </div>

              {/* Quick Filter Pill Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {['React', 'Node.js', 'Python', 'Java', 'C++', 'SQL'].map((skill) => (
                  <button
                    key={skill}
                    onClick={() =>
                      setStudentSkillFilter((prev) => (prev === skill ? '' : skill))
                    }
                    className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${studentSkillFilter === skill
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>

            {/* Weekly Sprint Controls & Last Week's Champion */}
            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70 self-start">
                <button
                  type="button"
                  onClick={() => setStudentPeriod('weekly')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${studentPeriod === 'weekly'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span>{t('arena.thisWeekLive', 'This Week (Live)')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentPeriod('alltime')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${studentPeriod === 'alltime'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span>{t('arena.allTime', 'All-Time')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  title={studentArenaMeta.nextResetLabel}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/85 px-3 py-1 text-[11px] font-bold text-[#15803D]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{t('arena.resetsEveryMonday', 'Resets Every Monday')}</span>
                  {studentArenaMeta.weekKey && (
                    <span className="text-emerald-700/70 font-semibold">• {studentArenaMeta.weekKey}</span>
                  )}
                </span>

                {studentArenaMeta.lastWeekChampion && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/90 px-3 py-1 text-[11px] font-bold text-amber-900">
                    <Trophy className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span>{t('arena.lastWeekChampion', "Last Week's #1")}:</span>
                    <span className="font-extrabold">{studentArenaMeta.lastWeekChampion.name}</span>
                    <span className="text-amber-700">(+{studentArenaMeta.lastWeekChampion.weeklyXP || 0} XP)</span>
                  </span>
                )}
              </div>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder={t('employer.searchStudentsPlaceholder', 'Search students by name, college, skills, or degree...')}
                className="w-full rounded-2xl border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-xs sm:text-sm text-gray-800 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Student Cards Grid */}
            {loadingStudents ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-dashed border-gray-200 bg-white p-12">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              </div>
            ) : students.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {students.map((std) => {
                  const sp = std.studentProfile || {};
                  const cp = sp.codingProfiles || {};
                  const lcTotal = (cp.leetcodeEasy || 0) + (cp.leetcodeMedium || 0) + (cp.leetcodeHard || 0);

                  return (
                    <div
                      key={std._id}
                      className="glass-card flex flex-col justify-between p-5 transition hover:shadow-md"
                    >
                      <div>
                        {/* Top Rank & Score */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5 pb-3 border-b border-stone-100">
                          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-black text-amber-800">
                            <Trophy className="h-3 w-3 text-amber-600" />
                            #{std.rank}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <ScoreTierBadge
                              score={std.performanceScore ?? 0}
                              tier={std.performanceTier || 'Rising'}
                              onClick={() => setScorecardUserId(std._id)}
                            />
                            <span
                              title={`${t('arena.allTimeXp', 'All-Time XP')}: ${std.allTimeXP ?? sp.arenaScore ?? 0}`}
                              className="font-extrabold text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-xl"
                            >
                              {studentPeriod === 'weekly'
                                ? `+${std.weeklyXP || 0} XP`
                                : `${std.allTimeXP ?? sp.arenaScore ?? 0} XP`}
                            </span>
                          </div>
                        </div>

                        {/* Name & College */}
                        <div className="mt-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar src={std.avatarUrl} name={std.name} size="md" />
                            <div className="min-w-0">
                              <h3 className="font-bold text-base text-gray-900 truncate">{std.name}</h3>
                              <p className="text-xs text-gray-500 mt-0.5 font-medium truncate">
                                {sp.college || 'University Student'}
                              </p>
                            </div>
                          </div>
                          {sp.degree && (
                            <p className="text-[11px] text-gray-400 mt-1">
                              {sp.degree} {sp.graduationYear && `• ${sp.graduationYear}`}
                            </p>
                          )}
                          {sp.headline && (
                            <p className="mt-1 text-xs text-gray-600 italic line-clamp-2">
                              &ldquo;{sp.headline}&rdquo;
                            </p>
                          )}
                        </div>

                        {/* Coding Stats Badges */}
                        <div className="mt-3.5 grid grid-cols-2 gap-2 text-center text-xs">
                          <div className="p-2 rounded-xl bg-stone-50 border border-stone-100">
                            <span className={`block font-black ${studentPeriod === 'weekly' ? 'text-[#15803D]' : 'text-stone-800'}`}>
                              {studentPeriod === 'weekly' ? `+${std.weeklySolved || 0}` : lcTotal}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              {studentPeriod === 'weekly'
                                ? `${t('arena.leetcodeThisWeek', 'LeetCode this week')} (${lcTotal})`
                                : 'LeetCode Solved'}
                            </span>
                          </div>
                          <div className="p-2 rounded-xl bg-stone-50 border border-stone-100">
                            <span className={`block font-black ${studentPeriod === 'weekly' ? 'text-[#15803D]' : 'text-stone-800'}`}>
                              {studentPeriod === 'weekly'
                                ? `+${std.weeklyProjects || 0}`
                                : (sp.projects || []).length}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              {studentPeriod === 'weekly'
                                ? `Projects (${(sp.projects || []).length} total)`
                                : 'Shipped Projects'}
                            </span>
                          </div>
                        </div>

                        {/* Verified LinkedIn / External Developer Badges */}
                        {(() => {
                          const li = sp.linkedin || {};
                          const liUrl = li.profileUrl || sp.linkedinUrl || cp.linkedinUrl || '';
                          const liVerified = Boolean(li.ownershipVerified && liUrl);
                          if (!liUrl) return null;
                          return (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <a
                                href={liUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${liVerified
                                  ? 'bg-emerald-50 border-emerald-200 text-[#15803D] hover:bg-emerald-100'
                                  : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                                  }`}
                              >
                                <LinkedinIcon className="h-3 w-3 shrink-0" />
                                <span>LinkedIn{liVerified ? ' ✓' : ''}</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                              </a>
                            </div>
                          );
                        })()}

                        {/* Skills Tags */}
                        {(sp.skills || []).length > 0 && (
                          <div className="mt-3.5 flex flex-wrap gap-1">
                            {sp.skills.slice(0, 4).map((sk, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700"
                              >
                                {sk}
                              </span>
                            ))}
                            {sp.skills.length > 4 && (
                              <span className="text-[10px] text-stone-400">
                                +{sp.skills.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bottom Actions: View Scorecard, Message, Follow, Portfolio, Endorse, Call, WhatsApp */}
                      <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setScorecardUserId(std._id)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 py-1.5 px-2 text-xs font-bold text-[#15803D] transition"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span className="truncate">{t('scorecard.viewScorecard', 'Scorecard')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartChat(std._id)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 py-1.5 px-2 text-xs font-bold text-slate-700 hover:text-[#15803D] transition"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span>{t('chat.messageUser', 'Message')}</span>
                          </button>
                          <FollowButton targetUserId={std._id} size="xs" />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setSelectedStudent(std)}
                            className="flex-1 rounded-xl bg-stone-100 hover:bg-stone-200 py-1.5 text-xs font-semibold text-stone-800 transition text-center"
                          >
                            View Portfolio
                          </button>
                          <button
                            onClick={() => handleEndorseStudent(std._id)}
                            disabled={endorsingStudentId === std._id}
                            className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 transition flex items-center gap-1"
                            title={t('employer.endorseStudent', 'Endorse student')}
                          >
                            <Heart className="h-3.5 w-3.5" />
                            <span>{(sp.endorsements || []).length}</span>
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <a
                            href={`tel:${std.phone}`}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition"
                          >
                            <Phone className="h-3 w-3 text-emerald-600" />
                            Call
                          </a>

                          <a
                            href={getStudentWhatsAppUrl(std.phone, std.name)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#25D366]/10 border border-[#25D366]/40 py-1.5 text-xs font-semibold text-[#128C7E] hover:bg-[#25D366]/20 transition"
                          >
                            <MessageCircle className="h-3 w-3 text-[#25D366]" />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[250px] flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <GraduationCap className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-700">{t('employer.noStudentsFound', 'No students found')}</p>
                <p className="text-xs text-gray-500">
                  Try clearing your search or skill filter to view more candidates.
                </p>
              </div>
            )}

            {/* Student Portfolio Modal for Employer */}
            {selectedStudent && (
              <ModalPortal onClose={() => setSelectedStudent(null)}>
                <div
                  className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
                  onClick={() => setSelectedStudent(null)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="relative w-full max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(null)}
                      className="absolute top-6 right-6 text-stone-400 hover:text-stone-700"
                    >
                      <X className="h-5 w-5" />
                    </button>

                    <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
                      <div className="h-12 w-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg">
                        {selectedStudent.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-stone-900">
                          {getPublicDisplayName(selectedStudent, 'Student')}
                        </h3>
                        <p className="text-xs text-stone-500">
                          {toTitleCase(selectedStudent.studentProfile?.college || 'University')} • {toTitleCase(selectedStudent.studentProfile?.degree)}
                        </p>
                      </div>
                    </div>

                    {/* Direct Contact Bar */}
                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <a
                        href={`tel:${selectedStudent.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50"
                      >
                        <Phone className="h-3.5 w-3.5 text-emerald-600" />
                        Call ({selectedStudent.phone})
                      </a>

                      <a
                        href={getStudentWhatsAppUrl(selectedStudent.phone, selectedStudent.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                        Message on WhatsApp
                      </a>

                      {selectedStudent.studentProfile?.codingProfiles?.githubUrl && (
                        <a
                          href={selectedStudent.studentProfile.codingProfiles.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-200"
                        >
                          <GithubIcon className="h-3.5 w-3.5" />
                          GitHub
                        </a>
                      )}

                      {selectedStudent.studentProfile?.codingProfiles?.linkedinUrl && (
                        <a
                          href={selectedStudent.studentProfile.codingProfiles.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <LinkedinIcon className="h-3.5 w-3.5" />
                          LinkedIn
                        </a>
                      )}

                      {selectedStudent.studentProfile?.codingProfiles?.resumeUrl && (
                        <a
                          href={selectedStudent.studentProfile.codingProfiles.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Resume
                        </a>
                      )}
                    </div>

                    {/* Shipped Projects */}
                    <div className="mt-5 pt-3 border-t border-stone-100">
                      <h4 className="font-bold text-xs text-stone-800 mb-2">
                        Shipped Projects ({(selectedStudent.studentProfile?.projects || []).length})
                      </h4>
                      <div className="space-y-2.5">
                        {(selectedStudent.studentProfile?.projects || []).map((proj) => (
                          <div key={proj._id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                            <div className="flex items-center justify-between">
                              <h5 className="font-bold text-xs text-stone-900">{proj.title}</h5>
                              <div className="flex gap-2 text-xs">
                                {proj.repoUrl && (
                                  <a href={proj.repoUrl} target="_blank" rel="noopener noreferrer" className="text-stone-700 hover:underline">
                                    Repo
                                  </a>
                                )}
                                {proj.liveUrl && (
                                  <a href={proj.liveUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">
                                    Live Demo
                                  </a>
                                )}
                              </div>
                            </div>
                            {proj.description && <p className="text-[11px] text-stone-500 mt-1">{proj.description}</p>}
                            {proj.techStack?.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {proj.techStack.map((tech, idx) => (
                                  <span key={idx} className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] text-stone-700">
                                    {tech}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 pt-3 border-t border-stone-100 text-right">
                      <button
                        onClick={() => setSelectedStudent(null)}
                        className="rounded-xl bg-stone-800 text-white text-xs font-semibold px-4 py-2 hover:bg-stone-900 transition"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </ModalPortal>
            )}
          </div>
        )}
        {/* TAB: GLOBAL COMMUNITY FEED */}
        {activeTab === 'feed' && <GlobalFeedSection onStartChat={handleStartChat} />}

        {/* TAB: NOTIFICATIONS */}
        {activeTab === 'notifications' && <NotificationsSection />}

        {/* TAB: MESSAGES (1-on-1 Real-Time Chat) */}
        {activeTab === 'messages' && (
          <ChatSection
            initialRecipientId={chatRecipientId}
            onRecipientHandled={() => setChatRecipientId(null)}
          />
        )}

        {/* TAB: MY PROFILE */}
        {activeTab === 'profile' && (
          <EmployerProfileSection
            user={user}
            updateUser={updateUser}
            onNotify={(type, message) => setBanner({ type, message })}
          />
        )}

        {/* Employer -> Worker Mutual Rating Modal */}
        <ShiftRatingModal
          isOpen={Boolean(ratingWorkerApp)}
          onClose={() => setRatingWorkerApp(null)}
          mode="rateWorker"
          targetName={ratingWorkerApp?.worker?.name || 'Worker'}
          shiftTitle={ratingWorkerApp?.job?.title || ratingWorkerApp?.job?.requiredSkill || ''}
          onSubmit={handleSubmitWorkerRating}
        />
        <PerformanceRatingModal
          target={perfRatingTarget}
          onClose={() => setPerfRatingTarget(null)}
          onNotify={(type, message) => setBanner({ type, message })}
          onSubmitted={(review) => {
            if (!review?.applicationId) return;
            setGivenReviewsByApp((prev) => ({ ...prev, [String(review.applicationId)]: review }));
            fetchApplications();
          }}
        />

        {/* Work Photo Lightbox */}
        <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />

        {/* Tamper-Proof Performance Scorecard Modal */}
        <PerformanceScorecardModal
          isOpen={Boolean(scorecardUserId)}
          userId={scorecardUserId}
          onClose={() => setScorecardUserId(null)}
          onStartChat={handleStartChat}
        />

        {/* 1-Tap Worker Endorsement Modal */}
        {endorseWorkerTarget && (
          <ModalPortal onClose={() => setEndorseWorkerTarget(null)}>
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
              onClick={() => setEndorseWorkerTarget(null)}
            >
              <div
                className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                  <h3 className="text-base font-bold text-stone-900">
                    Endorse {endorseWorkerTarget.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEndorseWorkerTarget(null)}
                    className="text-stone-400 hover:text-stone-700"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="text-xs text-stone-500">
                  Tap badges to verify reliability and boost this worker&apos;s public Reliability Score:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'onTime', label: 'On-Time Arrival' },
                    { key: 'cleanWork', label: 'Clean Work' },
                    { key: 'fairPricing', label: 'Fair Pricing' },
                    { key: 'repeatHires', label: 'Would Hire Again' },
                  ].map((opt) => {
                    const active = endorseTags.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleToggleEndorseTag(opt.key)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold text-left transition ${active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                          }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleSubmitWorkerEndorsement}
                  disabled={endorseTags.length === 0 || submittingEndorse}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submittingEndorse && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Submit Endorsement
                </button>
              </div>
            </div>
          </ModalPortal>
        )}

        {/* Edit Organization Modal */}
        {editCompanyModalOpen && (
          <ModalPortal onClose={() => setEditCompanyModalOpen(false)}>
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
              onClick={() => setEditCompanyModalOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
              >
                <button
                  onClick={() => setEditCompanyModalOpen(false)}
                  className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 transition"
                >
                  <X className="h-5 w-5" />
                </button>
                <h3 className="text-lg font-bold text-stone-900 border-b border-stone-100 pb-2">
                  Update Organization / Business Name
                </h3>
                <p className="text-xs text-stone-500">
                  Select your organization from verified enterprise registries or Wikidata to keep job postings uniform.
                </p>
                <CompanyAutocompleteSelector
                  value={editingCompanyName}
                  onChange={(selected) => {
                    const name = typeof selected === 'string' ? selected : selected?.name || '';
                    setEditingCompanyName(name);
                  }}
                  label="Business / Company Name"
                  placeholder={t('employer.companyPlaceholder', 'Search company (e.g. L&T, Infosys, Apex Ltd)...')}
                  allowFresher={false}
                  allowLocalBusiness={true}
                />
                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setEditCompanyModalOpen(false)}
                    className="rounded-2xl border border-stone-200 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-200 transition"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCompany}
                    disabled={savingCompany || !editingCompanyName.trim()}
                    className="flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 transition"
                  >
                    {savingCompany && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{t('employer.saveOrganization', 'Save Organization')}</span>
                  </button>
                </div>
              </div>
            </div>
          </ModalPortal>
        )}
        <OfferNegotiationModal
          mode="counter"
          application={counterOfferApp}
          isOpen={Boolean(counterOfferApp)}
          onClose={() => setCounterOfferApp(null)}
          onSubmit={(payload) =>
            handleOfferDecision(payload.applicationId, {
              action: 'counter',
              ...payload.negotiation,
            })
          }
        />
        <ScheduleInterviewModal
          isOpen={Boolean(interviewModalApp)}
          application={interviewModalApp}
          onClose={() => setInterviewModalApp(null)}
          onSubmitted={(updatedApp) => {
            setApplications((prev) =>
              prev.map((a) => (String(a._id) === String(updatedApp._id) ? { ...a, ...updatedApp } : a))
            );
            setBanner({
              type: 'success',
              message: t('pipeline.interviewScheduledToast', 'Interview scheduled & applicant notified!'),
            });
          }}
        />
        <CertificateModal
          isOpen={Boolean(certificateAppId)}
          applicationId={certificateAppId}
          onClose={() => setCertificateAppId(null)}
        />
      </div>
    </SidebarLayout>
  );
}
