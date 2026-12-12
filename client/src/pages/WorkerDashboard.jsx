import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { resolveSpokenSearchQuery } from '../i18n/tradeTranslator';
import {
  CATEGORY_GROUPS,
  WORK_FORMAT_OPTIONS,
} from '../constants/tradeCategories';
import API from '../api/axios';
import JobCard from '../components/JobCard';
import EmptyState from '../components/EmptyState';
import { JobCardGridSkeleton, WorkerCardGridSkeleton } from '../components/SkeletonCards';
import WorkerCourseSelector from '../components/WorkerCourseSelector';
import LocalTradeSelector from '../components/LocalTradeSelector';
import CompanyAutocompleteSelector from '../components/CompanyAutocompleteSelector';
import CustomSelect from '../components/CustomSelect';
import SidebarLayout from '../components/SidebarLayout';
import WorkerProfileSection from '../components/profiles/WorkerProfileSection';
import WorkerOverview from '../components/dashboard/WorkerOverview';
import ShiftRatingModal from '../components/ShiftRatingModal';
import PerformanceScorecardModal from '../components/PerformanceScorecardModal';
import UserAvatar from '../components/UserAvatar';
import GlobalFeedSection from '../components/GlobalFeedSection';
import ChatSection from '../components/ChatSection';
import NotificationsSection from '../components/NotificationsSection';
import WorkerAvailabilityBar from '../components/worker/WorkerAvailabilityBar';
import UrgentShiftAlertBanner from '../components/worker/UrgentShiftAlertBanner';
import VoiceIntroRecorder from '../components/worker/VoiceIntroRecorder';
import WorkSamplesManager from '../components/worker/WorkSamplesManager';
import RateCardWorkPassCard from '../components/worker/RateCardWorkPassCard';
import OfferNegotiationModal from '../components/OfferNegotiationModal';
import OfferSummaryBlock from '../components/OfferSummaryBlock';
import EmployerSafetyModal from '../components/EmployerSafetyModal';
import SafetyReportModal from '../components/SafetyReportModal';
import ShiftSafetyBar from '../components/ShiftSafetyBar';
import SosEmergencyModal from '../components/SosEmergencyModal';
import SafetyCancelModal from '../components/SafetyCancelModal';
import PaymentDisputeModal from '../components/PaymentDisputeModal';
import PerformanceRatingModal from '../components/PerformanceRatingModal';
import ApplicationPipelineStepper from '../components/ApplicationPipelineStepper';
import CertificateModal from '../components/CertificateModal';
import AnalyticsPanel from '../components/AnalyticsPanel';
import ModalPortal from '../components/ModalPortal';
import { countActiveDisputes } from '../utils/notificationNav';
import { buildFamilySafetyShare } from '../utils/safetyShare';
import CompactAudioPlayer from '../components/CompactAudioPlayer';
import { getPublicDisplayName } from '../utils/displayName';
import { useResolvedLocation } from '../utils/locationFormat';
import {
  startVoiceRecognition,
  isSpeechRecognitionSupported,
} from '../utils/speechService';
import {
  MapPin,
  Search,
  SlidersHorizontal,
  Loader2,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Briefcase,
  Compass,
  Bookmark,
  IndianRupee,
  ArrowUpDown,
  Pencil,
  X,
  Hammer,
  Laptop,
  Layers,
  Mic,
  MicOff,
  Zap,
  ExternalLink,
  User as UserIcon,
  Sparkles,
  LayoutGrid,
  ShieldCheck,
  Users,
  ShieldAlert,
  Lock,
  Share2,
  Copy,
  Star,
  Wallet,
  Clock,
  Globe,
  MessageSquare,
  Bell,
  Award,
  Handshake,
  XCircle,
  BarChart3,
} from 'lucide-react';
import {
  SHIFT_TIMING_OPTIONS,
  getShiftTimingIcon,
} from '../constants/shiftPerksCatalog';

const RADIUS_KM_OPTIONS = [2, 5, 10, 15, 30, 50];

const RADIUS_SELECT_OPTIONS = RADIUS_KM_OPTIONS.map((km) => ({
  value: String(km),
  label: `${km} km radius`,
}));

const SORT_SELECT_OPTIONS = [
  { value: 'distance', label: 'Nearest First' },
  { value: 'wage', label: 'Highest Pay' },
  { value: 'best_match', label: 'Best Match' },
];

export default function WorkerDashboard() {
  const { user, updateUser } = useAuth();
  const socketCtx = useSocket();
  const totalUnreadMessages = socketCtx?.totalUnreadMessages || 0;
  const unreadNotificationsCount = socketCtx?.unreadNotificationsCount || 0;
  const pendingFollowRequestsCount = socketCtx?.pendingFollowRequestsCount || 0;
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [chatRecipientId, setChatRecipientId] = useState(() => searchParams.get('chatWith'));
  const handleStartChat = (targetUserId) => {
    if (!targetUserId) return;
    setChatRecipientId(targetUserId);
    setActiveTab('messages');
  };

  // ── Nearby jobs state ───────────────────────────────────────────────────────
  const [jobs, setJobs] = useState([]);
  const [certificateAppId, setCertificateAppId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ── Filters ─────────────────────────────────────────────────────────────────
  const [radiusKm, setRadiusKm] = useState(10);
  const [skillSearch, setSkillSearch] = useState('');
  const [minWage, setMinWage] = useState('');
  const [sortBy, setSortBy] = useState('distance'); // 'distance' | 'wage'
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [sameDayPayOnly, setSameDayPayOnly] = useState(false);
  const [shiftTimingFilter, setShiftTimingFilter] = useState('all');
  const [categoryGroupFilter, setCategoryGroupFilter] = useState('all');
  const [workFormatFilter, setWorkFormatFilter] = useState('all');
  const [householdFilter, setHouseholdFilter] = useState('all'); // 'all' | 'family_female'
  const [minSafetyRating, setMinSafetyRating] = useState(0); // 0 | 4
  const [comfortFilter, setComfortFilter] = useState('all'); // 'all' | 'open_to_all' | 'female_preferred'
  const [pairFriendlyOnly, setPairFriendlyOnly] = useState(false);
  const [wfhOnly, setWfhOnly] = useState(false);
  const [careerRestartOnly, setCareerRestartOnly] = useState(false);

  // ── Live Availability State ──────────────────────────────────────────────────
  const [availableToday, setAvailableToday] = useState(
    user?.workerProfile?.availableToday !== false
  );
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  // ── Saved / bookmarks state ─────────────────────────────────────────────────
  const [savedJobs, setSavedJobs] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

  // ── Worker's Own Applications & Mutual Rating state ──────────────────────────
  const [myApplications, setMyApplications] = useState([]);
  const [loadingMyApps, setLoadingMyApps] = useState(false);
  const [ratingTargetApp, setRatingTargetApp] = useState(null);
  const [scorecardModalOpen, setScorecardModalOpen] = useState(false);
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [editingOfferApp, setEditingOfferApp] = useState(null);
  const [actingOfferId, setActingOfferId] = useState(null);
  const [claimedShifts, setClaimedShifts] = useState([]);
  const [employerSafetyTarget, setEmployerSafetyTarget] = useState(null);
  const [safetyReportTarget, setSafetyReportTarget] = useState(null);
  const [safetySessionsByApp, setSafetySessionsByApp] = useState({});
  const [safetySessionsByShift, setSafetySessionsByShift] = useState({});
  const [sosModalTarget, setSosModalTarget] = useState(null);
  const [safetyCancelTarget, setSafetyCancelTarget] = useState(null);
  const [disputesByApp, setDisputesByApp] = useState({});
  const [disputesByShift, setDisputesByShift] = useState({});
  const [givenReviewsByApp, setGivenReviewsByApp] = useState({});
  const [givenReviewsByShift, setGivenReviewsByShift] = useState({});
  const [disputeTarget, setDisputeTarget] = useState(null);
  const [perfRatingTarget, setPerfRatingTarget] = useState(null);
  const activeDisputesCount = countActiveDisputes([
    ...Object.values(disputesByApp),
    ...Object.values(disputesByShift),
  ]);
  const notifBadgeCount =
    Math.max(unreadNotificationsCount, pendingFollowRequestsCount) + activeDisputesCount;

  const upsertSafetySession = (session) => {
    if (!session) return;
    if (session.applicationId) {
      setSafetySessionsByApp((prev) => ({
        ...prev,
        [String(session.applicationId)]: session,
      }));
    }
    if (session.shiftId) {
      setSafetySessionsByShift((prev) => ({
        ...prev,
        [String(session.shiftId)]: session,
      }));
    }
  };

  // ── Tab: 'overview' | 'nearby' | 'saved' | 'feed' | 'notifications' | 'messages' | 'profile' ──
  const [activeTab, setActiveTab] = useState(() => {
    if (searchParams.get('chatWith')) return 'messages';
    const tabParam = searchParams.get('tab');
    const validTabs = new Set(['overview', 'nearby', 'saved', 'applications', 'feed', 'notifications', 'messages', 'profile', 'workpass']);
    return tabParam && validTabs.has(tabParam) ? tabParam : 'overview';
  });
  const [overviewView, setOverviewView] = useState('summary');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const chatParam = searchParams.get('chatWith');
    if (!tabParam && !chatParam) return;
    const validTabs = new Set(['overview', 'nearby', 'saved', 'applications', 'feed', 'notifications', 'messages', 'profile', 'workpass']);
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

  // ── Work Track Switcher: 'local' | 'skilled' | 'all' ────────────────────────
  const workerType = user?.workerProfile?.workerType || 'local';
  const [trackFilter, setTrackFilter] = useState(
    workerType === 'skilled' ? 'skilled' : 'local'
  );

  // ── Toast banner ─────────────────────────────────────────────────────────────
  const [banner, setBanner] = useState(null); // { type: 'success'|'error', message }

  // ── Voice Search state ────────────────────────────────────────────────────────
  const micSupported = isSpeechRecognitionSupported();
  const [voiceListening, setVoiceListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micError, setMicError] = useState('');
  const voiceControllerRef = useRef(null);

  // ── Skills & Trades editor modal ──────────────────────────────────────────
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [editTrackTab, setEditTrackTab] = useState('trades'); // 'trades' | 'skills'
  const [editingWorkerType, setEditingWorkerType] = useState('local');
  const [editingTrades, setEditingTrades] = useState([]);
  const [editingSkills, setEditingSkills] = useState([]);
  const [editingCompany, setEditingCompany] = useState('');
  const [editingCompanyIndustry, setEditingCompanyIndustry] = useState('');
  const [skillsSaving, setSkillsSaving] = useState(false);

  // ── Applied jobs (localStorage) ──────────────────────────────────────────────
  const [appliedJobIds, setAppliedJobIds] = useState(() => {
    try {
      const stored = localStorage.getItem(`applied_jobs_${user?._id}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const saveAppliedJob = (jobId) => {
    setAppliedJobIds((prev) => {
      const updated = Array.from(new Set([...prev, jobId]));
      if (user?._id) {
        localStorage.setItem(`applied_jobs_${user._id}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  // ── Fetch nearby jobs ────────────────────────────────────────────────────────
  const fetchNearbyJobs = async () => {
    setLoading(true);
    setError('');
    try {
      const params = { radiusKm, sortBy };
      if (sortBy === 'best_match') params.sort = 'best_match';
      if (trackFilter !== 'all') params.jobType = trackFilter;
      if (skillSearch.trim()) params.skill = skillSearch.trim();
      if (minWage && Number(minWage) > 0) params.minWage = Number(minWage);
      if (urgentOnly) params.urgentOnly = true;
      if (sameDayPayOnly) params.payoutFrequency = 'same_day_upi_cash';
      if (shiftTimingFilter !== 'all') params.shiftTiming = shiftTimingFilter;
      if (categoryGroupFilter !== 'all') params.categoryGroup = categoryGroupFilter;
      if (workFormatFilter !== 'all') params.workFormat = workFormatFilter;
      if (householdFilter === 'family_female') {
        params.employerHouseholdType = 'verified_family,female_employer';
      }
      if (minSafetyRating > 0) params.minSafetyRating = minSafetyRating;
      if (comfortFilter !== 'all') params.comfortPreference = comfortFilter;
      if (pairFriendlyOnly) params.pairFriendly = true;
      if (wfhOnly) params.workMode = 'wfh_all';
      if (careerRestartOnly) params.careerRestartFriendly = 'true';

      const res = await API.get('/jobs/nearby', { params });
      if (res.data?.success) setJobs(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch nearby jobs.');
    } finally {
      setLoading(false);
    }
  };

  // ── Fetch saved / bookmarked jobs ────────────────────────────────────────────
  const fetchSavedJobs = async () => {
    setSavedLoading(true);
    try {
      const res = await API.get('/jobs/saved');
      if (res.data?.success) {
        const data = res.data.data || [];
        setSavedJobs(data);
        setBookmarkedIds(new Set(data.map((j) => j._id)));
      }
    } catch (err) {
      console.error('fetchSavedJobs:', err);
    } finally {
      setSavedLoading(false);
    }
  };

  // ── Initial load: nearby + saved ─────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = { radiusKm, sortBy };
        if (sortBy === 'best_match') params.sort = 'best_match';
        if (trackFilter !== 'all') params.jobType = trackFilter;
        if (skillSearch.trim()) params.skill = skillSearch.trim();
        if (minWage && Number(minWage) > 0) params.minWage = Number(minWage);
        if (urgentOnly) params.urgentOnly = true;
        if (sameDayPayOnly) params.payoutFrequency = 'same_day_upi_cash';
        if (shiftTimingFilter !== 'all') params.shiftTiming = shiftTimingFilter;
        if (categoryGroupFilter !== 'all') params.categoryGroup = categoryGroupFilter;
        if (workFormatFilter !== 'all') params.workFormat = workFormatFilter;
        if (householdFilter === 'family_female') {
          params.employerHouseholdType = 'verified_family,female_employer';
        }
        if (minSafetyRating > 0) params.minSafetyRating = minSafetyRating;
        if (comfortFilter !== 'all') params.comfortPreference = comfortFilter;
        if (pairFriendlyOnly) params.pairFriendly = true;
        if (wfhOnly) params.workMode = 'wfh_all';
        if (careerRestartOnly) params.careerRestartFriendly = 'true';

        const res = await API.get('/jobs/nearby', { params });
        if (!cancelled && res.data?.success) {
          setJobs(res.data.data || []);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to fetch nearby jobs.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [radiusKm, skillSearch, minWage, sortBy, trackFilter, urgentOnly, sameDayPayOnly, shiftTimingFilter, categoryGroupFilter, workFormatFilter, householdFilter, minSafetyRating, comfortFilter, pairFriendlyOnly, wfhOnly, careerRestartOnly]);

  useEffect(() => {
    let cancelled = false;
    const loadSaved = async () => {
      try {
        const res = await API.get('/jobs/saved');
        if (!cancelled && res.data?.success) {
          const data = res.data.data || [];
          setSavedJobs(data);
          setBookmarkedIds(new Set(data.map((j) => j._id)));
        }
      } catch (err) {
        console.error('fetchSavedJobs:', err);
      } finally {
        if (!cancelled) setSavedLoading(false);
      }
    };
    loadSaved();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Auto-dismiss banner ──────────────────────────────────────────────────────
  useEffect(() => {
    if (banner) {
      const timer = setTimeout(() => setBanner(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [banner]);

  const socket = socketCtx?.socket || null;
  useEffect(() => {
    if (!socket) return undefined;
    const handlePipelineUpdate = (evt) => {
      if (!evt?.applicationId) return;
      setMyApplications((prev) =>
        prev.map((a) =>
          String(a._id) === String(evt.applicationId)
            ? {
              ...a,
              pipelineStage: evt.pipelineStage || a.pipelineStage,
              status: evt.status || a.status,
              interviewDetails: evt.interviewDetails || a.interviewDetails,
              certificate: evt.certificate || a.certificate,
            }
            : a
        )
      );
    };
    socket.on('application_pipeline_updated', handlePipelineUpdate);
    return () => {
      socket.off('application_pipeline_updated', handlePipelineUpdate);
    };
  }, [socket]);

  // ── Handle Apply (Direct 1-Tap OR Voice-First Modal payload) ───────────────
  const handleApply = async (payloadOrJobId) => {
    const isPayload = payloadOrJobId && typeof payloadOrJobId === 'object';
    const jobId = isPayload ? payloadOrJobId.jobId : payloadOrJobId;
    if (!jobId) return;

    try {
      let res;
      if (isPayload && payloadOrJobId.voiceBlob) {
        const blob = payloadOrJobId.voiceBlob;
        const ext = blob.type.includes('mp4')
          ? 'm4a'
          : blob.type.includes('ogg')
            ? 'ogg'
            : 'webm';
        const formData = new FormData();
        formData.append('jobId', String(jobId));
        if (payloadOrJobId.coverNote) formData.append('coverNote', payloadOrJobId.coverNote);
        if (payloadOrJobId.negotiation?.hasCustomOffer) {
          formData.append('negotiation', JSON.stringify(payloadOrJobId.negotiation));
        }
        if (payloadOrJobId.pairWork?.isPairApplication) {
          formData.append('pairWork', JSON.stringify(payloadOrJobId.pairWork));
        }
        formData.append('voiceNoteDuration', String(payloadOrJobId.voiceDuration || 0));
        formData.append('voiceNote', blob, `job-pitch.${ext}`);
        res = await API.post('/applications', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await API.post('/applications', {
          jobId,
          coverNote: isPayload ? payloadOrJobId.coverNote || '' : '',
          ...(isPayload && payloadOrJobId.negotiation?.hasCustomOffer
            ? { negotiation: payloadOrJobId.negotiation }
            : {}),
          ...(isPayload && payloadOrJobId.pairWork?.isPairApplication
            ? { pairWork: payloadOrJobId.pairWork }
            : {}),
        });
      }

      if (res.data?.success) {
        saveAppliedJob(jobId);
        fetchMyApplications();
        setBanner({
          type: 'success',
          message: res.data.message || 'Application submitted! The employer has been notified.',
        });
      }
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.message || 'Failed to submit application.';
      if (status === 409) {
        saveAppliedJob(jobId);
        setBanner({ type: 'error', message: 'You have already applied for this job.' });
      } else {
        setBanner({ type: 'error', message });
      }
      if (isPayload && payloadOrJobId.negotiation?.hasCustomOffer) {
        throw err;
      }
    }
  };

  const handleUpdateApplicantOffer = async (payload) => {
    const res = await API.patch(`/applications/${payload.applicationId}/offer`, {
      action: 'update',
      ...payload.negotiation,
      ...(payload.pairWork ? { pairWork: payload.pairWork } : {}),
    });
    if (res.data?.success) {
      setBanner({
        type: 'success',
        message: t('offer.offerUpdatedMsg', 'Your custom offer has been updated!'),
      });
      fetchMyApplications();
    }
  };

  const handleRespondToCounter = async (appId, action) => {
    setActingOfferId(appId);
    try {
      const res = await API.patch(`/applications/${appId}/offer`, { action });
      if (res.data?.success) {
        setBanner({
          type: 'success',
          message:
            action === 'accept_counter'
              ? t('offer.counterAcceptedMsg', 'Counter-offer accepted! Shift confirmed.')
              : t('offer.counterDeclinedMsg', 'Counter-offer declined.'),
        });
        fetchMyApplications();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || t('offer.actionFailedErr', 'Could not process offer update.'),
      });
    } finally {
      setActingOfferId(null);
    }
  };

  const handleOpenApplyModal = (jobId) => {
    const found =
      jobs.find((j) => String(j._id) === String(jobId)) ||
      savedJobs.find((j) => String(j._id) === String(jobId));
    if (found) {
      setApplyModalJob(found);
    } else {
      handleApply(jobId);
    }
  };

  // ── Handle Bookmark toggle ───────────────────────────────────────────────────
  const handleBookmark = async (jobId) => {
    try {
      const res = await API.post(`/jobs/${jobId}/bookmark`);
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message });
        fetchSavedJobs(); // refresh saved list + bookmarkedIds
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to toggle bookmark.',
      });
    }
  };

  const localTradesList = user?.workerProfile?.localTrades || [];
  const skillsList = user?.workerProfile?.skills || [];
  const resolvedWorkerLoc = useResolvedLocation(user, 'Location Verified');
  const currentWorkerType = user?.workerProfile?.workerType || 'local';
  const rawCoords = user?.location?.coordinates; // [lng, lat]
  const coordinates =
    Array.isArray(rawCoords) &&
      rawCoords.length === 2 &&
      (Number(rawCoords[0]) !== 0 || Number(rawCoords[1]) !== 0)
      ? rawCoords
      : null;
  const isProfileIncomplete =
    (localTradesList.length === 0 && skillsList.length === 0) || !coordinates;

  // ── Save updated trades & skills to backend ───────────────────────────────
  const handleSaveProfileSkills = async () => {
    setSkillsSaving(true);
    try {
      const res = await API.put('/workers/profile', {
        workerType: editingWorkerType,
        localTrades: editingTrades,
        skills: editingSkills,
        previousCompany: editingCompany,
        companyIndustry: editingCompanyIndustry,
      });
      if (res.data?.success) {
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        } else if (updateUser) {
          updateUser((prev) =>
            prev
              ? {
                ...prev,
                workerProfile: {
                  ...(prev.workerProfile || {}),
                  previousCompany: editingCompany,
                  companyIndustry: editingCompanyIndustry,
                  workerType: editingWorkerType,
                  localTrades: editingTrades,
                  skills: editingSkills,
                },
              }
              : prev
          );
        }
        setBanner({
          type: 'success',
          message: 'Work track, trades, skills & workplace updated!',
        });
        setSkillsModalOpen(false);
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to save skills.' });
    } finally {
      setSkillsSaving(false);
    }
  };

  // ── "Ready to Work Today" live availability toggle ─────────────────────────
  const handleToggleAvailability = async () => {
    if (togglingAvailability) return;
    setTogglingAvailability(true);
    try {
      const nextState = !availableToday;
      const res = await API.patch('/workers/availability', { availableToday: nextState });
      if (res.data?.success) {
        setAvailableToday(res.data.availableToday);
        if (updateUser) {
          updateUser((prev) =>
            prev
              ? {
                ...prev,
                workerProfile: {
                  ...(prev.workerProfile || {}),
                  availableToday: res.data.availableToday,
                  availabilityUpdatedAt: res.data.availabilityUpdatedAt,
                },
              }
              : prev
          );
        }
        setBanner({
          type: 'success',
          message: res.data.availableToday
            ? '✓ Status: Available Now! Employers can see you are free today.'
            : 'Status: Booked Today. You can tap again whenever ready.',
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update availability status.',
      });
    } finally {
      setTogglingAvailability(false);
    }
  };

  // ── Voice Search handler ───────────────────────────────────────────────────
  const handleVoiceMic = () => {
    if (voiceListening) {
      voiceControllerRef.current?.stop();
      setVoiceListening(false);
      setInterimTranscript('');
      return;
    }
    setMicError('');
    setInterimTranscript('');
    setVoiceListening(true);

    const controller = startVoiceRecognition(i18n.language, {
      onInterimResult: (text) => setInterimTranscript(text),
      onFinalResult: (text) => {
        const { canonical } = resolveSpokenSearchQuery(text);
        setSkillSearch(canonical);
        setInterimTranscript('');
        setVoiceListening(false);
      },
      onError: (code) => {
        setVoiceListening(false);
        setInterimTranscript('');
        if (code === 'mic-denied') {
          setMicError(t('voice.micPermissionError'));
        } else if (code !== 'no-speech') {
          setMicError(t('voice.micPermissionError'));
        }
      },
      onEnd: () => {
        setVoiceListening(false);
        setInterimTranscript('');
      },
    });
    voiceControllerRef.current = controller;
  };

  // ── Fetch worker's own applications (including completed shifts) ─────────────
  const fetchMyApplications = async () => {
    setLoadingMyApps(true);
    try {
      const res = await API.get('/applications/my');
      if (res.data?.success) {
        setMyApplications(res.data.data || []);
      }
    } catch (err) {
      console.error('fetchMyApplications error:', err);
    } finally {
      setLoadingMyApps(false);
    }
  };

  const fetchClaimedShifts = async () => {
    try {
      const res = await API.get('/radar/my-claimed-shifts');
      if (res.data?.success) {
        setClaimedShifts(res.data.shifts || []);
      }
    } catch (err) {
      console.error('fetchClaimedShifts error:', err);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadMyApps = async () => {
      try {
        const [appsRes, shiftsRes, sessionsRes, disputesRes, reviewsRes] = await Promise.allSettled([
          API.get('/applications/my'),
          API.get('/radar/my-claimed-shifts'),
          API.get('/safety/my-sessions'),
          API.get('/disputes/my'),
          API.get('/reviews/my-given'),
        ]);
        if (!cancelled && appsRes.status === 'fulfilled' && appsRes.value.data?.success) {
          setMyApplications(appsRes.value.data.data || []);
        }
        if (!cancelled && shiftsRes.status === 'fulfilled' && shiftsRes.value.data?.success) {
          setClaimedShifts(shiftsRes.value.data.shifts || []);
        }
        if (!cancelled && sessionsRes.status === 'fulfilled' && sessionsRes.value.data?.success) {
          setSafetySessionsByApp(sessionsRes.value.data.byApplicationId || {});
          setSafetySessionsByShift(sessionsRes.value.data.byShiftId || {});
        }
        if (!cancelled && disputesRes.status === 'fulfilled' && disputesRes.value.data?.success) {
          setDisputesByApp(disputesRes.value.data.byApplicationId || {});
          setDisputesByShift(disputesRes.value.data.byShiftId || {});
        }
        if (!cancelled && reviewsRes.status === 'fulfilled' && reviewsRes.value.data?.success) {
          setGivenReviewsByApp(reviewsRes.value.data.byApplicationId || {});
          setGivenReviewsByShift(reviewsRes.value.data.byShiftId || {});
        }
      } catch (err) {
        console.error('fetchMyApplications error:', err);
      } finally {
        if (!cancelled) setLoadingMyApps(false);
      }
    };
    loadMyApps();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmitEmployerRating = async (payload) => {
    if (!ratingTargetApp) return;
    const jobId = ratingTargetApp.job?._id || ratingTargetApp.job;
    const res = await API.post(`/jobs/${jobId}/applications/${ratingTargetApp._id}/rate-employer`, payload);
    if (res.data?.success) {
      setBanner({ type: 'success', message: 'Thank you! Employer rating submitted.' });
      fetchMyApplications();
    }
  };

  const workerTabs = [
    {
      id: 'overview',
      label: t('common.overview', 'Overview'),
      labelKey: 'common.overview',
      icon: LayoutGrid,
    },
    {
      id: 'nearby',
      label: t('worker.nearbyShifts'),
      labelKey: 'worker.nearbyShifts',
      icon: Compass,
      liveDot: true,
    },
    {
      id: 'saved',
      label: t('worker.savedShifts'),
      labelKey: 'worker.savedShifts',
      icon: Bookmark,
      badge: savedJobs.length,
    },
    {
      id: 'applications',
      label: t('nav.myApplications', 'My Applications'),
      labelKey: 'nav.myApplications',
      icon: Briefcase,
      badge: myApplications.length,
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
    {
      id: 'workpass',
      label: t('workerEco.workPassPortfolio', 'Work Pass & Portfolio'),
      labelKey: 'workerEco.workPassPortfolio',
      icon: Award,
    },
  ];

  const liveAvailableToday = Boolean(
    user?.isAvailableNow ?? user?.workerProfile?.isAvailableNow ?? user?.workerProfile?.availableToday ?? availableToday
  );

  const workerPrimaryAction = (
    <button
      type="button"
      onClick={handleToggleAvailability}
      disabled={togglingAvailability}
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition shadow-2xs ${liveAvailableToday
        ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
        : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600 border-slate-200'
        }`}
    >
      <span className={`h-2 w-2 rounded-full ${liveAvailableToday ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      <span>{liveAvailableToday ? t('instantHire.availableNow', 'Available Now') : t('instantHire.bookedToday', 'Booked Today')}</span>
    </button>
  );

  return (
    <SidebarLayout
      tabs={workerTabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={skillSearch}
      onSearchChange={setSkillSearch}
      searchPlaceholder={t('worker.searchPlaceholder', 'Search by skill or job title...')}
      primaryAction={workerPrimaryAction}
    >
      <div className="space-y-5">

        {/* ── Toast Banner ──────────────────────────────────────────────────────── */}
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

        {/* ── Clean Executive Page Header Row & Live Availability (Overview only) ── */}
        {activeTab === 'overview' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <UserAvatar src={user?.avatarUrl} name={user?.name} size="lg" className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-[22px] font-extrabold text-slate-900 tracking-tight leading-tight">
                      {t('overview.welcomeBack', {
                        name: getPublicDisplayName(user, t('worker.heroGreeting')),
                        defaultValue: `Welcome back, ${getPublicDisplayName(user, t('worker.heroGreeting'))}`,
                      })}
                    </h1>
                    {user?.workerProfile?.isVerifiedWorker && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                        {t('trustProof.verifiedWorker', 'Verified Worker')}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {(user?.workerProfile?.completedShiftsCount || 0) > 0 ? (
                        <>
                          <span>{user.workerProfile.completedShiftsCount} {t('trustProof.shiftsCompleted', 'Shifts Completed')}</span>
                          {(user?.workerProfile?.totalRatings || 0) > 0 && (
                            <>
                              <span>•</span>
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>{Number(user.workerProfile.averageRating || 0).toFixed(1)}</span>
                            </>
                          )}
                        </>
                      ) : (
                        <span>{t('trustProof.newWorker', 'New Worker')}</span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>
                      {currentWorkerType === 'skilled'
                        ? t('worker.skilledTrack')
                        : currentWorkerType === 'both'
                          ? t('worker.dualTrack')
                          : t('worker.localTrack')}
                    </span>
                    <span>•</span>
                    {coordinates ? (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="font-medium text-slate-700">
                          {resolvedWorkerLoc.label || t('common.locationVerified', 'Location Verified')}
                        </span>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${coordinates[1]},${coordinates[0]}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 transition"
                        >
                          <span>{t('worker.viewOnMap', 'View on Map')}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </span>
                    ) : resolvedWorkerLoc.label ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{resolvedWorkerLoc.label}</span>
                      </span>
                    ) : (
                      <span className="font-medium text-amber-600">{t('worker.locationNotRegistered')}</span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                    <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                      {savedJobs.length} Saved
                    </span>
                    <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                      {localTradesList.length + skillsList.length} Trades &amp; Skills
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                      <span>{user?.followersCount ?? (user?.followers?.length || 0)} {t('social.followers', 'Followers')}</span>
                      <span>•</span>
                      <span>{user?.followingCount ?? (user?.following?.length || 0)} {t('social.following', 'Following')}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setScorecardModalOpen(true)}
                  className="inline-flex min-h-[42px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-[#15803D] shadow-2xs transition"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{t('scorecard.myVerifiedScorecard', 'My Verified Scorecard')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="inline-flex min-h-[42px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t('worker.editProfileSkills', 'Edit Profile & Skills')}</span>
                </button>
              </div>
            </div>

            <WorkerAvailabilityBar
              user={user}
              updateUser={(updater) => {
                if (!updateUser) return;
                updateUser(updater);
              }}
              onNotify={(type, message) => setBanner({ type, message })}
            />
          </>
        )}

        {/* ── Real-Time Urgent Shift Radar Alerts ───────────────────────────────── */}
        <UrgentShiftAlertBanner
          appliedJobIds={appliedJobIds}
          onAcceptShift={handleApply}
          onShiftAccepted={() => fetchClaimedShifts()}
          onNotify={(type, message) => setBanner({ type, message })}
        />

        {/* ── OVERVIEW TAB (12-Column Executive Bento / Earnings Analytics) ─────── */}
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
                <span>{t('analytics.earningsTab', 'Earnings & Analytics')}</span>
              </button>
            </div>

            {overviewView === 'analytics' ? (
              <AnalyticsPanel role="worker" />
            ) : (
              <WorkerOverview
                user={user}
                jobs={jobs}
                savedJobs={savedJobs}
                appliedJobIds={appliedJobIds}
                radiusKm={radiusKm}
                onApply={handleOpenApplyModal}
                onSwitchTab={setActiveTab}
              />
            )}
          </div>
        )}

        {/* ── Complete Your Profile Prompt Banner ───────────────────────────────── */}
        {isProfileIncomplete && activeTab !== 'profile' && (
          <div className="glass-card border border-amber-300/70 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  {t('profile.completeProfileTitle', 'Complete Your Profile')}
                </h3>
                <p className="text-xs text-stone-600 mt-0.5">
                  {t('profile.completeProfileWorkerDesc', 'Add your trades, skills, and GPS location so nearby employers can hire you faster.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="shrink-0 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white px-4 py-2.5 text-xs font-bold transition shadow-xs"
            >
              {t('profile.setupProfileBtn', 'Set Up Profile →')}
            </button>
          </div>
        )}

        {/* ── Clean Segmented Work Track Switcher (Nearby Shifts view only) ─────── */}
        {activeTab === 'nearby' && (
          <>
            <div className="bg-slate-100/90 border border-slate-200/80 rounded-xl p-1 flex flex-col sm:flex-row gap-1">
              <button
                type="button"
                onClick={() => setTrackFilter('local')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 px-3.5 text-xs font-semibold transition ${trackFilter === 'local'
                  ? 'bg-white text-[#15803D] shadow-xs border border-emerald-200/70'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
              >
                <Hammer className={`h-3.5 w-3.5 ${trackFilter === 'local' ? 'text-[#16A34A]' : 'text-slate-400'}`} />
                <span>{t('worker.trackLocalBtn')}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${trackFilter === 'local' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200/70 text-slate-500'}`}>
                  {t('worker.tradesBadge')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTrackFilter('skilled')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 px-3.5 text-xs font-semibold transition ${trackFilter === 'skilled'
                  ? 'bg-white text-[#15803D] shadow-xs border border-emerald-200/70'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
              >
                <Laptop className={`h-3.5 w-3.5 ${trackFilter === 'skilled' ? 'text-[#16A34A]' : 'text-slate-400'}`} />
                <span>{t('worker.trackSkilledBtn')}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${trackFilter === 'skilled' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200/70 text-slate-500'}`}>
                  {t('worker.coursesBadge')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTrackFilter('all')}
                className={`sm:w-36 flex items-center justify-center gap-2 rounded-lg py-2 px-3.5 text-xs font-semibold transition ${trackFilter === 'all'
                  ? 'bg-white text-[#15803D] shadow-xs border border-emerald-200/70'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
              >
                <Layers className={`h-3.5 w-3.5 ${trackFilter === 'all' ? 'text-[#16A34A]' : 'text-slate-400'}`} />
                <span>{t('worker.trackAllBtn')}</span>
              </button>
            </div>

            {/* ── Filter Bar ───────────────────────────────────────────────────────── */}
            <div className="glass-card p-4">
              <div className="flex flex-col gap-4">

                {/* Row 1: Skill search + Voice mic */}
                <div className="flex flex-col gap-1.5">
                  <div className="relative flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={voiceListening ? interimTranscript || '' : skillSearch}
                        onChange={(e) => { if (!voiceListening) setSkillSearch(e.target.value); }}
                        placeholder={voiceListening ? t('voice.listening') : t('worker.searchPlaceholder')}
                        readOnly={voiceListening}
                        className={`w-full rounded-xl border py-2.5 pl-10 pr-9 text-sm transition focus:outline-none focus:ring-2 ${voiceListening
                          ? 'border-rose-400/60 bg-rose-50/60 text-rose-700 placeholder:text-rose-400 focus:ring-rose-400/20 cursor-default'
                          : 'border-stone-200/80 bg-white/70 focus:border-emerald-600 focus:bg-white focus:ring-emerald-600/10'
                          }`}
                      />
                      {skillSearch && !voiceListening && (
                        <button
                          onClick={() => setSkillSearch('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition"
                          aria-label={t('feed.clearSearch', 'Clear search')}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Microphone voice search button */}
                    {micSupported && (
                      <button
                        onClick={handleVoiceMic}
                        title={voiceListening ? t('common.close') : t('voice.voiceSearch')}
                        aria-label={voiceListening ? t('common.close') : t('voice.voiceSearch')}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${voiceListening
                          ? 'animate-pulse bg-rose-500 text-white shadow-lg shadow-rose-200'
                          : 'bg-stone-50 text-[#06241B] hover:bg-emerald-50 hover:text-emerald-700 border border-stone-200/80'
                          }`}
                      >
                        {voiceListening ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Listening status pill */}
                  {voiceListening && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-200/70 bg-rose-50/80 backdrop-blur-sm px-3 py-2 text-xs font-medium text-rose-700">
                      <span className="flex gap-[3px] items-end h-3">
                        {[0, 1, 2].map((i) => (
                          <span key={i} className="inline-block w-[2px] rounded-full bg-rose-500"
                            style={{ height: `${6 + i * 3}px`, animation: `soundBar 0.5s ease-in-out ${i * 0.15}s infinite alternate` }}
                          />
                        ))}
                      </span>
                      <span>{t('voice.listening')}</span>
                      {interimTranscript && (
                        <span className="ml-1 font-semibold text-rose-800">"{interimTranscript}"</span>
                      )}
                    </div>
                  )}

                  {/* Mic permission error */}
                  {micError && !voiceListening && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{micError}</span>
                      <button onClick={() => setMicError('')} className="ml-auto text-amber-500 hover:text-amber-700">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Row 2: Radius Select + Min Wage + Sort Select */}
                <div className="flex flex-wrap items-center gap-3">
                  {/* Radius Select */}
                  <div className="w-44">
                    <CustomSelect
                      value={String(radiusKm)}
                      onChange={(val) => setRadiusKm(Number(val))}
                      options={RADIUS_SELECT_OPTIONS}
                      icon={SlidersHorizontal}
                      size="sm"
                    />
                  </div>

                  {/* Min Wage input */}
                  <div className="flex items-center gap-1.5 rounded-xl border border-stone-200/80 bg-white/80 px-3 py-1.5 shadow-xs">
                    <IndianRupee className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                    <input
                      type="number"
                      min="0"
                      value={minWage}
                      onChange={(e) => setMinWage(e.target.value)}
                      placeholder={t('worker.minWage')}
                      className="w-24 text-xs text-stone-700 focus:outline-none bg-transparent"
                    />
                  </div>

                  {/* Sort Select */}
                  <div className="w-44">
                    <CustomSelect
                      value={sortBy}
                      onChange={(val) => setSortBy(val)}
                      options={SORT_SELECT_OPTIONS}
                      icon={ArrowUpDown}
                      size="sm"
                    />
                  </div>

                  {/* Shift Timing Select */}
                  <div className="w-44">
                    <CustomSelect
                      value={shiftTimingFilter}
                      onChange={(val) => setShiftTimingFilter(val)}
                      options={[
                        { value: 'all', label: t('shiftPerks.allShifts', 'All Shifts') },
                        ...SHIFT_TIMING_OPTIONS.map((opt) => ({
                          value: opt.key,
                          label: t(`shiftPerks.${opt.key}`, opt.defaultLabel),
                        })),
                      ]}
                      icon={shiftTimingFilter === 'all' ? Clock : getShiftTimingIcon(shiftTimingFilter)}
                      size="sm"
                    />
                  </div>

                  {/* "Same-Day Pay" quick filter chip */}
                  <button
                    type="button"
                    onClick={() => setSameDayPayOnly((prev) => !prev)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition border ${sameDayPayOnly
                      ? 'bg-[#16A34A] text-white border-[#15803D] shadow-xs'
                      : 'bg-white/80 text-stone-600 border-stone-200/80 hover:bg-emerald-50 hover:text-[#15803D] hover:border-emerald-200'
                      }`}
                  >
                    <Wallet className={`h-3.5 w-3.5 ${sameDayPayOnly ? 'text-white' : 'text-[#16A34A]'}`} />
                    <span>{t('shiftPerks.sameDayPayOnly', 'Same-Day Pay')}</span>
                  </button>

                  {/* "Urgent Shifts Only" quick filter chip */}
                  <button
                    type="button"
                    onClick={() => setUrgentOnly((prev) => !prev)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition border ${urgentOnly
                      ? 'bg-rose-500 text-white border-rose-600 shadow-xs'
                      : 'bg-white/80 text-stone-600 border-stone-200/80 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                      }`}
                  >
                    <Zap className={`h-3.5 w-3.5 ${urgentOnly ? 'fill-white text-white' : 'text-rose-500'}`} />
                    <span>{t('instantHire.urgentOnly', 'Urgent Shifts Only')}</span>
                  </button>

                  {/* "Best Match" quick sort pill */}
                  <button
                    type="button"
                    onClick={() =>
                      setSortBy((prev) => (prev === 'best_match' ? 'distance' : 'best_match'))
                    }
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition border ${sortBy === 'best_match'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                        : 'bg-white/80 text-stone-600 border-stone-200/80 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                      }`}
                  >
                    <Sparkles
                      className={`h-3.5 w-3.5 ${sortBy === 'best_match' ? 'text-white' : 'text-emerald-600'
                        }`}
                    />
                    <span>{t('matchScore.bestMatchSort', 'Best Match')}</span>
                  </button>
                </div>

                {/* Row 3: Scrollable Inclusive Category Chips + Work Format Filter */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-stone-200/60 min-w-0">
                  <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none min-w-0">
                    <button
                      type="button"
                      onClick={() => setCategoryGroupFilter('all')}
                      className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${categoryGroupFilter === 'all'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                    >
                      {t('inclusive.groups.allCategories', 'All')}
                    </button>
                    {CATEGORY_GROUPS.map((grp) => (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => setCategoryGroupFilter(grp.id)}
                        className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${categoryGroupFilter === grp.id
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                          }`}
                      >
                        {t(grp.labelKey, grp.fallbackLabel)}
                      </button>
                    ))}
                  </div>

                  <div className="w-full sm:w-48 shrink-0">
                    <CustomSelect
                      value={workFormatFilter}
                      onChange={(val) => setWorkFormatFilter(val)}
                      options={[
                        { value: 'all', label: t('inclusive.formats.allFormats', 'All Formats') },
                        ...WORK_FORMAT_OPTIONS.map((fmt) => ({
                          value: fmt.key,
                          label: t(fmt.labelKey, fmt.fallback),
                        })),
                      ]}
                      size="sm"
                    />
                  </div>
                </div>

                {/* Row 4: Safety & Household / Comfort Filters */}
                <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-stone-200/60 scrollbar-none min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setHouseholdFilter((prev) => (prev === 'family_female' ? 'all' : 'family_female'))
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${householdFilter === 'family_female'
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    <ShieldCheck className="h-3 w-3 text-teal-600" />
                    <span>{t('inclusive.filters.verifiedFamilyOrFemale', 'Verified Family / Female Employer')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMinSafetyRating((prev) => (prev >= 4 ? 0 : 4))}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${minSafetyRating >= 4
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    <span>{t('inclusive.filters.topSafetyRated', 'Top Safety Rated (4★+)')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setComfortFilter('all')}
                    className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${comfortFilter === 'all'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    {t('inclusive.filters.allGenders', 'All Genders')}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setComfortFilter((prev) =>
                        prev === 'female_preferred' ? 'all' : 'female_preferred'
                      )
                    }
                    className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${comfortFilter === 'female_preferred'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    {t('inclusive.filters.femalePreferred', 'Female Preferred')}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPairFriendlyOnly((prev) => !prev)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${pairFriendlyOnly
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    <Users className="h-3 w-3 text-teal-600" />
                    <span>{t('pairWork.filterPill', 'Pair-Friendly')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWfhOnly((prev) => !prev)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${wfhOnly
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    <Laptop className="h-3 w-3 text-indigo-600" />
                    <span>{t('workMode.wfhFilter', 'Work From Home')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCareerRestartOnly((prev) => !prev)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${careerRestartOnly
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                  >
                    <Sparkles className="h-3 w-3 text-emerald-600" />
                    <span>{t('careerRestart.label', 'Career Restart Friendly')}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ── Tab Content ───────────────────────────────────────────────────────── */}
        <div className="mt-6">

          {/* ── NEARBY JOBS tab ─────────────────────────────────────────────────── */}
          {activeTab === 'nearby' && (
            <>
              {/* Missing location warning */}
              {!coordinates && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="text-sm">
                    <p className="font-semibold">{t('worker.locationRequiredGeo', 'Location required for Geo-matching')}</p>
                    <p className="mt-0.5 text-amber-700">
                      {t('worker.locationNotRegistered')}
                    </p>
                  </div>
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  <div className="text-sm">
                    <p className="font-semibold">{t('worker.unableToLoadJobs', 'Unable to load jobs')}</p>
                    <p className="mt-0.5 text-rose-700">{error}</p>
                  </div>
                </div>
              )}

              {/* Loading */}
              {loading ? (
                <JobCardGridSkeleton count={6} />
              ) : jobs.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {jobs.map((job) => (
                    <JobCard
                      key={job._id}
                      job={job}
                      onApply={handleOpenApplyModal}
                      isApplied={appliedJobIds.includes(job._id)}
                      onBookmark={handleBookmark}
                      isBookmarked={bookmarkedIds.has(job._id)}
                      onReport={(j) =>
                        setSafetyReportTarget({
                          reportedUserId: j.employer?._id || j.employer,
                          reportedUserName:
                            j.employer?.employerProfile?.companyName ||
                            j.employer?.name ||
                            t('overview.verifiedEmployer', 'Employer'),
                          jobId: j._id,
                        })
                      }
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Briefcase}
                  title={t('worker.noJobsTitle')}
                  description={t('worker.noJobsDesc')}
                  actionLabel={
                    radiusKm < 50 || skillSearch || minWage || urgentOnly || sameDayPayOnly || shiftTimingFilter !== 'all' || categoryGroupFilter !== 'all' || workFormatFilter !== 'all' || householdFilter !== 'all' || minSafetyRating > 0 || comfortFilter !== 'all' || pairFriendlyOnly || wfhOnly || careerRestartOnly
                      ? t('common.clearAll', 'Clear All')
                      : undefined
                  }
                  onAction={
                    radiusKm < 50 || skillSearch || minWage || urgentOnly || sameDayPayOnly || shiftTimingFilter !== 'all' || categoryGroupFilter !== 'all' || workFormatFilter !== 'all' || householdFilter !== 'all' || minSafetyRating > 0 || comfortFilter !== 'all' || pairFriendlyOnly || wfhOnly || careerRestartOnly
                      ? () => {
                        setRadiusKm(50);
                        setSkillSearch('');
                        setMinWage('');
                        setUrgentOnly(false);
                        setSameDayPayOnly(false);
                        setShiftTimingFilter('all');
                        setCategoryGroupFilter('all');
                        setWorkFormatFilter('all');
                        setHouseholdFilter('all');
                        setMinSafetyRating(0);
                        setComfortFilter('all');
                        setPairFriendlyOnly(false);
                        setWfhOnly(false);
                        setCareerRestartOnly(false);
                      }
                      : undefined
                  }
                  className="rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
                />
              )}
            </>
          )}

          {/* ── SAVED SHIFTS tab ────────────────────────────────────────────────── */}
          {activeTab === 'saved' && (
            <>
              {savedLoading ? (
                <JobCardGridSkeleton count={6} />
              ) : savedJobs.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {savedJobs.map((job) => (
                    <JobCard
                      key={job._id}
                      job={job}
                      onBookmark={handleBookmark}
                      isBookmarked={true}
                      onReport={(j) =>
                        setSafetyReportTarget({
                          reportedUserId: j.employer?._id || j.employer,
                          reportedUserName:
                            j.employer?.employerProfile?.companyName ||
                            j.employer?.name ||
                            t('overview.verifiedEmployer', 'Employer'),
                          jobId: j._id,
                        })
                      }
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Bookmark}
                  title={t('worker.noSavedTitle', 'No saved shifts yet')}
                  description={t(
                    'worker.noSavedDesc',
                    'Bookmark shifts from Nearby Shifts to compare pay rates and apply later.'
                  )}
                  actionLabel={t('worker.browseNearbyShifts', 'Browse Nearby Shifts')}
                  onAction={() => setActiveTab('nearby')}
                  className="rounded-xl border border-dashed border-slate-200/80 bg-white"
                />
              )}
            </>
          )}

          {/* ── MY APPLICATIONS / COMPLETED SHIFTS tab ─────────────────────────── */}
          {activeTab === 'applications' && (
            <div className="space-y-6">
              {claimedShifts.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" />
                    <span>{t('workerEco.urgentShiftRadar', 'Urgent Shift Radar')}</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {claimedShifts.map((shift) => {
                      const emp = shift.employerId || {};
                      const empId = emp._id || shift.employerId;
                      const empName =
                        emp.employerProfile?.companyName || emp.name || t('overview.verifiedEmployer', 'Employer');
                      const isCancelledSafely = Boolean(shift.isSafetyCancelledByMe);
                      const share = !isCancelledSafely
                        ? buildFamilySafetyShare({
                          workerName: user?.name || '',
                          job: {
                            ...shift,
                            dailyWage: shift.payAmount,
                          },
                          employer: emp,
                          t,
                        })
                        : null;
                      return (
                        <div key={shift._id} className="glass-card p-5 space-y-3 border border-amber-200/80">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-slate-900 truncate">
                                {shift.title || shift.tradeCategory}
                              </h4>
                              <p className="text-xs text-slate-500 mt-0.5 truncate">
                                {empName} • ₹{Number(shift.payAmount || 0).toLocaleString('en-IN')}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${isCancelledSafely
                                  ? 'bg-emerald-50 border border-emerald-200 text-[#15803D]'
                                  : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                }`}
                            >
                              {isCancelledSafely
                                ? t('safety.cancel.cancelledSafelyBadge', 'Cancelled Safely · Score Protected')
                                : t('workerEco.shiftAccepted', 'Shift Accepted')}
                            </span>
                          </div>
                          {!isCancelledSafely && shift.exactAddress ? (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 flex items-start gap-2">
                              <MapPin className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="font-bold">{t('safety.addressUnlockedLabel', 'Confirmed Address:')} </span>
                                <span className="break-words">{shift.exactAddress}</span>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-600 flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span>{[shift.city, shift.pincode].filter(Boolean).join(' • ') || '—'}</span>
                            </p>
                          )}
                          {!isCancelledSafely && (
                            <>
                              <ShiftSafetyBar
                                shiftId={shift._id}
                                jobTitle={shift.title || shift.tradeCategory}
                                employerName={empName}
                                address={shift.exactAddress || [shift.city, shift.pincode].filter(Boolean).join(', ')}
                                emergencyContact={user?.emergencyContact}
                                session={safetySessionsByShift[String(shift._id)] || null}
                                handshake={shift.shiftHandshake || null}
                                onSessionChange={upsertSafetySession}
                                onOpenSos={(tgt) => setSosModalTarget(tgt)}
                                onError={(msg) => setBanner({ type: 'error', message: msg })}
                              />
                              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                                {share && (
                                  <>
                                    <a
                                      href={share.whatsappUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 transition"
                                    >
                                      <Share2 className="h-3.5 w-3.5 text-[#16A34A]" />
                                      <span>{t('safety.shareWithFamilyBtn', 'Share Shift With Family')}</span>
                                    </a>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await navigator.clipboard.writeText(share.text);
                                          setBanner({
                                            type: 'success',
                                            message: t('safety.safetyCopiedMsg', 'Shift safety details copied!'),
                                          });
                                        } catch {
                                          // Ignore clipboard permission errors
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                                    >
                                      <Copy className="h-3.5 w-3.5 text-slate-500" />
                                      <span>{t('safety.copySafetyBtn', 'Copy Safety Details')}</span>
                                    </button>
                                  </>
                                )}
                                {empId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEmployerSafetyTarget({
                                        employerId: empId,
                                        employerName: empName,
                                        shiftId: shift._id,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#15803D] transition"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                                    <span>{t('safety.rateEmployerBtn', 'Rate Employer Safety')}</span>
                                  </button>
                                )}
                                {empId &&
                                  (givenReviewsByShift[String(shift._id)] ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                      {t('ratings.ratedPill', {
                                        rating: givenReviewsByShift[String(shift._id)].rating,
                                        defaultValue: `Rated ★ ${givenReviewsByShift[String(shift._id)].rating}`,
                                      })}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPerfRatingTarget({
                                          revieweeId: empId,
                                          revieweeName: empName,
                                          revieweeRole: 'employer',
                                          shiftId: shift._id,
                                        })
                                      }
                                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 transition"
                                    >
                                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                      <span>{t('ratings.rateEmployerBtn', 'Rate Employer (★)')}</span>
                                    </button>
                                  ))}
                                {disputesByShift[String(shift._id)] ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800">
                                    <AlertTriangle className="h-3 w-3 text-rose-600" />
                                    {t(
                                      `dispute.statuses.${disputesByShift[String(shift._id)].status}`,
                                      disputesByShift[String(shift._id)].status
                                    )}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDisputeTarget({
                                        shiftId: shift._id,
                                        jobTitle: shift.title || shift.tradeCategory || 'Urgent Shift',
                                        expectedAmount: Number(shift.payAmount || 0) || 100,
                                      })
                                    }
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition"
                                  >
                                    <AlertTriangle className="h-3 w-3 text-rose-600" />
                                    <span>{t('dispute.reportUnpaidBtn', 'Report Unpaid Salary')}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSafetyCancelTarget({
                                      shiftId: shift._id,
                                      jobTitle: shift.title || shift.tradeCategory,
                                      employerName: empName,
                                    })
                                  }
                                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 transition"
                                >
                                  <span>{t('safety.cancel.triggerBtn', 'Cancel — Unsafe / Uncomfortable')}</span>
                                </button>
                                {empId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSafetyReportTarget({
                                        reportedUserId: empId,
                                        reportedUserName: empName,
                                        shiftId: shift._id,
                                      })
                                    }
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition sm:ml-auto"
                                  >
                                    <ShieldAlert className="h-3 w-3 text-rose-600" />
                                    <span>{t('safety.reportBtn', 'Report')}</span>
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {loadingMyApps ? (
                <WorkerCardGridSkeleton
                  count={4}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                />
              ) : myApplications.length === 0 && claimedShifts.length === 0 ? (
                <EmptyState
                  icon={Briefcase}
                  title={t('worker.noApplicationsTitle', 'No shift applications yet')}
                  description={t(
                    'worker.noApplicationsDesc',
                    'Browse available shifts nearby and apply directly with one tap.'
                  )}
                  actionLabel={t('worker.findShiftsNearby', 'Find Shifts Nearby')}
                  onAction={() => setActiveTab('nearby')}
                  className="rounded-xl border border-dashed border-slate-200/80 bg-white"
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myApplications.map((app) => {
                    const isCompleted = app.status === 'completed';
                    const isCancelledSafely = app.status === 'cancelled_safety';
                    const isConfirmed = app.status === 'accepted' || isCompleted;
                    const alreadyRated = Boolean(app.workerRating?.ratedAt);
                    const empName =
                      app.employer?.employerProfile?.companyName ||
                      app.employer?.name ||
                      'Employer';
                    const empId = app.employer?._id || app.employer;
                    const familyShare = isConfirmed
                      ? buildFamilySafetyShare({
                        workerName: user?.name || '',
                        job: app.job || {},
                        employer: app.employer || {},
                        agreedTerms: app.negotiation?.agreedTerms || null,
                        t,
                      })
                      : null;
                    return (
                      <div key={app._id} className="glass-card p-5 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                {app.job?.title || app.job?.requiredSkill || 'Shift'}
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {empName} • ₹{app.job?.dailyWage?.toLocaleString('en-IN') || '—'}/day
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${isCancelledSafely
                                  ? 'bg-emerald-50 border border-emerald-200 text-[#15803D]'
                                  : isCompleted
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                    : app.status === 'accepted'
                                      ? 'bg-sky-50 border border-sky-200 text-sky-700'
                                      : app.status === 'rejected'
                                        ? 'bg-rose-50 border border-rose-200 text-rose-700'
                                        : 'bg-amber-50 border border-amber-200 text-amber-700'
                                }`}
                            >
                              {isCancelledSafely
                                ? t('safety.cancel.cancelledSafelyBadge', 'Cancelled Safely · Score Protected')
                                : app.status}
                            </span>
                          </div>
                          {isConfirmed && app.job?.exactAddress ? (
                            <div className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 flex items-start gap-2">
                              <MapPin className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="font-bold">{t('safety.addressUnlockedLabel', 'Confirmed Address:')} </span>
                                <span className="break-words">{app.job.exactAddress}</span>
                              </div>
                            </div>
                          ) : app.job?.hasExactAddress && !app.job?.isAddressUnlocked ? (
                            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                              <Lock className="h-3 w-3 text-slate-500" />
                              <span>{t('safety.addressLockedBadge', 'Exact address unlocks after confirmation')}</span>
                            </div>
                          ) : null}
                          {app.voiceNoteUrl && (
                            <div className="mt-3">
                              <CompactAudioPlayer
                                src={app.voiceNoteUrl}
                                duration={app.voiceNoteDuration}
                                label="Your Voice Pitch"
                                variant="compact"
                              />
                            </div>
                          )}
                          <OfferSummaryBlock application={app} viewerRole="applicant" />
                          {(Boolean(app.interviewDetails?.scheduledAt) ||
                            ['shortlisted', 'interview_scheduled', 'offer_sent', 'hired', 'completed'].includes(
                              app.pipelineStage
                            )) && (
                              <ApplicationPipelineStepper
                                pipelineStage={app.pipelineStage}
                                status={app.status}
                                interviewDetails={app.interviewDetails}
                                className="mt-2.5"
                              />
                            )}
                          {app.pairWork?.isPairApplication && (
                            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                              <Users className="h-3 w-3 text-teal-600" />
                              <span>
                                {t('pairWork.myAppPairBadge', {
                                  partnerName: app.pairWork.partnerName || 'Partner',
                                  defaultValue: `Pair Application · With ${app.pairWork.partnerName || 'Partner'}`,
                                })}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                          {app.status === 'pending' && (
                            app.negotiation?.negotiationStatus === 'pending_applicant' ? (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={actingOfferId === app._id}
                                  onClick={() => handleRespondToCounter(app._id, 'accept_counter')}
                                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
                                >
                                  {actingOfferId === app._id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  )}
                                  <span>{t('offer.acceptCounterAction', 'Accept Counter-Offer')}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actingOfferId === app._id}
                                  onClick={() => setEditingOfferApp(app)}
                                  className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span>{t('offer.editReOfferAction', 'Edit & Re-Offer')}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actingOfferId === app._id}
                                  onClick={() => handleRespondToCounter(app._id, 'decline_counter')}
                                  className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 transition disabled:opacity-60"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>{t('offer.declineAction', 'Decline')}</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setEditingOfferApp(app)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                                >
                                  <Handshake className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>{t('offer.updateOfferAction', 'Update Offer')}</span>
                                </button>
                              </div>
                            )
                          )}
                          {isConfirmed && (
                            <ShiftSafetyBar
                              applicationId={app._id}
                              jobTitle={app.job?.title || app.job?.requiredSkill || 'Shift'}
                              employerName={empName}
                              address={
                                app.job?.exactAddress ||
                                [app.job?.city, app.job?.pincode].filter(Boolean).join(', ')
                              }
                              emergencyContact={user?.emergencyContact}
                              session={safetySessionsByApp[String(app._id)] || null}
                              handshake={app.shiftHandshake || null}
                              onSessionChange={upsertSafetySession}
                              onOpenSos={(tgt) => setSosModalTarget(tgt)}
                              onError={(msg) => setBanner({ type: 'error', message: msg })}
                            />
                          )}
                          {isConfirmed && familyShare && (
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={familyShare.whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 transition"
                              >
                                <Share2 className="h-3.5 w-3.5 text-[#16A34A]" />
                                <span>{t('safety.shareWithFamilyBtn', 'Share Shift With Family')}</span>
                              </a>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(familyShare.text);
                                    setBanner({
                                      type: 'success',
                                      message: t('safety.safetyCopiedMsg', 'Shift safety details copied!'),
                                    });
                                  } catch {
                                    // Ignore clipboard permission errors
                                  }
                                }}
                                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                              >
                                <Copy className="h-3.5 w-3.5 text-slate-500" />
                                <span>{t('safety.copySafetyBtn', 'Copy Safety Details')}</span>
                              </button>
                              {empId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEmployerSafetyTarget({
                                      employerId: empId,
                                      employerName: empName,
                                      jobId: app.job?._id || app.job,
                                    })
                                  }
                                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#15803D] transition"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                                  <span>{t('safety.rateEmployerBtn', 'Rate Employer Safety')}</span>
                                </button>
                              )}
                              {empId && !isCancelledSafely &&
                                (givenReviewsByApp[String(app._id)] ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                    {t('ratings.ratedPill', {
                                      rating: givenReviewsByApp[String(app._id)].rating,
                                      defaultValue: `Rated ★ ${givenReviewsByApp[String(app._id)].rating}`,
                                    })}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPerfRatingTarget({
                                        revieweeId: empId,
                                        revieweeName: empName,
                                        revieweeRole: 'employer',
                                        applicationId: app._id,
                                      })
                                    }
                                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 transition"
                                  >
                                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                    <span>{t('ratings.rateEmployerBtn', 'Rate Employer (★)')}</span>
                                  </button>
                                ))}
                              {!isCancelledSafely &&
                                (disputesByApp[String(app._id)] ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800">
                                    <AlertTriangle className="h-3 w-3 text-rose-600" />
                                    {t(
                                      `dispute.statuses.${disputesByApp[String(app._id)].status}`,
                                      disputesByApp[String(app._id)].status
                                    )}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDisputeTarget({
                                        applicationId: app._id,
                                        jobTitle: app.job?.title || app.job?.requiredSkill || 'Shift',
                                        expectedAmount:
                                          Number(app.agreedTerms?.pay) ||
                                          Number(app.job?.dailyWage) ||
                                          100,
                                      })
                                    }
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition"
                                  >
                                    <AlertTriangle className="h-3 w-3 text-rose-600" />
                                    <span>{t('dispute.reportUnpaidBtn', 'Report Unpaid Salary')}</span>
                                  </button>
                                ))}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">
                              Applied {new Date(app.createdAt).toLocaleDateString('en-IN')}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {(isCompleted ||
                                app.pipelineStage === 'completed' ||
                                Boolean(app.shiftHandshake?.endPinVerifiedAt)) && (
                                  <button
                                    type="button"
                                    onClick={() => setCertificateAppId(app._id)}
                                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-[11px] font-bold text-emerald-800 transition"
                                  >
                                    <Award className="h-3.5 w-3.5 text-emerald-600" />
                                    <span>{t('certificate.viewCertBtn', 'View Certificate')}</span>
                                  </button>
                                )}
                              {app.status === 'accepted' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSafetyCancelTarget({
                                      applicationId: app._id,
                                      jobTitle: app.job?.title || app.job?.requiredSkill || 'Shift',
                                      employerName: empName,
                                    })
                                  }
                                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 transition"
                                >
                                  <span>{t('safety.cancel.triggerBtn', 'Cancel — Unsafe / Uncomfortable')}</span>
                                </button>
                              )}
                              {isCompleted && (
                                alreadyRated ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {t('trustProof.alreadyRated', 'Rated')} ({app.workerRating.overall} ★)
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setRatingTargetApp(app)}
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3 py-1.5 text-xs font-bold shadow-xs transition"
                                  >
                                    <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                                    <span>{t('trustProof.rateEmployer', 'Rate Payment & Safety')}</span>
                                  </button>
                                )
                              )}
                              {empId && !isCancelledSafely && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSafetyReportTarget({
                                      reportedUserId: empId,
                                      reportedUserName: empName,
                                      jobId: app.job?._id || app.job,
                                    })
                                  }
                                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition"
                                >
                                  <ShieldAlert className="h-3 w-3 text-rose-600" />
                                  <span>{t('safety.reportBtn', 'Report')}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── GLOBAL FEED tab ─────────────────────────────────────────────────── */}
          {activeTab === 'feed' && <GlobalFeedSection onStartChat={handleStartChat} />}

          {/* ── NOTIFICATIONS tab ───────────────────────────────────────────────── */}
          {activeTab === 'notifications' && <NotificationsSection />}

          {/* ── MESSAGES (1-on-1 Real-Time Chat) tab ────────────────────────────── */}
          {activeTab === 'messages' && (
            <ChatSection
              initialRecipientId={chatRecipientId}
              onRecipientHandled={() => setChatRecipientId(null)}
            />
          )}

          {/* ── WORK PASS & PORTFOLIO tab ──────────────────────────────────────── */}
          {activeTab === 'workpass' && (
            <div className="space-y-5">
              <RateCardWorkPassCard
                user={user}
                updateUser={updateUser}
                onNotify={(type, message) => setBanner({ type, message })}
              />
              <VoiceIntroRecorder
                user={user}
                updateUser={updateUser}
                onNotify={(type, message) => setBanner({ type, message })}
              />
              <WorkSamplesManager
                user={user}
                updateUser={updateUser}
                onNotify={(type, message) => setBanner({ type, message })}
              />
            </div>
          )}

          {/* ── MY PROFILE tab ──────────────────────────────────────────────────── */}
          {activeTab === 'profile' && (
            <WorkerProfileSection
              user={user}
              updateUser={updateUser}
              onSaved={() => fetchNearbyJobs()}
              onNotify={(type, message) => setBanner({ type, message })}
            />
          )}
        </div>

        {/* Worker -> Employer Mutual Rating Modal */}
        <ShiftRatingModal
          isOpen={Boolean(ratingTargetApp)}
          onClose={() => setRatingTargetApp(null)}
          mode="rateEmployer"
          targetName={
            ratingTargetApp?.employer?.employerProfile?.companyName ||
            ratingTargetApp?.employer?.name ||
            'Employer'
          }
          shiftTitle={ratingTargetApp?.job?.title || ratingTargetApp?.job?.requiredSkill || ''}
          onSubmit={handleSubmitEmployerRating}
        />

        {/* ── Skills & Trades Edit Modal ────────────────────────────────────────── */}
        {skillsModalOpen && (
          <ModalPortal onClose={() => setSkillsModalOpen(false)}>
            <div
              onClick={() => setSkillsModalOpen(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-2xl rounded-2xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
              >
                <button
                  onClick={() => setSkillsModalOpen(false)}
                  className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 transition"
                  aria-label={t('common.close', 'Close')}
                >
                  <X className="h-5 w-5" />
                </button>

                <h3 className="text-lg font-bold text-stone-900 pb-2 border-b border-stone-100">
                  {t('worker.updateTrackSkills')}
                </h3>

                {/* Track Selector inside Modal */}
                <div className="mt-4 mb-4">
                  <label className="text-xs font-semibold uppercase text-stone-500 tracking-wide block mb-2">
                    {t('auth.workTrackPreference')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingWorkerType('local')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${editingWorkerType === 'local'
                        ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                    >
                      <Hammer className="h-3.5 w-3.5" />
                      {t('worker.localTrack')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingWorkerType('skilled')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${editingWorkerType === 'skilled'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                    >
                      <Laptop className="h-3.5 w-3.5" />
                      {t('worker.skilledTrack')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingWorkerType('both')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${editingWorkerType === 'both'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {t('worker.dualTrack')}
                    </button>
                  </div>
                </div>

                {/* Modal Catalog Tabs */}
                <div className="flex gap-2 border-b border-stone-200 mb-4">
                  <button
                    type="button"
                    onClick={() => setEditTrackTab('trades')}
                    className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold border-b-2 transition ${editTrackTab === 'trades'
                      ? 'border-amber-600 text-amber-900'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                      }`}
                  >
                    <Hammer className="h-3.5 w-3.5" />
                    {t('worker.trackLocalBtn')} ({editingTrades.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTrackTab('skills')}
                    className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold border-b-2 transition ${editTrackTab === 'skills'
                      ? 'border-indigo-600 text-indigo-900'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                      }`}
                  >
                    <Laptop className="h-3.5 w-3.5" />
                    {t('worker.trackSkilledBtn')} ({editingSkills.length})
                  </button>
                </div>

                {editTrackTab === 'trades' ? (
                  <LocalTradeSelector
                    selectedTrades={editingTrades}
                    onChange={setEditingTrades}
                  />
                ) : (
                  <WorkerCourseSelector
                    selectedCourses={editingSkills}
                    onChange={setEditingSkills}
                  />
                )}

                {/* Workplace / Company Autocomplete inside modal */}
                <div className="mt-5 rounded-2xl border border-stone-200/90 bg-stone-50/50 p-3.5">
                  <CompanyAutocompleteSelector
                    value={editingCompany}
                    selectedIndustry={editingCompanyIndustry}
                    onChange={(selected) => {
                      if (typeof selected === 'string') {
                        setEditingCompany(selected);
                        setEditingCompanyIndustry('');
                      } else if (selected) {
                        setEditingCompany(selected.name || '');
                        setEditingCompanyIndustry(selected.industry || '');
                      } else {
                        setEditingCompany('');
                        setEditingCompanyIndustry('');
                      }
                    }}
                    label={t('profile.workplaceOptional', 'Current or Previous Workplace (Optional)')}
                    placeholder={t('profile.workerCompanyPlaceholder', 'Search company (e.g. TCS, Swiggy, L&T, DMart)...')}
                    allowFresher={true}
                    allowLocalBusiness={true}
                  />
                </div>

                <div className="mt-5 flex justify-end gap-3 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setSkillsModalOpen(false)}
                    className="rounded-2xl border border-stone-200 bg-stone-100 hover:bg-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 transition"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveProfileSkills}
                    disabled={skillsSaving || (editingTrades.length === 0 && editingSkills.length === 0)}
                    className="flex items-center gap-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition"
                  >
                    {skillsSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t('worker.saveProfile')} ({editingTrades.length + editingSkills.length})
                  </button>
                </div>
              </div>
            </div>
          </ModalPortal>
        )}
        {/* Read-Only Tamper-Proof Performance Scorecard Preview */}
        <PerformanceScorecardModal
          isOpen={scorecardModalOpen}
          userId={user?._id}
          onClose={() => setScorecardModalOpen(false)}
          onNavigateAction={() => setActiveTab('profile')}
        />
        {/* Apply + Custom Offer / Voice-First Modal */}
        <OfferNegotiationModal
          mode="apply"
          job={applyModalJob}
          user={user}
          enableVoicePitch={true}
          isOpen={Boolean(applyModalJob)}
          onClose={() => setApplyModalJob(null)}
          onSubmit={handleApply}
        />
        {/* Applicant Update Offer Modal */}
        <OfferNegotiationModal
          mode="update"
          application={editingOfferApp}
          user={user}
          isOpen={Boolean(editingOfferApp)}
          onClose={() => setEditingOfferApp(null)}
          onSubmit={handleUpdateApplicantOffer}
        />
        <EmployerSafetyModal
          isOpen={Boolean(employerSafetyTarget)}
          employerId={employerSafetyTarget?.employerId}
          employerName={employerSafetyTarget?.employerName}
          jobId={employerSafetyTarget?.jobId}
          shiftId={employerSafetyTarget?.shiftId}
          onClose={() => setEmployerSafetyTarget(null)}
          onSubmitted={() => {
            setBanner({
              type: 'success',
              message: t('safety.safetyRatingSuccess', 'Employer safety rating submitted!'),
            });
            fetchMyApplications();
            fetchClaimedShifts();
          }}
        />
        <SafetyReportModal
          isOpen={Boolean(safetyReportTarget)}
          reportedUserId={safetyReportTarget?.reportedUserId}
          reportedUserName={safetyReportTarget?.reportedUserName}
          jobId={safetyReportTarget?.jobId}
          shiftId={safetyReportTarget?.shiftId}
          onClose={() => setSafetyReportTarget(null)}
          onSubmitted={(res) => {
            setBanner({
              type: 'success',
              message:
                res?.message ||
                t('safety.reportSubmittedToast', 'Safety report submitted to Admins.'),
            });
          }}
        />
        <SosEmergencyModal
          isOpen={Boolean(sosModalTarget)}
          target={sosModalTarget}
          emergencyContact={user?.emergencyContact}
          onClose={() => setSosModalTarget(null)}
          onSosTriggered={(session) => {
            upsertSafetySession(session);
            setBanner({
              type: 'error',
              message: t('safety.sos.sosSentTitle', 'SOS Sent — Admins Alerted'),
            });
          }}
        />
        <SafetyCancelModal
          isOpen={Boolean(safetyCancelTarget)}
          target={safetyCancelTarget}
          onClose={() => setSafetyCancelTarget(null)}
          onCancelled={() => {
            const targetAppId = safetyCancelTarget?.applicationId;
            const targetShiftId = safetyCancelTarget?.shiftId;
            if (targetAppId) {
              setMyApplications((prev) =>
                prev.map((a) =>
                  String(a._id) === String(targetAppId)
                    ? { ...a, status: 'cancelled_safety', safetyCancelled: true }
                    : a
                )
              );
            }
            if (targetShiftId) {
              setClaimedShifts((prev) =>
                prev.map((s) =>
                  String(s._id) === String(targetShiftId)
                    ? { ...s, isSafetyCancelledByMe: true, exactAddress: undefined }
                    : s
                )
              );
            }
            setBanner({
              type: 'success',
              message: t(
                'safety.cancel.successToast',
                'Shift cancelled safely. Your Reliability Score was not affected.'
              ),
            });
          }}
        />
        <PaymentDisputeModal
          target={disputeTarget}
          onClose={() => setDisputeTarget(null)}
          onNotify={(type, message) => setBanner({ type, message })}
          onSubmitted={(dispute) => {
            if (!dispute) return;
            if (dispute.applicationId) {
              setDisputesByApp((prev) => ({ ...prev, [String(dispute.applicationId)]: dispute }));
            }
            if (dispute.shiftId) {
              setDisputesByShift((prev) => ({ ...prev, [String(dispute.shiftId)]: dispute }));
            }
          }}
        />
        <PerformanceRatingModal
          target={perfRatingTarget}
          onClose={() => setPerfRatingTarget(null)}
          onNotify={(type, message) => setBanner({ type, message })}
          onSubmitted={(review) => {
            if (!review) return;
            if (review.applicationId) {
              setGivenReviewsByApp((prev) => ({ ...prev, [String(review.applicationId)]: review }));
            }
            if (review.shiftId) {
              setGivenReviewsByShift((prev) => ({ ...prev, [String(review.shiftId)]: review }));
            }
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
