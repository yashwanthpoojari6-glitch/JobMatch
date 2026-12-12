import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import API from '../api/axios';
import JobCard from '../components/JobCard';
import CollegeAutocompleteSelector from '../components/CollegeAutocompleteSelector';
import CustomSelect from '../components/CustomSelect';
import SidebarLayout from '../components/SidebarLayout';
import StudentProfileSection from '../components/profiles/StudentProfileSection';
import StudentOverview from '../components/dashboard/StudentOverview';
import StudentResumeCard from '../components/StudentResumeCard';
import OfferNegotiationModal from '../components/OfferNegotiationModal';
import OfferSummaryBlock from '../components/OfferSummaryBlock';
import EmployerSafetyModal from '../components/EmployerSafetyModal';
import SafetyReportModal from '../components/SafetyReportModal';
import ShiftSafetyBar from '../components/ShiftSafetyBar';
import SosEmergencyModal from '../components/SosEmergencyModal';
import SafetyCancelModal from '../components/SafetyCancelModal';
import PaymentDisputeModal from '../components/PaymentDisputeModal';
import PerformanceRatingModal from '../components/PerformanceRatingModal';
import { countActiveDisputes } from '../utils/notificationNav';
import { buildFamilySafetyShare } from '../utils/safetyShare';
import EmptyState from '../components/EmptyState';
import PerformanceScorecardModal from '../components/PerformanceScorecardModal';
import UserAvatar from '../components/UserAvatar';
import { JobCardGridSkeleton } from '../components/SkeletonCards';
import GlobalFeedSection from '../components/GlobalFeedSection';
import ChatSection from '../components/ChatSection';
import NotificationsSection from '../components/NotificationsSection';
import FollowButton from '../components/FollowButton';
import ApplicationPipelineStepper from '../components/ApplicationPipelineStepper';
import CertificateModal from '../components/CertificateModal';
import FileDropzone from '../components/FileDropzone';
import AnalyticsPanel from '../components/AnalyticsPanel';
import ModalPortal from '../components/ModalPortal';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { getPublicDisplayName } from '../utils/displayName';
import { toTitleCase } from '../utils/textFormat';
import {
  DEGREE_CATEGORIES,
  GRADUATION_YEARS,
  getSpecializationsForDegree,
  formatDegreeDisplay,
  ALL_CATEGORIES,
  DEFAULT_CATEGORY,
} from '../constants/degreeCatalog';
import {
  Trophy,
  Code2,
  FolderGit2,
  Award,
  Sparkles,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
  Heart,
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Star,
  Loader2,
  Calendar,
  Flame,
  Briefcase,
  X,
  Edit3,
  RefreshCw,
  ShieldCheck,
  Users,
  ShieldAlert,
  Lock,
  Share2,
  MapPin,
  Link as LinkIcon,
  Copy,
  Check,
  Link2Off,
  User as UserIcon,
  LayoutGrid,
  Globe,
  MessageSquare,
  Bell,
  Handshake,
  XCircle,
  Laptop,
  BarChart3,
} from 'lucide-react';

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

// Rich option objects for CustomSelect (dotColor adds the status indicator)
const AVAILABILITY_SELECT_OPTIONS = [
  { value: 'Open to Internships', label: 'Open to Internships', dotColor: '#10b981' },
  { value: 'Open to Full-Time', label: 'Open to Full-Time', dotColor: '#3b82f6' },
  { value: 'Freelance / Projects', label: 'Freelance / Projects', dotColor: '#f59e0b' },
  { value: 'Not Looking', label: 'Not Looking', dotColor: '#94a3b8' },
];

const ARENA_AVAIL_SELECT_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  ...AVAILABILITY_SELECT_OPTIONS,
];

export default function StudentDashboard() {
  const { t } = useTranslation();
  const { user, login, token, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const socketCtx = useSocket();
  const totalUnreadMessages = socketCtx?.totalUnreadMessages || 0;
  const unreadNotificationsCount = socketCtx?.unreadNotificationsCount || 0;
  const pendingFollowRequestsCount = socketCtx?.pendingFollowRequestsCount || 0;

  // Active dashboard tab: 'overview' | 'portfolio' | 'arena' | 'jobs' | 'feed' | 'notifications' | 'messages' | 'profile'
  const [activeTab, setActiveTab] = useState(() => {
    if (searchParams.get('chatWith')) return 'messages';
    const tabParam = searchParams.get('tab');
    const validTabs = new Set(['overview', 'portfolio', 'arena', 'jobs', 'applications', 'feed', 'notifications', 'messages', 'profile']);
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
    const validTabs = new Set(['overview', 'portfolio', 'arena', 'jobs', 'applications', 'feed', 'notifications', 'messages', 'profile']);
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

  // Student Profile state (initialized from auth user)
  const [profile, setProfile] = useState(user?.studentProfile || {});

  // Toast feedback banner
  const [banner, setBanner] = useState(null);

  // Modals
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [addProjectModal, setAddProjectModal] = useState(false);
  const [addAchievementModal, setAddAchievementModal] = useState(false);
  const [peerPortfolioModal, setPeerPortfolioModal] = useState(null);
  const [scorecardModalOpen, setScorecardModalOpen] = useState(false);

  // Cascading degree selectors for Edit Profile modal
  const [editCategory, setEditCategory] = useState(profile.programCategory || DEFAULT_CATEGORY);
  const [editDegreeTitle, setEditDegreeTitle] = useState(
    profile.degreeTitle || DEGREE_CATEGORIES[DEFAULT_CATEGORY][0]
  );
  const [editSpecialization, setEditSpecialization] = useState(
    profile.specialization || 'General / Standard'
  );

  // Form states for modals
  const [profileForm, setProfileForm] = useState({
    college: profile.college || '',
    collegeState: profile.collegeState || '',
    university: profile.university || '',
    degree: profile.degree || '',
    graduationYear: profile.graduationYear || '',
    cgpa: profile.cgpa || '',
    headline: profile.headline || '',
    skills: (profile.skills || []).join(', '),
    availability: profile.availability || 'Open to Internships',
    leetcodeUsername: profile.leetcode?.username || profile.codingProfiles?.leetcodeUsername || '',
    // Note: leetcodeEasy/Medium/Hard are intentionally omitted — counts only come from verified sync
    // Note: githubUrl is managed via 2-step GitHub verification, not editable here
    linkedinUrl: profile.codingProfiles?.linkedinUrl || '',
    hackerrankUrl: profile.codingProfiles?.hackerrankUrl || '',
    resumeUrl: profile.codingProfiles?.resumeUrl || '',
  });

  const [projectForm, setProjectForm] = useState({
    title: '',
    description: '',
    techStack: '',
    repoUrl: '',
    liveUrl: '',
  });

  const [achievementForm, setAchievementForm] = useState({
    title: '',
    issuer: '',
    year: '',
    credentialUrl: '',
  });
  const [achievementFile, setAchievementFile] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  // LeetCode verification & sync state
  const [lcSyncInput, setLcSyncInput] = useState('');
  const [lcVerificationCode, setLcVerificationCode] = useState('');
  const [lcPendingUsername, setLcPendingUsername] = useState('');
  const [lcVerificationUrl, setLcVerificationUrl] = useState('');
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [lcSyncing, setLcSyncing] = useState(false);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [lcSyncError, setLcSyncError] = useState('');
  const [lcSyncSuccess, setLcSyncSuccess] = useState('');
  const [codeMissingNotice, setCodeMissingNotice] = useState(false);

  // GitHub verification & sync state
  const [ghSyncInput, setGhSyncInput] = useState('');
  const [ghVerificationCode, setGhVerificationCode] = useState('');
  const [ghPendingUsername, setGhPendingUsername] = useState('');
  const [ghVerificationUrl, setGhVerificationUrl] = useState('');
  const [isGeneratingGhCode, setIsGeneratingGhCode] = useState(false);
  const [ghCodeCopied, setGhCodeCopied] = useState(false);
  const [ghSyncing, setGhSyncing] = useState(false);
  const [isUnlinkingGh, setIsUnlinkingGh] = useState(false);
  const [ghSyncError, setGhSyncError] = useState('');
  const [ghSyncSuccess, setGhSyncSuccess] = useState('');
  const [ghCodeMissingNotice, setGhCodeMissingNotice] = useState(false);

  // LinkedIn cross-link verification & sync state
  const [liSyncInput, setLiSyncInput] = useState('');
  const [liSyncing, setLiSyncing] = useState(false);
  const [isUnlinkingLi, setIsUnlinkingLi] = useState(false);
  const [liSyncError, setLiSyncError] = useState('');
  const [liSyncSuccess, setLiSyncSuccess] = useState('');

  // Technical Skills Manager state
  const [newSkillInput, setNewSkillInput] = useState('');
  const [savingSkills, setSavingSkills] = useState(false);

  const SUGGESTED_SKILLS = [
    'React',
    'Node.js',
    'Python',
    'Java',
    'C++',
    'TypeScript',
    'SQL',
    'MongoDB',
    'Docker',
    'AWS',
    'Next.js',
    'Tailwind CSS',
  ];

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingArena, setLoadingArena] = useState(false);
  const [arenaPeriod, setArenaPeriod] = useState('weekly'); // 'weekly' | 'alltime'
  const [arenaMeta, setArenaMeta] = useState({
    weekKey: '',
    nextResetLabel: 'Resets Monday 12:00 AM IST',
    lastWeekChampion: null,
  });
  const [arenaSearch, setArenaSearch] = useState('');
  const [arenaSkillFilter, setArenaSkillFilter] = useState('');
  const [arenaAvailFilter, setArenaAvailFilter] = useState('all');
  const [endorsingId, setEndorsingId] = useState(null);

  // Open Jobs Feed state
  const [jobs, setJobs] = useState([]);
  const [jobSearch, setJobSearch] = useState('');
  const [jobsLoading, setJobsLoading] = useState(false);
  const [wfhOnly, setWfhOnly] = useState(false);
  const [careerRestartOnly, setCareerRestartOnly] = useState(false);
  const [bestMatchSort, setBestMatchSort] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());
  const [myApplications, setMyApplications] = useState([]);
  const [loadingMyApps, setLoadingMyApps] = useState(false);
  const [editingOfferApp, setEditingOfferApp] = useState(null);
  const [actingOfferId, setActingOfferId] = useState(null);
  const [employerSafetyTarget, setEmployerSafetyTarget] = useState(null);
  const [safetyReportTarget, setSafetyReportTarget] = useState(null);
  const [safetySessionsByApp, setSafetySessionsByApp] = useState({});
  const [sosModalTarget, setSosModalTarget] = useState(null);
  const [safetyCancelTarget, setSafetyCancelTarget] = useState(null);
  const [disputesByApp, setDisputesByApp] = useState({});
  const [givenReviewsByApp, setGivenReviewsByApp] = useState({});
  const [disputeTarget, setDisputeTarget] = useState(null);
  const [perfRatingTarget, setPerfRatingTarget] = useState(null);
  const [certificateAppId, setCertificateAppId] = useState(null);
  const activeDisputesCount = countActiveDisputes(Object.values(disputesByApp));
  const notifBadgeCount =
    Math.max(unreadNotificationsCount, pendingFollowRequestsCount) + activeDisputesCount;

  const upsertSafetySession = (session) => {
    if (!session || !session.applicationId) return;
    setSafetySessionsByApp((prev) => ({
      ...prev,
      [String(session.applicationId)]: session,
    }));
  };
  const [appliedJobIds, setAppliedJobIds] = useState(() => {
    try {
      const stored = localStorage.getItem(`applied_jobs_${user?._id}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Auto-dismiss banner
  useEffect(() => {
    if (banner) {
      const timer = setTimeout(() => setBanner(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [banner]);

  // Auto-dismiss LeetCode sync success banner after 4s
  useEffect(() => {
    if (lcSyncSuccess) {
      const timer = setTimeout(() => setLcSyncSuccess(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [lcSyncSuccess]);

  // Auto-dismiss GitHub sync success banner after 4s
  useEffect(() => {
    if (ghSyncSuccess) {
      const timer = setTimeout(() => setGhSyncSuccess(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [ghSyncSuccess]);

  // Auto-dismiss LinkedIn sync success banner after 4s
  useEffect(() => {
    if (liSyncSuccess) {
      const timer = setTimeout(() => setLiSyncSuccess(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [liSyncSuccess]);

  const [syncedStudentUser, setSyncedStudentUser] = useState(user);
  if (user && user !== syncedStudentUser) {
    setSyncedStudentUser(user);
    if (user.studentProfile) {
      setProfile(user.studentProfile);
      const lcData = user.studentProfile.leetcode || {};
      if ((lcData.pendingUsername || lcData.verificationCode) && !lcData.ownershipVerified) {
        setLcPendingUsername(lcData.pendingUsername || '');
      }
      const ghData = user.studentProfile.github || {};
      if ((ghData.pendingUsername || ghData.verificationCode) && !ghData.ownershipVerified) {
        setGhPendingUsername(ghData.pendingUsername || '');
      }
    }
  }

  // Fetch Leaderboard
  const fetchLeaderboard = useCallback(async () => {
    setLoadingArena(true);
    try {
      const params = { period: arenaPeriod };
      if (arenaSearch.trim()) params.search = arenaSearch.trim();
      if (arenaSkillFilter.trim()) params.skill = arenaSkillFilter.trim();
      if (arenaAvailFilter !== 'all') params.availability = arenaAvailFilter;

      const res = await API.get('/students/leaderboard', { params });
      if (res.data?.success) {
        setLeaderboard(res.data.students || res.data.data || []);
        setArenaMeta({
          weekKey: res.data.weekKey || '',
          nextResetLabel: res.data.nextResetLabel || 'Resets Monday 12:00 AM IST',
          lastWeekChampion: res.data.lastWeekChampion || null,
        });
      }
    } catch (err) {
      console.error('FetchLeaderboard Error:', err);
    } finally {
      setLoadingArena(false);
    }
  }, [arenaPeriod, arenaSearch, arenaSkillFilter, arenaAvailFilter]);

  useEffect(() => {
    let cancelled = false;
    const loadLeaderboard = async () => {
      try {
        const params = { period: arenaPeriod };
        if (arenaSearch.trim()) params.search = arenaSearch.trim();
        if (arenaSkillFilter.trim()) params.skill = arenaSkillFilter.trim();
        if (arenaAvailFilter !== 'all') params.availability = arenaAvailFilter;

        const res = await API.get('/students/leaderboard', { params });
        if (!cancelled && res.data?.success) {
          setLeaderboard(res.data.students || res.data.data || []);
          setArenaMeta({
            weekKey: res.data.weekKey || '',
            nextResetLabel: res.data.nextResetLabel || 'Resets Monday 12:00 AM IST',
            lastWeekChampion: res.data.lastWeekChampion || null,
          });
        }
      } catch (err) {
        console.error('FetchLeaderboard Error:', err);
      } finally {
        if (!cancelled) setLoadingArena(false);
      }
    };
    loadLeaderboard();
    return () => {
      cancelled = true;
    };
  }, [arenaPeriod, arenaSearch, arenaSkillFilter, arenaAvailFilter]);

  // Fetch Jobs & Bookmarks for Tab 3
  useEffect(() => {
    if (activeTab !== 'jobs') return;
    let cancelled = false;
    const loadJobs = async () => {
      try {
        const params = { radiusKm: 50 };
        if (wfhOnly) params.workMode = 'wfh_all';
        if (careerRestartOnly) params.careerRestartFriendly = 'true';
        if (bestMatchSort) params.sort = 'best_match';
        const res = await API.get('/jobs/nearby', { params });
        if (!cancelled && res.data?.success) {
          setJobs(res.data.data || []);
        }
        const savedRes = await API.get('/jobs/saved');
        if (!cancelled && savedRes.data?.success) {
          setBookmarkedIds(new Set((savedRes.data.data || []).map((j) => j._id)));
        }
      } catch (err) {
        console.error('FetchJobs Error:', err);
      } finally {
        if (!cancelled) setJobsLoading(false);
      }
    };
    loadJobs();
    return () => {
      cancelled = true;
    };
  }, [activeTab, wfhOnly, careerRestartOnly, bestMatchSort]);

  const fetchMyApplications = async () => {
    setLoadingMyApps(true);
    try {
      const res = await API.get('/applications/my');
      if (res.data?.success) {
        setMyApplications(res.data.data || []);
      }
    } catch (err) {
      console.error('Student fetchMyApplications Error:', err);
    } finally {
      setLoadingMyApps(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      API.get('/applications/my'),
      API.get('/safety/my-sessions'),
      API.get('/disputes/my'),
      API.get('/reviews/my-given'),
    ]).then(([appsRes, sessionsRes, disputesRes, reviewsRes]) => {
      if (cancelled) return;
      if (appsRes.status === 'fulfilled' && appsRes.value.data?.success) {
        setMyApplications(appsRes.value.data.data || []);
      }
      if (sessionsRes.status === 'fulfilled' && sessionsRes.value.data?.success) {
        setSafetySessionsByApp(sessionsRes.value.data.byApplicationId || {});
      }
      if (disputesRes.status === 'fulfilled' && disputesRes.value.data?.success) {
        setDisputesByApp(disputesRes.value.data.byApplicationId || {});
      }
      if (reviewsRes.status === 'fulfilled' && reviewsRes.value.data?.success) {
        setGivenReviewsByApp(reviewsRes.value.data.byApplicationId || {});
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  // Current student rank in leaderboard
  const myRank = leaderboard.find((s) => s._id === user?._id)?.rank || '-';

  // ---------------------------------------------------------------------------
  // Action Handlers
  // ---------------------------------------------------------------------------
  const handleAvailabilityChange = async (newAvailability) => {
    try {
      const res = await API.put('/students/profile', { availability: newAvailability });
      if (res.data?.success) {
        setProfile((prev) => ({ ...prev, availability: newAvailability }));
        const updatedUser = { ...user, studentProfile: { ...profile, availability: newAvailability } };
        if (updateUser) {
          updateUser(updatedUser);
        } else if (login && user) {
          login(updatedUser, token || localStorage.getItem('token'));
        }
        setBanner({ type: 'success', message: `Status updated to "${newAvailability}".` });
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to update status.' });
    }
  };

  // ---------------------------------------------------------------------------
  // Technical Skills Dynamic Actions
  // ---------------------------------------------------------------------------
  const handleSaveSkills = async (updatedSkills) => {
    setSavingSkills(true);
    try {
      const res = await API.put('/students/profile', { skills: updatedSkills });
      if (res.data?.success) {
        const updated = res.data.data.studentProfile;
        setProfile((prev) => ({ ...prev, skills: updated.skills }));
        const updatedUser = { ...user, studentProfile: { ...profile, skills: updated.skills } };
        if (updateUser) {
          updateUser(updatedUser);
        } else if (login && user) {
          login(updatedUser, token || localStorage.getItem('token'));
        }
        setBanner({ type: 'success', message: 'Technical skills saved and updated live!' });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update skills.',
      });
    } finally {
      setSavingSkills(false);
    }
  };

  const handleAddSkill = (skillToAdd) => {
    const raw = typeof skillToAdd === 'string' ? skillToAdd : newSkillInput;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const currentSkills = profile.skills || [];
    if (currentSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setBanner({ type: 'error', message: `Skill "${trimmed}" is already added.` });
      setNewSkillInput('');
      return;
    }
    const next = [...currentSkills, trimmed];
    setNewSkillInput('');
    handleSaveSkills(next);
  };

  const handleRemoveSkill = (skillToRemove) => {
    const currentSkills = profile.skills || [];
    const next = currentSkills.filter((s) => s !== skillToRemove);
    handleSaveSkills(next);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        college: profileForm.college,
        collegeState: profileForm.collegeState,
        university: profileForm.university,
        degree: formatDegreeDisplay(editDegreeTitle, editSpecialization),
        programCategory: editCategory,
        degreeTitle: editDegreeTitle,
        specialization: editSpecialization,
        graduationYear: profileForm.graduationYear ? Number(profileForm.graduationYear) : undefined,
        cgpa: profileForm.cgpa,
        headline: profileForm.headline,
        skills: profileForm.skills.split(',').map((s) => s.trim()).filter(Boolean),
        availability: profileForm.availability,
        codingProfiles: {
          leetcodeUsername: profileForm.leetcodeUsername,
          // NOTE: leetcodeEasy/Medium/Hard are NEVER sent manually —
          // they are set only by the verified /api/students/leetcode/sync endpoint.
          // NOTE: githubUrl is now managed via /api/students/github/sync (2-step verified)
          linkedinUrl: profileForm.linkedinUrl,
          hackerrankUrl: profileForm.hackerrankUrl,
          resumeUrl: profileForm.resumeUrl,
        },
      };

      const res = await API.put('/students/profile', payload);
      if (res.data?.success) {
        const updated = res.data.data.studentProfile;
        setProfile(updated);
        const updatedUser = { ...user, studentProfile: updated };
        if (updateUser) {
          updateUser(updatedUser);
        } else if (login && user) {
          login(updatedUser, token || localStorage.getItem('token'));
        }
        setEditProfileModal(false);
        setBanner({ type: 'success', message: 'Profile & coding stats updated (+Score recalculation)!' });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to update profile.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddProject = async (e) => {
    e.preventDefault();
    if (!projectForm.title.trim()) return;
    setSubmitting(true);
    try {
      const res = await API.post('/students/projects', {
        title: projectForm.title,
        description: projectForm.description,
        techStack: projectForm.techStack.split(',').map((s) => s.trim()).filter(Boolean),
        repoUrl: projectForm.repoUrl,
        liveUrl: projectForm.liveUrl,
      });

      if (res.data?.success) {
        setProfile((prev) => ({
          ...prev,
          projects: res.data.data.projects,
          arenaScore: res.data.data.arenaScore,
        }));
        setProjectForm({ title: '', description: '', techStack: '', repoUrl: '', liveUrl: '' });
        setAddProjectModal(false);
        setBanner({ type: 'success', message: 'Project published! (+50 Arena XP)' });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to add project.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProject = async (projectId) => {
    if (!window.confirm('Delete this project?')) return;
    try {
      const res = await API.delete(`/students/projects/${projectId}`);
      if (res.data?.success) {
        setProfile((prev) => ({
          ...prev,
          projects: res.data.data.projects,
          arenaScore: res.data.data.arenaScore,
        }));
        setBanner({ type: 'success', message: 'Project removed.' });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to delete project.' });
    }
  };

  const handleAddAchievement = async (e) => {
    e.preventDefault();
    if (!achievementForm.title.trim()) return;
    setSubmitting(true);
    try {
      let payload = achievementForm;
      if (achievementFile) {
        const fd = new FormData();
        fd.append('title', achievementForm.title);
        fd.append('issuer', achievementForm.issuer || '');
        fd.append('year', achievementForm.year || '');
        fd.append('credentialUrl', achievementForm.credentialUrl || '');
        fd.append('credentialFile', achievementFile);
        payload = fd;
      }
      const res = await API.post('/students/achievements', payload);
      if (res.data?.success) {
        setProfile((prev) => ({
          ...prev,
          achievements: res.data.data.achievements,
          arenaScore: res.data.data.arenaScore,
        }));
        setAchievementForm({ title: '', issuer: '', year: '', credentialUrl: '' });
        setAchievementFile(null);
        setAddAchievementModal(false);
        setBanner({ type: 'success', message: 'Achievement added! (+30 Arena XP)' });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to add achievement.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAchievement = async (achievementId) => {
    if (!window.confirm('Delete this achievement?')) return;
    try {
      const res = await API.delete(`/students/achievements/${achievementId}`);
      if (res.data?.success) {
        setProfile((prev) => ({
          ...prev,
          achievements: res.data.data.achievements,
          arenaScore: res.data.data.arenaScore,
        }));
        setBanner({ type: 'success', message: 'Achievement removed.' });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to delete achievement.' });
    }
  };

  const handleEndorse = async (targetStudentId) => {
    setEndorsingId(targetStudentId);
    try {
      const res = await API.post(`/students/${targetStudentId}/endorse`);
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message });
        fetchLeaderboard();
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to endorse student.' });
    } finally {
      setEndorsingId(null);
    }
  };

  const [applyTargetJob, setApplyTargetJob] = useState(null);

  const handleOpenApplyModal = (jobId) => {
    const foundJob = jobs.find((j) => String(j._id) === String(jobId));
    if (foundJob) {
      setApplyTargetJob(foundJob);
    } else {
      handleApply(jobId);
    }
  };

  const handleApplySubmitted = (jobId) => {
    setAppliedJobIds((prev) => {
      const updated = prev.includes(jobId) ? prev : [...prev, jobId];
      localStorage.setItem(`applied_jobs_${user?._id}`, JSON.stringify(updated));
      return updated;
    });
    fetchMyApplications();
    setBanner({ type: 'success', message: 'Application submitted to employer!' });
  };

  const handleModalApplySubmit = async (payload) => {
    let res;
    if (payload.customPdfFile) {
      const formData = new FormData();
      formData.append('jobId', String(payload.jobId));
      if (payload.coverNote) formData.append('coverNote', payload.coverNote);
      if (payload.negotiation?.hasCustomOffer) {
        formData.append('negotiation', JSON.stringify(payload.negotiation));
      }
      if (payload.pairWork?.isPairApplication) {
        formData.append('pairWork', JSON.stringify(payload.pairWork));
      }
      formData.append('resume', payload.customPdfFile);
      res = await API.post('/applications', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } else {
      res = await API.post('/applications', {
        jobId: payload.jobId,
        coverNote: payload.coverNote || '',
        attachProfileResume: Boolean(payload.attachProfileResume),
        ...(payload.negotiation?.hasCustomOffer ? { negotiation: payload.negotiation } : {}),
        ...(payload.pairWork?.isPairApplication ? { pairWork: payload.pairWork } : {}),
      });
    }

    if (res.data?.success) {
      handleApplySubmitted(payload.jobId);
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

  const handleApply = async (jobId) => {
    try {
      const res = await API.post('/applications', { jobId });
      if (res.data?.success) {
        setAppliedJobIds((prev) => {
          const updated = [...prev, jobId];
          localStorage.setItem(`applied_jobs_${user?._id}`, JSON.stringify(updated));
          return updated;
        });
        setBanner({ type: 'success', message: 'Application submitted to employer!' });
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Failed to apply.' });
    }
  };

  const handleBookmark = async (jobId) => {
    try {
      const res = await API.post(`/jobs/${jobId}/bookmark`);
      if (res.data?.success) {
        setBanner({ type: 'success', message: res.data.message });
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          if (next.has(jobId)) next.delete(jobId);
          else next.add(jobId);
          return next;
        });
      }
    } catch (err) {
      setBanner({ type: 'error', message: err.response?.data?.message || 'Bookmark failed.' });
    }
  };

  // LeetCode calculations & verification status
  const lc = profile.leetcode || {};
  const cp = profile.codingProfiles || {};
  const isLcVerifiedOwner = Boolean(lc.ownershipVerified || cp.leetcodeVerified);
  const lcUsername = (isLcVerifiedOwner ? (lc.username || cp.leetcodeUsername) : '') || '';
  const easy = lc.easySolved !== undefined ? lc.easySolved : (cp.leetcodeEasy || 0);
  const medium = lc.mediumSolved !== undefined ? lc.mediumSolved : (cp.leetcodeMedium || 0);
  const hard = lc.hardSolved !== undefined ? lc.hardSolved : (cp.leetcodeHard || 0);
  const totalSolved = lc.totalSolved !== undefined ? lc.totalSolved : (cp.leetcodeTotal || (easy + medium + hard));
  const easyPct = totalSolved > 0 ? (easy / totalSolved) * 100 : 0;
  const medPct = totalSolved > 0 ? (medium / totalSolved) * 100 : 0;
  const hardPct = totalSolved > 0 ? (hard / totalSolved) * 100 : 0;
  const lcLastSync = (lc.lastSyncedAt || cp.leetcodeLastSyncedAt) ? new Date(lc.lastSyncedAt || cp.leetcodeLastSyncedAt) : null;
  const lcRanking = lc.ranking !== undefined ? lc.ranking : (cp.leetcodeRanking || 0);
  const activeChallengeCode = lcVerificationCode || lc.verificationCode || '';
  const activeTargetUsername = lcPendingUsername || lc.pendingUsername || lcSyncInput || '';

  // GitHub computed values
  const gh = profile.github || {};
  const isGhVerifiedOwner = Boolean(gh.ownershipVerified);
  const ghUsername = isGhVerifiedOwner ? (gh.username || '') : '';
  const ghPublicRepos = gh.publicRepos || 0;
  const ghTotalStars = gh.totalStars || 0;
  const ghFollowers = gh.followers || 0;
  const ghTopLanguages = gh.topLanguages || [];
  const ghLastSync = gh.lastSyncedAt ? new Date(gh.lastSyncedAt) : null;
  const ghProfileUrl = gh.profileUrl || (ghUsername ? `https://github.com/${ghUsername}` : '');
  const activeGhChallengeCode = ghVerificationCode || gh.verificationCode || '';
  const activeGhTargetUsername = ghPendingUsername || gh.pendingUsername || ghSyncInput || '';

  // Verification Slug & Clean Portfolio URLs
  const verificationSlug = profile.verificationSlug || user?.studentProfile?.verificationSlug || '';
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const studentVerificationUrl = verificationSlug ? `${currentOrigin}/verify/${verificationSlug}` : '';
  const displayLcVerificationUrl = lcVerificationUrl || studentVerificationUrl;
  const displayGhVerificationUrl = ghVerificationUrl || studentVerificationUrl;

  const [nowTs, setNowTs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const formatSyncTime = (dt) => {
    if (!dt) return '';
    const diff = Math.max(0, Math.floor((nowTs - dt.getTime()) / 1000));
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
  };

  // Helper: Copy code to clipboard with fallback
  const handleCopyCode = async (codeToCopy) => {
    if (!codeToCopy) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(codeToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = codeToCopy;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2500);
    } catch {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2500);
    }
  };

  // Step 1: Initiate LeetCode Verification (generate portfolio verification link)
  const handleInitVerification = async (e) => {
    if (e) e.preventDefault();
    const handle = (lcSyncInput || activeTargetUsername || '').trim();
    if (!handle) {
      setLcSyncError('Enter your LeetCode username or profile URL.');
      return;
    }
    setIsGeneratingCode(true);
    setLcSyncError('');
    setLcSyncSuccess('');
    setCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await API.post('/students/leetcode/init-verification', { username: handle }, { headers });
      if (res.data?.success) {
        setLcVerificationCode(res.data.verificationCode || '');
        setLcPendingUsername(res.data.username || handle);
        if (res.data.verificationUrl) setLcVerificationUrl(res.data.verificationUrl);
        if (res.data.verificationSlug) {
          setProfile((prev) => ({ ...prev, verificationSlug: res.data.verificationSlug }));
        }
        setLcSyncSuccess(res.data.message || 'Portfolio verification link ready! Add it to LeetCode Profile -> Websites -> Add Website.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not generate verification link. Please check the handle.';
      setLcSyncError(msg);
    } finally {
      setIsGeneratingCode(false);
    }
  };

  // Step 2 & Refresh: Verify LeetCode website link / cross-link and sync solved stats
  const handleLcSync = async (usernameOverride) => {
    const handleToSync = (usernameOverride || activeTargetUsername || lcSyncInput || lcUsername || '').trim();
    if (!handleToSync) {
      setLcSyncError('Enter your LeetCode username or profile URL.');
      return;
    }
    setLcSyncing(true);
    setLcSyncError('');
    setLcSyncSuccess('');
    setCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }

      const prevTotal = Number(totalSolved) || 0;
      const res = await API.post('/students/leetcode/sync', { username: handleToSync }, { headers });
      if (res.data?.success) {
        const updated = res.data.data?.studentProfile || res.data.studentProfile || res.data.user?.studentProfile;
        if (updated) {
          setProfile(updated);
          const updatedUser = { ...user, studentProfile: updated };
          if (updateUser) {
            updateUser(updatedUser);
          } else if (login && user) {
            login(updatedUser, activeToken);
          }

          const newLc = updated.leetcode || {};
          const newCp = updated.codingProfiles || {};
          const newTotal = Number(
            newLc.totalSolved !== undefined
              ? newLc.totalSolved
              : (newCp.leetcodeTotal !== undefined
                ? newCp.leetcodeTotal
                : ((newCp.leetcodeEasy || 0) + (newCp.leetcodeMedium || 0) + (newCp.leetcodeHard || 0)))
          ) || 0;

          // Clear pending challenge state
          setLcVerificationCode('');
          setLcPendingUsername('');
          setLcSyncInput('');
          setLcVerificationUrl('');
          setCodeMissingNotice(false);

          if (!isLcVerifiedOwner) {
            setLcSyncSuccess(res.data.message || `✓ LeetCode ownership verified & stats synced! (${newTotal} solved)`);
          } else {
            const diff = newTotal - prevTotal;
            if (diff > 0) {
              setLcSyncSuccess(`✓ LeetCode stats updated! (+${diff} new solved — ${newTotal} total)`);
            } else {
              setLcSyncSuccess(res.data.message || `✓ Your LeetCode stats are up to date! (${newTotal} solved)`);
            }
          }
        }
        fetchLeaderboard();
      }
    } catch (err) {
      const status = err.response?.status;
      const rawMessage = err.response?.data?.message || err.message || '';
      const isMissingLink = err.response?.data?.linkMissing === true || err.response?.data?.codeMissing === true;

      if (isMissingLink) {
        setCodeMissingNotice(true);
        setLcSyncError(rawMessage);
      } else if (
        status === 401 ||
        rawMessage.toLowerCase().includes('not authorized') ||
        rawMessage.toLowerCase().includes('token is invalid') ||
        rawMessage.toLowerCase().includes('expired')
      ) {
        setLcSyncError('Your session expired — please log in again to refresh your stats.');
      } else if (status === 409) {
        setLcSyncError(rawMessage || 'This LeetCode handle is already claimed and verified by another user.');
      } else if (status === 404 || rawMessage.toLowerCase().includes('not found')) {
        setLcSyncError('LeetCode username not found. Verify your handle and make sure your LeetCode profile is public.');
      } else if (
        status === 503 ||
        status === 504 ||
        rawMessage.toLowerCase().includes('timed out') ||
        rawMessage.toLowerCase().includes('rate limit') ||
        rawMessage.toLowerCase().includes('temporarily unavailable') ||
        !err.response
      ) {
        setLcSyncError('LeetCode service is currently busy or rate-limited. Your existing stats are safe — try again in a few moments.');
      } else {
        setLcSyncError(rawMessage || 'Failed to verify LeetCode account.');
      }
    } finally {
      setLcSyncing(false);
    }
  };

  // Step 3: Unlink verified LeetCode handle
  const handleUnlinkLeetCode = async () => {
    if (!window.confirm('Are you sure you want to unlink your LeetCode profile? Your verified badge and problem-solving stats will be removed from the leaderboard until you re-verify.')) {
      return;
    }
    setIsUnlinking(true);
    setLcSyncError('');
    setLcSyncSuccess('');
    setCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await API.delete('/students/leetcode/unlink', { headers });
      if (res.data?.success) {
        const updated = res.data.data?.studentProfile || res.data.user?.studentProfile;
        if (updated) {
          setProfile(updated);
          const updatedUser = { ...user, studentProfile: updated };
          if (updateUser) {
            updateUser(updatedUser);
          } else if (login && user) {
            login(updatedUser, activeToken);
          }
        }
        setLcVerificationCode('');
        setLcPendingUsername('');
        setLcSyncInput('');
        setLcSyncSuccess('LeetCode profile unlinked successfully.');
        fetchLeaderboard();
      }
    } catch (err) {
      setLcSyncError(err.response?.data?.message || 'Failed to unlink LeetCode account.');
    } finally {
      setIsUnlinking(false);
    }
  };

  // ============================================================
  // GitHub Verification & Sync Handlers
  // ============================================================

  // Step 1: Generate GitHub verification code
  const handleInitGhVerification = async (e) => {
    if (e) e.preventDefault();
    const handle = (ghSyncInput || activeGhTargetUsername || '').trim();
    if (!handle) {
      setGhSyncError('Please enter your GitHub username or profile URL.');
      return;
    }
    setIsGeneratingGhCode(true);
    setGhSyncError('');
    setGhSyncSuccess('');
    setGhCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await API.post('/students/github/init-verification', { username: handle }, { headers });
      if (res.data?.success) {
        setGhVerificationCode(res.data.verificationCode || '');
        setGhPendingUsername(res.data.username || handle);
        if (res.data.verificationUrl) setGhVerificationUrl(res.data.verificationUrl);
        if (res.data.verificationSlug) {
          setProfile((prev) => ({ ...prev, verificationSlug: res.data.verificationSlug }));
        }
        setGhSyncSuccess(res.data.message || 'Portfolio verification link ready! Add it to GitHub Profile Settings -> Website.');
      }
    } catch (err) {
      setGhSyncError(err.response?.data?.message || 'Failed to generate GitHub verification link.');
    } finally {
      setIsGeneratingGhCode(false);
    }
  };

  // Copy GitHub link to clipboard
  const handleGhCopyCode = async (codeToCopy) => {
    if (!codeToCopy) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(codeToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = codeToCopy;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setGhCodeCopied(true);
      setTimeout(() => setGhCodeCopied(false), 2500);
    } catch {
      setGhCodeCopied(true);
      setTimeout(() => setGhCodeCopied(false), 2500);
    }
  };

  // Step 2: Verify GitHub website & sync real stats
  const handleGhSync = async (usernameOverride) => {
    setGhSyncing(true);
    setGhSyncError('');
    setGhSyncSuccess('');
    setGhCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const prevTotal = gh.publicRepos || 0;
      const res = await API.post(
        '/students/github/sync',
        usernameOverride ? { username: usernameOverride } : {},
        { headers }
      );
      if (res.data?.success) {
        const updated = res.data.studentProfile || res.data.data;
        if (updated) {
          setProfile(updated);
          const updatedUser = { ...user, studentProfile: updated };
          if (updateUser) updateUser(updatedUser);
          else if (login && user) login(updatedUser, activeToken);
        }
        setGhVerificationCode('');
        setGhPendingUsername('');
        setGhSyncInput('');
        setGhVerificationUrl('');
        setGhCodeMissingNotice(false);
        const newRepos = res.data.data?.publicRepos ?? (updated?.github?.publicRepos || 0);
        const diff = newRepos - prevTotal;
        if (diff > 0) {
          setGhSyncSuccess(`✓ GitHub stats updated! (+${diff} new repos — ${newRepos} total)`);
        } else {
          setGhSyncSuccess(res.data.message || `✓ GitHub stats are up to date! (${newRepos} repos)`);
        }
        fetchLeaderboard();
      }
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.linkMissing || errData?.codeMissing) {
        setGhCodeMissingNotice(true);
        setGhSyncError(errData.message || 'Website link not detected in your GitHub profile. Please add it and try again.');
      } else {
        setGhSyncError(errData?.message || 'Failed to verify GitHub ownership. Please try again.');
      }
    } finally {
      setGhSyncing(false);
    }
  };

  // Unlink GitHub
  const handleUnlinkGitHub = async () => {
    setIsUnlinkingGh(true);
    setGhSyncError('');
    setGhSyncSuccess('');
    setGhCodeMissingNotice(false);
    try {
      const activeToken = token || localStorage.getItem('token');
      const headers = {};
      if (activeToken && activeToken !== 'undefined' && activeToken !== 'null') {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await API.delete('/students/github/unlink', { headers });
      if (res.data?.success) {
        const updated = res.data.studentProfile;
        if (updated) {
          setProfile(updated);
          const updatedUser = { ...user, studentProfile: updated };
          if (updateUser) updateUser(updatedUser);
          else if (login && user) login(updatedUser, activeToken);
        }
        setGhVerificationCode('');
        setGhPendingUsername('');
        setGhSyncInput('');
        setGhSyncSuccess('GitHub profile unlinked successfully.');
        fetchLeaderboard();
      }
    } catch (err) {
      setGhSyncError(err.response?.data?.message || 'Failed to unlink GitHub account.');
    } finally {
      setIsUnlinkingGh(false);
    }
  };

  // ============================================================
  // LinkedIn Cross-Link Verification & Sync Handlers (+10 XP)
  // ============================================================
  const handleLiSync = async (overrideUrl) => {
    setLiSyncing(true);
    setLiSyncError('');
    setLiSyncSuccess('');
    try {
      const urlToSend =
        typeof overrideUrl === 'string' ? overrideUrl.trim() : liSyncInput.trim();
      const wasAlreadyVerified = Boolean(profile.linkedin?.ownershipVerified);
      const res = await API.post('/students/linkedin/sync', {
        linkedinUrl: urlToSend || undefined,
      });

      if (res.data?.success) {
        const updatedProfile = res.data.studentProfile || res.data.user?.studentProfile;
        if (updatedProfile) {
          setProfile(updatedProfile);
          if (updateUser && res.data.user) {
            updateUser(res.data.user);
          } else if (updateUser && user) {
            updateUser({ ...user, studentProfile: updatedProfile });
          }
        }
        setLiSyncInput('');
        if (res.data.verified) {
          setLiSyncSuccess(
            wasAlreadyVerified
              ? `✓ ${t('student.linkedinVerifiedUpToDate', 'Your LinkedIn profile is verified & up to date!')}`
              : `✓ ${res.data.message || 'LinkedIn verified (+10 XP)!'}`
          );
        } else {
          setLiSyncSuccess(res.data.message || t('student.linkedinUnverifiedHint'));
        }
        fetchLeaderboard();
      }
    } catch (err) {
      setLiSyncError(
        err.response?.data?.message || 'Failed to verify LinkedIn profile. Please try again.'
      );
    } finally {
      setLiSyncing(false);
    }
  };

  const handleUnlinkLinkedIn = async () => {
    if (
      !window.confirm(
        'Are you sure you want to unlink your LinkedIn profile? Any +10 XP verification bonus will be removed until you re-verify.'
      )
    ) {
      return;
    }
    setIsUnlinkingLi(true);
    setLiSyncError('');
    setLiSyncSuccess('');
    try {
      const res = await API.delete('/students/linkedin/unlink');
      if (res.data?.success) {
        const updatedProfile = res.data.studentProfile || res.data.user?.studentProfile;
        if (updatedProfile) {
          setProfile(updatedProfile);
          if (updateUser && res.data.user) {
            updateUser(res.data.user);
          } else if (updateUser && user) {
            updateUser({ ...user, studentProfile: updatedProfile });
          }
        }
        setLiSyncInput('');
        setLiSyncSuccess('LinkedIn profile unlinked.');
        fetchLeaderboard();
      }
    } catch (err) {
      setLiSyncError(err.response?.data?.message || 'Failed to unlink LinkedIn profile.');
    } finally {
      setIsUnlinkingLi(false);
    }
  };

  const isStudentProfileIncomplete = !profile.college || !profile.degree;

  const studentTabs = [
    {
      id: 'overview',
      label: t('common.overview', 'Overview'),
      labelKey: 'common.overview',
      icon: LayoutGrid,
    },
    {
      id: 'portfolio',
      label: t('student.portfolioProjectsTab', 'Portfolio & Projects'),
      labelKey: 'student.portfolioProjectsTab',
      icon: FolderGit2,
      badge: (profile.projects || []).length,
    },
    {
      id: 'arena',
      label: t('student.talentArenaTab', 'Talent Arena'),
      labelKey: 'student.talentArenaTab',
      icon: Flame,
      liveDot: true,
    },
    {
      id: 'jobs',
      label: t('student.opportunitiesTab', 'Opportunities'),
      labelKey: 'student.opportunitiesTab',
      icon: Briefcase,
      badge: jobs.length,
    },
    {
      id: 'applications',
      label: t('nav.myApplications', 'My Applications'),
      labelKey: 'nav.myApplications',
      icon: Handshake,
      badge: myApplications.length > 0 ? myApplications.length : undefined,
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

  const studentPrimaryAction = (
    <button
      type="button"
      onClick={() => setActiveTab('portfolio')}
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold px-3.5 py-2 shadow-xs transition"
    >
      <Code2 className="h-3.5 w-3.5" />
      <span>{t('student.syncLeetcodeGithub', 'Sync LeetCode / GitHub')}</span>
    </button>
  );

  const filteredJobs = jobSearch.trim()
    ? jobs.filter((j) => {
      const q = jobSearch.trim().toLowerCase();
      return [j.title, j.requiredSkill, j.description, j.city, j.workMode, j.categoryGroup]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    })
    : jobs;

  return (
    <SidebarLayout
      tabs={studentTabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={jobSearch}
      onSearchChange={setJobSearch}
      searchPlaceholder={t('sidebar.searchPlaceholder', 'Search workers, skills, shifts...')}
      primaryAction={studentPrimaryAction}
    >
      <div className="space-y-5">

        {/* Toast Feedback */}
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

        {/* Clean Executive Page Header Row (Overview only) */}
        {activeTab === 'overview' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <UserAvatar src={user?.avatarUrl} name={user?.name} size="lg" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-xl sm:text-[22px] font-extrabold text-slate-900 tracking-tight leading-tight">
                  {t('overview.welcomeBack', {
                    name: getPublicDisplayName(user, t('overview.studentDevFallback', 'Student Developer')),
                    defaultValue: `Welcome back, ${getPublicDisplayName(user, 'Student Developer')}`,
                  })}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {profile.college
                    ? `${toTitleCase(profile.college)}${profile.degree ? ` • ${toTitleCase(profile.degree)}` : ''}`
                    : t('overview.heroSubFallback', 'Showcase verified LeetCode stats, GitHub builds, and compete in the Student Talent Arena.')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {t('overview.arenaXpBadge', { xp: profile.arenaScore || 0, defaultValue: `${profile.arenaScore || 0} Arena XP` })}
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {t('overview.rankBadge', { rank: myRank, defaultValue: `Rank #${myRank}` })}
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {(profile.projects || []).length} Shipped Projects
                  </span>
                  <span className="rounded-md bg-white border border-slate-200/80 px-2.5 py-0.5">
                    {user?.followersCount ?? (user?.followers?.length || 0)} {t('social.followers', 'Followers')} • {user?.followingCount ?? (user?.following?.length || 0)} {t('social.following', 'Following')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setScorecardModalOpen(true)}
                className="inline-flex min-h-[42px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#15803D] shadow-2xs transition"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>{t('scorecard.myVerifiedScorecard', 'My Verified Scorecard')}</span>
              </button>
              <div className="w-48">
                <CustomSelect
                  value={profile.availability || 'Open to Internships'}
                  onChange={handleAvailabilityChange}
                  options={AVAILABILITY_SELECT_OPTIONS}
                  size="sm"
                />
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex min-h-[42px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                <span>{t('profile.myProfile', 'My Profile')}</span>
              </button>
            </div>
          </div>
        )}

        {/* OVERVIEW TAB (12-Column Executive Bento / Earnings Analytics) */}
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
              <AnalyticsPanel role="student" />
            ) : (
              <StudentOverview
                profile={profile}
                myRank={myRank}
                leaderboard={leaderboard}
                jobs={jobs}
                onSwitchTab={setActiveTab}
              />
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* COMPLETE YOUR PROFILE BANNER                                     */}
        {/* ================================================================ */}
        {isStudentProfileIncomplete && activeTab !== 'profile' && (
          <div className="glass-card border border-amber-300/70 bg-gradient-to-r from-amber-50/90 via-white to-indigo-50/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  {t('profile.completeProfileTitle', 'Complete Your Profile')}
                </h3>
                <p className="text-xs text-stone-600 mt-0.5">
                  {t('profile.completeProfileStudentDesc', 'Add your college, degree, and skills to unlock the Student Talent Arena and fresher roles.')}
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

        {/* ================================================================ */}
        {/* TAB 1: MY PORTFOLIO & PROJECTS                                   */}
        {/* ================================================================ */}
        {activeTab === 'portfolio' && (
          <div className="space-y-6">
            <StudentResumeCard
              user={user}
              updateUser={updateUser}
              onNotify={(type, message) => setBanner({ type, message })}
            />

            {/* Row 1: Coding Profiles & LeetCode Showcase */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

              {/* LeetCode & Coding Metrics (7 cols) */}
              <div className="glass-card lg:col-span-7 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-stone-100 flex-wrap gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
                        <Code2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-bold text-stone-900">LeetCode &amp; Problem Solving</h2>
                          {isLcVerifiedOwner ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700 shadow-2xs">
                              <ShieldCheck className="h-3 w-3 text-emerald-600" />
                              Verified Owner
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              Unverified
                            </span>
                          )}
                        </div>

                        {isLcVerifiedOwner && lcUsername ? (
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <a
                              href={`https://leetcode.com/u/${lcUsername}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-amber-600 hover:underline flex items-center gap-1"
                            >
                              @{lcUsername}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            {lcRanking > 0 && (
                              <span className="text-[11px] text-stone-500 font-medium">
                                Global Rank: #{lcRanking.toLocaleString()}
                              </span>
                            )}
                            {lcLastSync && (
                              <span className="text-[11px] text-stone-400">
                                Synced {formatSyncTime(lcLastSync)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-stone-500 mt-0.5">
                            Verify account ownership via clean portfolio website link to unlock verified XP on the leaderboard
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right flex flex-col items-end gap-1">
                      <span className="text-2xl font-black text-stone-900">
                        {isLcVerifiedOwner ? totalSolved : '—'}
                      </span>
                      <span className="block text-[11px] font-semibold text-stone-400">{t('student.totalSolvedLabel', 'Total Solved')}</span>
                      {isLcVerifiedOwner && lcUsername && (
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            disabled={lcSyncing || isUnlinking}
                            onClick={() => handleLcSync(lcUsername)}
                            title={t('student.refreshLeetcodeTooltip', 'Refresh stats from LeetCode')}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-xl transition disabled:opacity-50"
                          >
                            <RefreshCw className={`h-3 w-3 ${lcSyncing ? 'animate-spin' : ''}`} />
                            {lcSyncing ? t('student.syncingStats', 'Syncing…') : t('student.refreshStats', 'Refresh Stats')}
                          </button>
                          <button
                            type="button"
                            disabled={lcSyncing || isUnlinking}
                            onClick={handleUnlinkLeetCode}
                            title={t('student.unlinkLeetcodeTooltip', 'Unlink this LeetCode handle')}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-rose-600 bg-stone-50 hover:bg-rose-50 border border-stone-200 hover:border-rose-200 px-2 py-1 rounded-xl transition disabled:opacity-50"
                          >
                            {isUnlinking ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Link2Off className="h-3 w-3" />
                            )}
                            <span>{t('student.unlink', 'Unlink')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Real-time Status / Up-to-date Confirmation Banner */}
                  {lcSyncSuccess && (
                    <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/90 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-xs">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{lcSyncSuccess}</span>
                    </div>
                  )}

                  {/* Error banner if sync failed during refresh for verified user */}
                  {isLcVerifiedOwner && lcSyncError && (
                    <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700 shadow-xs">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>{lcSyncError}</span>
                    </div>
                  )}

                  {/* Unverified State: 2-Step Website Link / Cross-Verification */}
                  {!isLcVerifiedOwner && (
                    <div className="mt-4">
                      {activeTargetUsername && (displayLcVerificationUrl || lcPendingUsername || activeChallengeCode) ? (
                        /* STEP 2: Display Generated Verification Link & Instructions */
                        <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-50/70 to-white p-5 space-y-4 shadow-xs">
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase">
                                Step 2 of 2: Add Portfolio Link
                              </span>
                              <h3 className="mt-1.5 font-bold text-sm text-stone-900">
                                Verify Ownership of <span className="text-amber-700 font-extrabold">@{activeTargetUsername}</span>
                              </h3>
                              <p className="text-xs text-stone-500 mt-0.5">
                                Add your clean Portfolio Verification Link to your LeetCode profile to prove ownership. No bio changes required.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setLcVerificationCode('');
                                setLcPendingUsername('');
                                setLcVerificationUrl('');
                                setCodeMissingNotice(false);
                                setLcSyncError('');
                              }}
                              className="text-xs text-stone-400 hover:text-stone-700 font-medium underline shrink-0 cursor-pointer"
                            >
                              Change Username
                            </button>
                          </div>

                          {/* Verification Link Display Box */}
                          <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div className="min-w-0 w-full sm:w-auto">
                              <span className="block text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                                Your Portfolio Verification Link
                              </span>
                              <div className="mt-1 flex items-center gap-2 flex-wrap">
                                <code className="text-xs sm:text-sm font-mono font-bold text-amber-950 bg-white px-3 py-1.5 rounded-lg border border-amber-300 shadow-2xs select-all truncate max-w-xs sm:max-w-sm">
                                  {displayLcVerificationUrl || (verificationSlug ? `${currentOrigin}/verify/${verificationSlug}` : 'Generating link…')}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCode(displayLcVerificationUrl || `${currentOrigin}/verify/${verificationSlug}`)}
                                  className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg border transition shadow-2xs cursor-pointer ${codeCopied
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200'
                                    }`}
                                >
                                  {codeCopied ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-white" />
                                      <span>Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5 text-stone-500" />
                                      <span>{t('workerEco.copyLink', 'Copy Link')}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <a
                              href="https://leetcode.com/profile/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-amber-200/80 hover:bg-amber-300 px-3.5 py-2 rounded-xl transition border border-amber-300/80 shrink-0"
                            >
                              <span>{t('student.openLeetcodeSettings', 'Open LeetCode Websites Setting')}</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>

                          {/* Smart 1-Click Cross-Verification Note (if GitHub verified) */}
                          {isGhVerifiedOwner && ghUsername && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                              <Sparkles className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">1-Click Smart Cross-Verification Available</p>
                                <p className="mt-0.5 text-[11px] text-emerald-800">
                                  If your LeetCode profile already has your verified GitHub (<span className="font-mono font-bold">github.com/{ghUsername}</span>) linked in your profile, click <strong>Verify Ownership &amp; Sync Stats</strong> directly for instant 1-click verification!
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Quick 3-Step Guide */}
                          <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5 text-xs text-stone-700 space-y-1.5">
                            <div className="font-bold text-stone-800 text-[11px] uppercase tracking-wider">
                              3-Step Verification Guide:
                            </div>
                            <ol className="list-decimal list-inside space-y-1 text-[11px] text-stone-600">
                              <li>
                                Click <span className="font-semibold text-stone-800">&ldquo;Open LeetCode Websites Setting&rdquo;</span> or visit your LeetCode profile settings.
                              </li>
                              <li>
                                Scroll down to <span className="font-semibold text-stone-800">&ldquo;Websites → Add Website&rdquo;</span>, paste your Portfolio Verification Link, and click <strong>Save</strong>.
                              </li>
                              <li>
                                Return here and click <span className="font-semibold text-emerald-800">&ldquo;Verify Ownership &amp; Sync Stats&rdquo;</span> below.
                              </li>
                            </ol>
                          </div>

                          {/* Warning notice when link is not yet detected on LeetCode */}
                          {codeMissingNotice && (
                            <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">Website link not detected on LeetCode yet</p>
                                <p className="mt-0.5 text-[11px] text-amber-800">
                                  We checked @{activeTargetUsername}&apos;s profile websites. Make sure you pasted your portfolio link under <strong>Websites → Add Website</strong> on LeetCode, clicked &ldquo;Save&rdquo;, wait a few seconds, and click verify again.
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Generic error banner */}
                          {!codeMissingNotice && lcSyncError && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-center gap-2 text-xs text-rose-700">
                              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                              <span>{lcSyncError}</span>
                            </div>
                          )}

                          {/* Primary CTA Button */}
                          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
                            <button
                              type="button"
                              disabled={lcSyncing}
                              onClick={() => handleLcSync(activeTargetUsername)}
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 transition shadow-sm cursor-pointer"
                            >
                              {lcSyncing ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  <span>Checking LeetCode Profile &amp; Syncing…</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="h-4 w-4" />
                                  <span>Verify Ownership &amp; Sync Stats</span>
                                </>
                              )}
                            </button>
                            <span className="text-[11px] text-stone-400 text-center sm:text-left">
                              Official LeetCode API check · 100% verified leaderboard
                            </span>
                          </div>
                        </div>
                      ) : (
                        /* STEP 1: Enter Handle & Get Verification Link */
                        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 space-y-3">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                              <Code2 className="h-4 w-4 text-amber-600" />
                              Link &amp; Verify Your LeetCode Account
                            </div>
                            <p className="text-[11px] text-stone-600 mt-1">
                              Problem counts are verified cryptographically via your clean portfolio website link. No bio changes required. Enter your LeetCode handle to begin.
                            </p>
                          </div>

                          <form onSubmit={handleInitVerification} className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={lcSyncInput}
                              onChange={(e) => {
                                setLcSyncInput(e.target.value);
                                setLcSyncError('');
                                setCodeMissingNotice(false);
                              }}
                              placeholder="e.g. Yashwanth_poojari or https://leetcode.com/u/..."
                              className="flex-1 rounded-xl border border-stone-200 bg-white py-2 px-3 text-xs text-stone-800 placeholder-stone-400 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/15 transition"
                            />
                            <button
                              type="submit"
                              disabled={isGeneratingCode || !lcSyncInput.trim()}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-stone-950 font-bold text-xs px-4 py-2 transition shadow-sm whitespace-nowrap cursor-pointer"
                            >
                              {isGeneratingCode ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  <span>Generating Link…</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3.5 w-3.5 text-stone-900" />
                                  <span>Continue</span>
                                </>
                              )}
                            </button>
                          </form>

                          {lcSyncError && (
                            <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3 shrink-0" />
                              {lcSyncError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Progress Bars for Easy / Medium / Hard */}
                  <div className="mt-5 space-y-3.5">
                    {/* Easy */}
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-700 mb-1">
                        <span className="text-emerald-700">Easy ({easy})</span>
                        <span className="text-stone-400">{easyPct.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${easyPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Medium */}
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-700 mb-1">
                        <span className="text-amber-600">Medium ({medium})</span>
                        <span className="text-stone-400">{medPct.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full transition-all"
                          style={{ width: `${medPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Hard */}
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-700 mb-1">
                        <span className="text-rose-600">Hard ({hard})</span>
                        <span className="text-stone-400">{hardPct.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 rounded-full transition-all"
                          style={{ width: `${hardPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 text-xs text-stone-400 flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span>Score Weight: Easy +2 XP • Med +5 XP • Hard +10 XP</span>
                    {isLcVerifiedOwner && (
                      <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Website verified
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-emerald-800">
                    +{isLcVerifiedOwner ? (easy * 2) + (medium * 5) + (hard * 10) : 0} XP Earned
                  </span>
                </div>
              </div>

              {/* External Profiles & Resume Links (5 cols) */}
              <div className="glass-card lg:col-span-5 p-6 flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-bold text-stone-900 pb-3 border-b border-stone-100">
                    Verified Developer Profiles
                  </h2>

                  <div className="mt-4 space-y-2.5">
                    {/* GitHub — 2-Step Verified Ownership Card */}
                    {isGhVerifiedOwner ? (
                      /* ── Verified state ─────────────────────────── */
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
                        {/* Row: icon + handle + badge + actions */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <GithubIcon className="h-4 w-4 text-stone-900 shrink-0" />
                            <a
                              href={ghProfileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-stone-900 hover:underline"
                            >
                              @{ghUsername}
                            </a>
                            <span
                              title="Verified GitHub Account"
                              className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700"
                            >
                              <ShieldCheck className="h-3 w-3 text-emerald-600 shrink-0" />
                              Verified +15 XP
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleGhSync(ghUsername)}
                              disabled={ghSyncing}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                            >
                              {ghSyncing ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3 w-3" />
                              )}
                              Refresh Stats
                            </button>
                            <button
                              onClick={handleUnlinkGitHub}
                              disabled={isUnlinkingGh}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {isUnlinkingGh ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Link2Off className="h-3 w-3" />
                              )}
                              Unlink
                            </button>
                          </div>
                        </div>
                        {/* Stats strip */}
                        <div className="flex items-center gap-3 text-[11px] text-stone-600 flex-wrap">
                          <span><span className="font-bold text-stone-800">{ghPublicRepos}</span> repos</span>
                          <span><span className="font-bold text-stone-800">{ghTotalStars}</span> stars</span>
                          <span><span className="font-bold text-stone-800">{ghFollowers}</span> followers</span>
                          {ghLastSync && (
                            <span className="text-stone-400">· synced {formatSyncTime(ghLastSync)}</span>
                          )}
                        </div>
                        {/* Top languages */}
                        {ghTopLanguages.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {ghTopLanguages.map((lang) => (
                              <span
                                key={lang}
                                className="rounded-md bg-stone-200/70 px-2 py-0.5 text-[10px] font-semibold text-stone-700"
                              >
                                {lang}
                              </span>
                            ))}
                          </div>
                        )}
                        {/* Success banner */}
                        {ghSyncSuccess && (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
                            {ghSyncSuccess}
                          </div>
                        )}
                        {/* Error banner */}
                        {ghSyncError && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                            {ghSyncError}
                          </div>
                        )}
                      </div>
                    ) : activeGhTargetUsername && (displayGhVerificationUrl || ghPendingUsername || activeGhChallengeCode) ? (
                      /* ── Step 2: Add Portfolio Link to GitHub Website ──────── */
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full inline-block">
                              Step 2 of 2: Add Website Link
                            </span>
                            <div className="flex items-center gap-1.5 mt-1">
                              <GithubIcon className="h-4 w-4 text-stone-800 shrink-0" />
                              <span className="text-xs font-bold text-stone-900">
                                Verify Ownership of <span className="text-amber-700">@{activeGhTargetUsername}</span>
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGhVerificationCode('');
                              setGhPendingUsername('');
                              setGhVerificationUrl('');
                              setGhCodeMissingNotice(false);
                              setGhSyncError('');
                            }}
                            className="text-[11px] text-stone-400 hover:text-stone-700 font-medium underline shrink-0 cursor-pointer"
                          >
                            Change Username
                          </button>
                        </div>
                        <p className="text-[11px] text-stone-600 leading-relaxed">
                          Paste your Portfolio Verification Link into your <strong>GitHub Profile Website</strong> field. No bio changes required.
                        </p>

                        {/* Portfolio Verification Link box */}
                        <div className="flex items-center gap-2 rounded-xl bg-white border border-amber-200 p-2.5">
                          <code className="flex-1 font-mono text-xs font-bold text-amber-950 truncate select-all">
                            {displayGhVerificationUrl || (verificationSlug ? `${currentOrigin}/verify/${verificationSlug}` : 'Generating link…')}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleGhCopyCode(displayGhVerificationUrl || `${currentOrigin}/verify/${verificationSlug}`)}
                            className="shrink-0 rounded-lg bg-stone-100 hover:bg-stone-200 p-1.5 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            title="Copy link"
                          >
                            {ghCodeCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-stone-600" />
                            )}
                            <span className="hidden sm:inline">{ghCodeCopied ? 'Copied!' : 'Copy'}</span>
                          </button>
                        </div>

                        {/* Direct link to GitHub profile settings */}
                        <a
                          href="https://github.com/settings/profile"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
                        >
                          <span>Open GitHub Profile Settings</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>

                        {/* Smart Cross-Verification Tip (if LeetCode verified) */}
                        {isLcVerifiedOwner && (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-900 flex items-start gap-2">
                            <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <p className="text-[11px]">
                              If your verified LeetCode profile already has your GitHub account linked, you can click <strong>Verify &amp; Sync GitHub</strong> directly for instant cross-verification!
                            </p>
                          </div>
                        )}

                        {/* Link missing alert */}
                        {ghCodeMissingNotice && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                            Website link not detected on GitHub yet. Make sure you pasted your link into the <strong>Website</strong> field on GitHub and clicked &ldquo;Update profile&rdquo;.
                          </div>
                        )}
                        {ghSyncError && !ghCodeMissingNotice && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                            {ghSyncError}
                          </div>
                        )}

                        {/* 3-step guide */}
                        <ol className="list-decimal list-inside text-[11px] text-stone-600 space-y-1 pl-1">
                          <li>Copy your Portfolio Verification Link above</li>
                          <li>Go to <strong>GitHub → Settings → Public Profile → Website</strong>, paste the link, and save</li>
                          <li>Click <strong>Verify &amp; Sync</strong> below</li>
                        </ol>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleGhSync(activeGhTargetUsername)}
                            disabled={ghSyncing}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                          >
                            {ghSyncing ? (
                              <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Verifying…</>
                            ) : (
                              <><ShieldCheck className="h-3.5 w-3.5" /> Verify &amp; Sync GitHub</>
                            )}
                          </button>
                          <button
                            onClick={() => { setGhVerificationCode(''); setGhPendingUsername(''); setGhSyncInput(''); setGhVerificationUrl(''); setGhSyncError(''); setGhCodeMissingNotice(false); }}
                            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* ── Step 1: Enter GitHub username ───────────── */
                      <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/50 p-3 space-y-2">
                        <div className="flex items-center gap-2 text-stone-500">
                          <GithubIcon className="h-4 w-4 shrink-0" />
                          <span className="text-xs font-semibold">Link GitHub Account</span>
                          <span className="text-[10px] text-emerald-700 font-bold">+15 XP</span>
                        </div>
                        <p className="text-[11px] text-stone-500">
                          Verified via your profile Website field or LeetCode cross-link. No bio editing required.
                        </p>
                        <form onSubmit={handleInitGhVerification} className="flex gap-2">
                          <input
                            type="text"
                            value={ghSyncInput}
                            onChange={(e) => setGhSyncInput(e.target.value)}
                            placeholder="github.com/username or username"
                            className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-stone-400"
                          />
                          <button
                            type="submit"
                            disabled={isGeneratingGhCode || !ghSyncInput.trim()}
                            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                          >
                            {isGeneratingGhCode ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                            Continue
                          </button>
                        </form>
                        {ghSyncError && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                            {ghSyncError}
                          </div>
                        )}
                      </div>
                    )}

                    {/* LinkedIn Verified Cross-Link Integration (+10 XP) */}
                    {(() => {
                      const li = profile.linkedin || {};
                      const liVerified = Boolean(li.ownershipVerified && li.slug);
                      const liUrl = li.profileUrl || profile.linkedinUrl || cp.linkedinUrl || '';
                      const liSlug =
                        li.slug ||
                        (liUrl
                          ? liUrl
                            .replace(/^https?:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/in\//i, '')
                            .replace(/[/?#].*$/, '')
                          : '');
                      const hasVerifiedCrossSource = Boolean(
                        profile.leetcode?.ownershipVerified || profile.github?.ownershipVerified
                      );
                      const viaLabel =
                        li.verifiedVia === 'leetcode'
                          ? t('student.verifiedViaLeetCode', 'via LeetCode')
                          : li.verifiedVia === 'github'
                            ? t('student.verifiedViaGitHub', 'via GitHub')
                            : '';

                      if (liVerified) {
                        return (
                          <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <LinkedinIcon className="h-4 w-4 text-[#0A66C2] shrink-0" />
                                <a
                                  href={liUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-[#16A34A] transition truncate"
                                >
                                  <span className="truncate">in/{liSlug}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                                </a>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                                  <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                                  Verified (+10 XP)
                                </span>
                                {viaLabel && (
                                  <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                    {viaLabel}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleLiSync(liUrl)}
                                  disabled={liSyncing}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition disabled:opacity-50"
                                  title="Re-verify LinkedIn cross-link"
                                >
                                  <RefreshCw className={`h-3 w-3 ${liSyncing ? 'animate-spin' : ''}`} />
                                  <span>Refresh</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleUnlinkLinkedIn}
                                  disabled={isUnlinkingLi}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 transition disabled:opacity-50"
                                  title="Unlink LinkedIn"
                                >
                                  {isUnlinkingLi ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Link2Off className="h-3 w-3" />
                                  )}
                                  <span>Unlink</span>
                                </button>
                              </div>
                            </div>

                            {liSyncSuccess && (
                              <div className="rounded-xl bg-emerald-100/70 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-[#15803D]">
                                {liSyncSuccess}
                              </div>
                            )}
                            {liSyncError && (
                              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                                {liSyncError}
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (liUrl) {
                        return (
                          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/40 p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <LinkedinIcon className="h-4 w-4 text-[#0A66C2] shrink-0" />
                                <a
                                  href={liUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-[#16A34A] transition truncate"
                                >
                                  <span className="truncate">{liSlug ? `in/${liSlug}` : 'LinkedIn Profile'}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                                </a>
                                <span className="rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Linked (Unverified • 0 XP)
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={handleUnlinkLinkedIn}
                                disabled={isUnlinkingLi}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 transition disabled:opacity-50"
                              >
                                {isUnlinkingLi ? <Loader2 className="h-3 w-3 animate-spin" /> : <Link2Off className="h-3 w-3" />}
                                <span>Unlink</span>
                              </button>
                            </div>

                            <p className="text-[11px] text-amber-900/80">
                              {t(
                                'student.linkedinUnverifiedHint',
                                'Add this LinkedIn URL to your LeetCode or GitHub profile settings, then click Verify to unlock +10 XP.'
                              )}
                            </p>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleLiSync(liUrl)}
                                disabled={liSyncing}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white transition disabled:opacity-50"
                              >
                                {liSyncing ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                )}
                                <span>{t('student.recheckVerification', 'Re-check Verification')} (+10 XP)</span>
                              </button>
                            </div>

                            {liSyncSuccess && (
                              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-[#15803D]">
                                {liSyncSuccess}
                              </div>
                            )}
                            {liSyncError && (
                              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                                {liSyncError}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/50 p-3 space-y-2">
                          <div className="flex items-center gap-2 text-stone-600">
                            <LinkedinIcon className="h-4 w-4 text-[#0A66C2] shrink-0" />
                            <span className="text-xs font-semibold">
                              {t('student.linkLinkedIn', 'Link LinkedIn Profile')}
                            </span>
                            <span className="text-[10px] text-[#15803D] font-bold">+10 XP</span>
                          </div>
                          <p className="text-[11px] text-stone-500">
                            {hasVerifiedCrossSource
                              ? t(
                                'student.linkedinAutoDetectHint',
                                'Already on your LeetCode or GitHub? Click Verify & Sync to auto-detect in 1 click.'
                              )
                              : t(
                                'student.linkedinUnverifiedHint',
                                'Add this LinkedIn URL to your LeetCode or GitHub profile settings, then click Verify to unlock +10 XP.'
                              )}
                          </p>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleLiSync();
                            }}
                            className="flex flex-col sm:flex-row gap-2"
                          >
                            <input
                              type="text"
                              value={liSyncInput}
                              onChange={(e) => setLiSyncInput(e.target.value)}
                              placeholder="linkedin.com/in/your-name"
                              className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#16A34A]"
                            />
                            <button
                              type="submit"
                              disabled={liSyncing || (!liSyncInput.trim() && !hasVerifiedCrossSource)}
                              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-2 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
                            >
                              {liSyncing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5" />
                              )}
                              <span>{t('student.verifyLinkedIn', 'Verify & Sync (+10 XP)')}</span>
                            </button>
                          </form>
                          {liSyncSuccess && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-[#15803D]">
                              {liSyncSuccess}
                            </div>
                          )}
                          {liSyncError && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                              {liSyncError}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Resume */}
                    {cp.resumeUrl ? (
                      <a
                        href={cp.resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 hover:bg-emerald-50 transition group"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-4 w-4 text-emerald-700" />
                          <span className="text-xs font-semibold text-emerald-900">Download CV / Resume</span>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 text-emerald-500 group-hover:text-emerald-700" />
                      </a>
                    ) : (
                      <div className="p-3 rounded-2xl border border-dashed border-stone-200 text-xs text-stone-400 flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        <span>No Resume PDF link added</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tech Skills Pills Preview */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider block">
                      Core Skills ({profile.skills?.length || 0})
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-16 overflow-hidden">
                      {(profile.skills || []).length > 0 ? (
                        profile.skills.slice(0, 6).map((skill, idx) => (
                          <span
                            key={idx}
                            className="rounded-xl border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-stone-400 italic">No skills listed yet</span>
                      )}
                      {(profile.skills || []).length > 6 && (
                        <span className="text-[11px] font-bold text-emerald-800 self-center">
                          +{profile.skills.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Row 2: Dedicated Interactive Technical Skills Manager Card */}
            <div className="glass-card p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-stone-100">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center border border-emerald-100 shadow-xs">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-stone-900">Technical Skills & Developer Stack</h2>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        {(profile.skills || []).length} Skills
                      </span>
                    </div>
                    <p className="text-xs text-stone-500">
                      Add and manage your languages, frameworks, and dev tools. Employers filter student talent by these verified skill tags.
                    </p>
                  </div>
                </div>

                {savingSkills && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Syncing skills…</span>
                  </div>
                )}
              </div>

              {/* Tag Cloud with Remove Buttons */}
              <div className="mt-5">
                {(profile.skills || []).length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {profile.skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#F4F2ED] hover:bg-stone-200/70 text-stone-800 pl-3 pr-2 py-1.5 text-xs font-semibold transition"
                      >
                        <span>{skill}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill)}
                          className="rounded-lg p-0.5 text-stone-400 hover:bg-stone-300 hover:text-stone-800 transition"
                          title={`Remove ${skill}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/50 p-4 text-center">
                    <p className="text-xs text-stone-400 font-medium">
                      No technical skills added yet. Type below or click suggested chips to add!
                    </p>
                  </div>
                )}
              </div>

              {/* Add New Skill Input */}
              <div className="mt-5 pt-4 border-t border-stone-100 flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={newSkillInput}
                    onChange={(e) => setNewSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkill(newSkillInput);
                      }
                    }}
                    placeholder="Type a skill (e.g. Next.js, Docker, GraphQL) and press Enter…"
                    className="w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 px-4 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  />
                </div>
                <button
                  type="button"
                  disabled={!newSkillInput.trim() || savingSkills}
                  onClick={() => handleAddSkill(newSkillInput)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#115E59] hover:bg-[#0F4C48] text-white px-5 py-2.5 text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Skill</span>
                </button>
              </div>

              {/* Quick Add Suggestions */}
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wide mr-1">
                  Quick Add:
                </span>
                {SUGGESTED_SKILLS.map((tag) => {
                  const alreadyAdded = (profile.skills || []).some(
                    (s) => s.toLowerCase() === tag.toLowerCase()
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      disabled={alreadyAdded || savingSkills}
                      onClick={() => handleAddSkill(tag)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${alreadyAdded
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default opacity-80'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200/80 active:scale-95'
                        }`}
                    >
                      {alreadyAdded ? '✓ ' + tag : '+ ' + tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Shipped Projects Grid */}
            <div className="glass-card p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-stone-100">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Shipped Software Projects</h2>
                  <p className="text-xs text-stone-500">
                    Each verified project awards +50 Arena XP to your competitive developer score.
                  </p>
                </div>
                <button
                  onClick={() => setAddProjectModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-800 hover:bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Project</span>
                </button>
              </div>

              {/* Projects List */}
              <div className="mt-6">
                {(profile.projects || []).length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {profile.projects.map((proj) => (
                      <div
                        key={proj._id}
                        className="rounded-2xl border border-stone-200 bg-[#FCFBF8] p-5 flex flex-col justify-between hover:shadow-md transition"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-base text-stone-900 line-clamp-1">{proj.title}</h3>
                            <button
                              onClick={() => handleDeleteProject(proj._id)}
                              className="text-stone-400 hover:text-rose-600 transition p-1"
                              title="Delete project"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <p className="mt-2 text-xs text-stone-600 line-clamp-3 leading-relaxed">
                            {proj.description || 'No description provided.'}
                          </p>

                          {/* Tech stack pills */}
                          {proj.techStack?.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {proj.techStack.map((tech, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-md bg-stone-200/80 px-2 py-0.5 text-[11px] font-medium text-stone-700"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Links */}
                        <div className="mt-4 pt-3 border-t border-stone-200/70 flex items-center justify-between text-xs">
                          {proj.repoUrl ? (
                            <a
                              href={proj.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-stone-700 hover:text-stone-900"
                            >
                              <GithubIcon className="h-3.5 w-3.5" />
                              Repo
                            </a>
                          ) : (
                            <span className="text-stone-400 italic">No repo</span>
                          )}

                          {proj.liveUrl && (
                            <a
                              href={proj.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Live Demo
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center rounded-2xl border border-dashed border-stone-200 bg-[#FCFBF8]">
                    <FolderGit2 className="h-10 w-10 text-stone-300 mx-auto" />
                    <h3 className="mt-2 text-sm font-bold text-stone-800">No Projects Published Yet</h3>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
                      Add your GitHub repositories, full-stack web apps, or ML models to build your portfolio and gain Arena XP.
                    </p>
                    <button
                      onClick={() => setAddProjectModal(true)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 text-white text-xs font-semibold px-4 py-2 hover:bg-emerald-900 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add First Project (+50 XP)
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Row 3: Certifications & Hackathons Section */}
            <div className="glass-card p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-stone-100">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Certifications & Hackathon Achievements</h2>
                  <p className="text-xs text-stone-500">
                    Each verified certification or win awards +30 Arena XP.
                  </p>
                </div>
                <button
                  onClick={() => setAddAchievementModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 hover:bg-amber-600 px-4 py-2.5 text-xs font-semibold text-stone-950 shadow-sm transition active:scale-95"
                >
                  <Award className="h-4 w-4" />
                  <span>Add Achievement</span>
                </button>
              </div>

              <div className="mt-6">
                {(profile.achievements || []).length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {profile.achievements.map((ach) => (
                      <div
                        key={ach._id}
                        className="rounded-2xl border border-stone-200 bg-[#FCFBF8] p-4 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                            <Award className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="font-bold text-xs text-stone-900">{ach.title}</h4>
                            <p className="text-[11px] text-stone-500">
                              {ach.issuer} {ach.year && `• ${ach.year}`}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2.5">
                              {ach.credentialUrl && (
                                <a
                                  href={ach.credentialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                                >
                                  View Credential <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              )}
                              {ach.credentialFileUrl && (
                                <a
                                  href={resolveMediaUrl(ach.credentialFileUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                                >
                                  <FileText className="h-2.5 w-2.5" />
                                  <span>{t('fileUpload.viewUploadedFile', 'View Certificate File')}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteAchievement(ach._id)}
                          className="text-stone-400 hover:text-rose-600 transition p-1"
                          title="Delete achievement"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center rounded-2xl border border-dashed border-stone-200 text-xs text-stone-400">
                    No achievements or certificates added yet (+30 XP each).
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: STUDENT ARENA (LEADERBOARD)                               */}
        {/* ================================================================ */}
        {activeTab === 'arena' && (
          <div className="space-y-6">

            {/* Weekly Sprint Header, Switcher & Last Week's Champion */}
            <div className="bg-white border border-slate-200/85 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70 self-start">
                <button
                  type="button"
                  onClick={() => setArenaPeriod('weekly')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${arenaPeriod === 'weekly'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{t('arena.thisWeekLive', 'This Week (Live)')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setArenaPeriod('alltime')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${arenaPeriod === 'alltime'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>{t('arena.allTime', 'All-Time')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  title={arenaMeta.nextResetLabel}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/85 px-3 py-1 text-[11px] font-bold text-[#15803D]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{t('arena.resetsEveryMonday', 'Resets Every Monday')}</span>
                  {arenaMeta.weekKey && (
                    <span className="text-emerald-700/70 font-semibold">• {arenaMeta.weekKey}</span>
                  )}
                </span>

                {arenaMeta.lastWeekChampion && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/90 px-3 py-1 text-[11px] font-bold text-amber-900">
                    <Trophy className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span>{t('arena.lastWeekChampion', "Last Week's #1")}:</span>
                    <span className="font-extrabold">{toTitleCase(arenaMeta.lastWeekChampion.name)}</span>
                    <span className="text-amber-700">(+{arenaMeta.lastWeekChampion.weeklyXP || 0} XP)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Podium Showcase (Top 3) */}
            {leaderboard.length >= 3 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 pt-4">

                {/* Silver #2 */}
                <div className="order-2 md:order-1 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm text-center relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 left-0 right-0 h-2 bg-stone-300" />
                  <div>
                    <span className="inline-block rounded-full bg-stone-100 text-stone-700 px-3 py-1 text-xs font-black">
                      #2 SILVER
                    </span>
                    <h3 className="mt-3 font-extrabold text-base text-stone-900 flex items-center justify-center gap-1.5">
                      <span>{getPublicDisplayName(leaderboard[1], 'Student')}</span>
                      {Boolean(leaderboard[1]?.studentProfile?.leetcode?.ownershipVerified || leaderboard[1]?.studentProfile?.codingProfiles?.leetcodeVerified) && (
                        <span title="Verified LeetCode Owner" className="inline-flex text-emerald-600">
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                      )}
                      {Boolean(leaderboard[1]?.studentProfile?.github?.ownershipVerified) && (
                        <span title="Verified GitHub Account" className="inline-flex text-stone-800">
                          <GithubIcon className="h-4 w-4" />
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-stone-500 truncate">{leaderboard[1]?.studentProfile?.college || 'University'}</p>

                    <div className="mt-4 flex justify-center items-center gap-3 text-xs">
                      <div className="rounded-xl bg-stone-50 p-2 border border-stone-100">
                        <span className="block font-bold text-stone-800">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[1]?.weeklySolved || 0}`
                            : (leaderboard[1]?.studentProfile?.leetcode?.totalSolved !== undefined
                              ? leaderboard[1].studentProfile.leetcode.totalSolved
                              : ((leaderboard[1]?.studentProfile?.codingProfiles?.leetcodeEasy || 0) +
                                (leaderboard[1]?.studentProfile?.codingProfiles?.leetcodeMedium || 0) +
                                (leaderboard[1]?.studentProfile?.codingProfiles?.leetcodeHard || 0)))}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {arenaPeriod === 'weekly' ? t('arena.leetcodeThisWeek', 'LeetCode this week') : 'LeetCode'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-stone-50 p-2 border border-stone-100">
                        <span className="block font-bold text-stone-800">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[1]?.weeklyProjects || 0}`
                            : (leaderboard[1]?.studentProfile?.projects || []).length}
                        </span>
                        <span className="text-[10px] text-stone-400">Projects</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold">
                    <span className="text-stone-400">{arenaPeriod === 'weekly' ? 'WEEKLY XP' : 'XP'}</span>
                    <div className="text-right">
                      <span className="text-[#15803D]">
                        {arenaPeriod === 'weekly'
                          ? `+${leaderboard[1]?.weeklyXP || 0} XP`
                          : `${leaderboard[1]?.allTimeXP ?? leaderboard[1]?.studentProfile?.arenaScore ?? 0} XP`}
                      </span>
                      {arenaPeriod === 'weekly' && (
                        <span className="block text-[10px] font-medium text-stone-400">
                          {t('arena.allTimeXp', 'All-Time XP')}: {leaderboard[1]?.allTimeXP ?? leaderboard[1]?.studentProfile?.arenaScore ?? 0}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Gold #1 */}
                <div className="order-1 md:order-2 rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50/70 to-white p-7 shadow-lg text-center relative overflow-hidden flex flex-col justify-between transform md:-translate-y-2">
                  <div className="absolute top-0 left-0 right-0 h-2.5 bg-amber-400" />
                  <div>
                    <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-4 py-1 text-xs font-black shadow-xs">
                      <Trophy className="h-3.5 w-3.5 text-amber-600" />
                      #1 ARENA CHAMPION
                    </div>
                    <h3 className="mt-3 font-black text-lg text-stone-900 flex items-center justify-center gap-1.5">
                      <span>{leaderboard[0]?.name}</span>
                      {Boolean(leaderboard[0]?.studentProfile?.leetcode?.ownershipVerified || leaderboard[0]?.studentProfile?.codingProfiles?.leetcodeVerified) && (
                        <span title="Verified LeetCode Owner" className="inline-flex text-emerald-600">
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                      )}
                      {Boolean(leaderboard[0]?.studentProfile?.github?.ownershipVerified) && (
                        <span title="Verified GitHub Account" className="inline-flex text-stone-800">
                          <GithubIcon className="h-4 w-4" />
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-stone-600 font-medium truncate">{leaderboard[0]?.studentProfile?.college || 'University'}</p>

                    <div className="mt-4 flex justify-center items-center gap-3 text-xs">
                      <div className="rounded-xl bg-white p-2.5 border border-amber-200/80 shadow-2xs">
                        <span className="block font-extrabold text-stone-900">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[0]?.weeklySolved || 0}`
                            : (leaderboard[0]?.studentProfile?.leetcode?.totalSolved !== undefined
                              ? leaderboard[0].studentProfile.leetcode.totalSolved
                              : ((leaderboard[0]?.studentProfile?.codingProfiles?.leetcodeEasy || 0) +
                                (leaderboard[0]?.studentProfile?.codingProfiles?.leetcodeMedium || 0) +
                                (leaderboard[0]?.studentProfile?.codingProfiles?.leetcodeHard || 0)))}
                        </span>
                        <span className="text-[10px] text-stone-500">
                          {arenaPeriod === 'weekly' ? t('arena.leetcodeThisWeek', 'LeetCode this week') : 'LeetCode'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-amber-200/80 shadow-2xs">
                        <span className="block font-extrabold text-stone-900">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[0]?.weeklyProjects || 0}`
                            : (leaderboard[0]?.studentProfile?.projects || []).length}
                        </span>
                        <span className="text-[10px] text-stone-500">Projects</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-amber-200/60 flex items-center justify-between text-xs font-black">
                    <span className="text-amber-700">
                      {arenaPeriod === 'weekly' ? 'WEEKLY SCORE' : 'TOTAL SCORE'}
                    </span>
                    <div className="text-right">
                      <span className="text-amber-900 text-base">
                        {arenaPeriod === 'weekly'
                          ? `+${leaderboard[0]?.weeklyXP || 0} XP`
                          : `${leaderboard[0]?.allTimeXP ?? leaderboard[0]?.studentProfile?.arenaScore ?? 0} XP`}
                      </span>
                      {arenaPeriod === 'weekly' && (
                        <span className="block text-[10px] font-semibold text-amber-700/80">
                          {t('arena.allTimeXp', 'All-Time XP')}: {leaderboard[0]?.allTimeXP ?? leaderboard[0]?.studentProfile?.arenaScore ?? 0}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bronze #3 */}
                <div className="order-3 md:order-3 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm text-center relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 left-0 right-0 h-2 bg-amber-700/60" />
                  <div>
                    <span className="inline-block rounded-full bg-amber-50 text-amber-800 px-3 py-1 text-xs font-black">
                      #3 BRONZE
                    </span>
                    <h3 className="mt-3 font-extrabold text-base text-stone-900 flex items-center justify-center gap-1.5">
                      <span>{leaderboard[2]?.name}</span>
                      {Boolean(leaderboard[2]?.studentProfile?.leetcode?.ownershipVerified || leaderboard[2]?.studentProfile?.codingProfiles?.leetcodeVerified) && (
                        <span title="Verified LeetCode Owner" className="inline-flex text-emerald-600">
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                      )}
                      {Boolean(leaderboard[2]?.studentProfile?.github?.ownershipVerified) && (
                        <span title="Verified GitHub Account" className="inline-flex text-stone-800">
                          <GithubIcon className="h-4 w-4" />
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-stone-500 truncate">{leaderboard[2]?.studentProfile?.college || 'University'}</p>

                    <div className="mt-4 flex justify-center items-center gap-3 text-xs">
                      <div className="rounded-xl bg-stone-50 p-2 border border-stone-100">
                        <span className="block font-bold text-stone-800">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[2]?.weeklySolved || 0}`
                            : (leaderboard[2]?.studentProfile?.leetcode?.totalSolved !== undefined
                              ? leaderboard[2].studentProfile.leetcode.totalSolved
                              : ((leaderboard[2]?.studentProfile?.codingProfiles?.leetcodeEasy || 0) +
                                (leaderboard[2]?.studentProfile?.codingProfiles?.leetcodeMedium || 0) +
                                (leaderboard[2]?.studentProfile?.codingProfiles?.leetcodeHard || 0)))}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {arenaPeriod === 'weekly' ? t('arena.leetcodeThisWeek', 'LeetCode this week') : 'LeetCode'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-stone-50 p-2 border border-stone-100">
                        <span className="block font-bold text-stone-800">
                          {arenaPeriod === 'weekly'
                            ? `+${leaderboard[2]?.weeklyProjects || 0}`
                            : (leaderboard[2]?.studentProfile?.projects || []).length}
                        </span>
                        <span className="text-[10px] text-stone-400">Projects</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold">
                    <span className="text-stone-400">{arenaPeriod === 'weekly' ? 'WEEKLY XP' : 'XP'}</span>
                    <div className="text-right">
                      <span className="text-[#15803D]">
                        {arenaPeriod === 'weekly'
                          ? `+${leaderboard[2]?.weeklyXP || 0} XP`
                          : `${leaderboard[2]?.allTimeXP ?? leaderboard[2]?.studentProfile?.arenaScore ?? 0} XP`}
                      </span>
                      {arenaPeriod === 'weekly' && (
                        <span className="block text-[10px] font-medium text-stone-400">
                          {t('arena.allTimeXp', 'All-Time XP')}: {leaderboard[2]?.allTimeXP ?? leaderboard[2]?.studentProfile?.arenaScore ?? 0}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={arenaSearch}
                  onChange={(e) => setArenaSearch(e.target.value)}
                  placeholder="Search students by name, college, skills..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs sm:text-sm text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-600 transition"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={arenaSkillFilter}
                  onChange={(e) => setArenaSkillFilter(e.target.value)}
                  placeholder="Filter by skill (e.g. React)..."
                  className="rounded-xl border border-stone-200 bg-stone-50 py-2 px-3 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-600 transition w-full sm:w-44"
                />

                <CustomSelect
                  value={arenaAvailFilter}
                  onChange={(val) => setArenaAvailFilter(val)}
                  options={ARENA_AVAIL_SELECT_OPTIONS}
                  size="sm"
                  className="min-w-[150px]"
                />
              </div>
            </div>

            {/* Leaderboard Table */}
            <div className="glass-card shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#FAF8F5] border-b border-stone-200 text-stone-500 uppercase tracking-wider text-[11px] font-bold">
                    <tr>
                      <th className="px-5 py-4">Rank</th>
                      <th className="px-5 py-4">Student</th>
                      <th className="px-5 py-4">Skills</th>
                      <th className="px-5 py-4 text-center">LeetCode</th>
                      <th className="px-5 py-4 text-center">Projects</th>
                      <th className="px-5 py-4 text-right">Arena Score</th>
                      <th className="px-5 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {loadingArena ? (
                      <tr>
                        <td colSpan="7" className="text-center py-12">
                          <Loader2 className="h-6 w-6 animate-spin text-emerald-800 mx-auto" />
                          <span className="block mt-2 text-xs text-stone-400">Loading leaderboard…</span>
                        </td>
                      </tr>
                    ) : leaderboard.length > 0 ? (
                      leaderboard.map((std) => {
                        const isMe = std._id === user?._id;
                        const sp = std.studentProfile || {};
                        const stdCp = sp.codingProfiles || {};
                        const lcData = sp.leetcode || {};
                        const isStdLcVerified = Boolean(lcData.ownershipVerified || stdCp.leetcodeVerified);
                        const lcTotal = lcData.totalSolved !== undefined
                          ? lcData.totalSolved
                          : ((stdCp.leetcodeEasy || 0) + (stdCp.leetcodeMedium || 0) + (stdCp.leetcodeHard || 0));
                        const isEndorsedByMe = (sp.endorsements || []).some(
                          (id) => id?.toString() === user?._id?.toString()
                        );

                        return (
                          <tr
                            key={std._id}
                            className={`transition hover:bg-stone-50/70 ${isMe ? 'bg-indigo-50/40 font-medium' : ''}`}
                          >
                            <td className="px-5 py-4 font-black text-stone-900">
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-xs ${std.rank === 1
                                  ? 'bg-amber-100 text-amber-800 font-extrabold'
                                  : std.rank === 2
                                    ? 'bg-stone-200 text-stone-800'
                                    : std.rank === 3
                                      ? 'bg-amber-800/10 text-amber-900'
                                      : 'text-stone-500'
                                  }`}
                              >
                                #{std.rank}
                              </span>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2.5">
                                <UserAvatar src={std.avatarUrl} name={std.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-stone-900 truncate">{std.name}</span>
                                    {isMe && (
                                      <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-1.5 py-0.2 rounded">
                                        You
                                      </span>
                                    )}
                                    {isStdLcVerified && (
                                      <span
                                        className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 shadow-2xs"
                                        title="Verified LeetCode Account"
                                      >
                                        <ShieldCheck className="h-3 w-3 text-emerald-600 shrink-0" />
                                        Verified
                                      </span>
                                    )}
                                    {Boolean(sp.github?.ownershipVerified) && (
                                      <span
                                        className="inline-flex items-center gap-0.5 rounded-md bg-stone-50 border border-stone-200/80 px-1.5 py-0.5 text-[10px] font-bold text-stone-700"
                                        title="Verified GitHub Account"
                                      >
                                        <GithubIcon className="h-3 w-3" />
                                        GitHub
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-stone-500 truncate">
                                    {sp.college || 'Developer'} {sp.degree && `• ${sp.degree}`}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex flex-wrap gap-1 max-w-[220px]">
                                {(sp.skills || []).slice(0, 3).map((sk, idx) => (
                                  <span
                                    key={idx}
                                    className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700"
                                  >
                                    {sk}
                                  </span>
                                ))}
                                {(sp.skills || []).length > 3 && (
                                  <span className="text-[10px] text-stone-400">
                                    +{sp.skills.length - 3}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-5 py-4 text-center font-bold text-stone-800">
                              <div className="inline-flex flex-col items-center">
                                <div className="inline-flex items-center justify-center gap-1">
                                  <span className={arenaPeriod === 'weekly' ? 'text-[#15803D]' : ''}>
                                    {arenaPeriod === 'weekly' ? `+${std.weeklySolved || 0}` : lcTotal}
                                  </span>
                                  {isStdLcVerified && (
                                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" title="Verified stats from LeetCode" />
                                  )}
                                </div>
                                {arenaPeriod === 'weekly' && (
                                  <span className="text-[10px] font-medium text-stone-400">
                                    {lcTotal} total
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-5 py-4 text-center font-bold text-stone-800">
                              {arenaPeriod === 'weekly' ? (
                                <div>
                                  <span className="text-[#15803D]">+{std.weeklyProjects || 0}</span>
                                  <span className="block text-[10px] font-medium text-stone-400">
                                    {(sp.projects || []).length} total
                                  </span>
                                </div>
                              ) : (
                                (sp.projects || []).length
                              )}
                            </td>

                            <td className="px-5 py-4 text-right font-extrabold text-emerald-800">
                              {arenaPeriod === 'weekly' ? (
                                <div>
                                  <span className="text-[#15803D]">+{std.weeklyXP || 0} XP</span>
                                  <span className="block text-[10px] font-medium text-stone-400">
                                    {t('arena.allTimeXp', 'All-Time XP')}: {std.allTimeXP ?? sp.arenaScore ?? 0}
                                  </span>
                                </div>
                              ) : (
                                `${std.allTimeXP ?? sp.arenaScore ?? 0} XP`
                              )}
                            </td>

                            <td className="px-5 py-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => setPeerPortfolioModal(std)}
                                  className="rounded-lg bg-stone-100 hover:bg-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 transition"
                                >
                                  Portfolio
                                </button>

                                {!isMe && (
                                  <>
                                    <button
                                      onClick={() => handleEndorse(std._id)}
                                      disabled={endorsingId === std._id}
                                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition flex items-center gap-1 ${isEndorsedByMe
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-rose-50 hover:bg-rose-100 text-rose-600'
                                        }`}
                                      title="Endorse peer (+15 XP)"
                                    >
                                      <Heart className={`h-3 w-3 ${isEndorsedByMe ? 'fill-rose-600' : ''}`} />
                                      <span>{(sp.endorsements || []).length}</span>
                                    </button>
                                    <FollowButton targetUserId={std._id} size="xs" />
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="7" className="text-center py-10 text-xs text-stone-400">
                          No students matching your search criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: FRESHER & OPEN JOBS                                       */}
        {/* ================================================================ */}
        {activeTab === 'jobs' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Open Shifts, Internships & Jobs</h2>
                <p className="text-xs text-stone-500">Apply directly or bookmark opportunities to review later.</p>
              </div>
              <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                {filteredJobs.length} Opportunities Live
              </span>
            </div>

            <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1 min-w-0">
              <button
                type="button"
                onClick={() => setBestMatchSort((prev) => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${bestMatchSort
                    ? 'border-emerald-700 bg-emerald-600 text-white shadow-2xs'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
              >
                <Sparkles className={`h-3.5 w-3.5 ${bestMatchSort ? 'text-white' : 'text-emerald-600'}`} />
                <span>{t('matchScore.bestMatchSort', 'Best Match')}</span>
              </button>

              <button
                type="button"
                onClick={() => setWfhOnly((prev) => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${wfhOnly
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
              >
                <Laptop className="h-3.5 w-3.5 text-indigo-600" />
                <span>{t('workMode.wfhFilter', 'Work From Home')}</span>
              </button>

              <button
                type="button"
                onClick={() => setCareerRestartOnly((prev) => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${careerRestartOnly
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t('careerRestart.label', 'Career Restart Friendly')}</span>
              </button>
            </div>

            {jobsLoading ? (
              <JobCardGridSkeleton count={6} />
            ) : filteredJobs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredJobs.map((job) => (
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
                          t('overview.verifiedEmployer', 'Verified Employer'),
                        jobId: j._id,
                      })
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16 rounded-3xl border border-dashed border-stone-200 bg-white">
                <Briefcase className="h-8 w-8 text-stone-300 mx-auto" />
                <p className="mt-2 text-sm font-bold text-stone-700">No open jobs found in your area right now</p>
                <p className="text-xs text-stone-400 mt-1">Check back soon as new shifts and listings are posted daily.</p>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB: MY APPLICATIONS & OFFER NEGOTIATIONS                            */}
        {/* ==================================================================== */}
        {activeTab === 'applications' && (
          <div className="space-y-4">
            {loadingMyApps ? (
              <JobCardGridSkeleton count={4} className="grid grid-cols-1 md:grid-cols-2 gap-4" />
            ) : myApplications.length === 0 ? (
              <EmptyState
                icon={Briefcase}
                title={t('worker.noApplicationsTitle', 'No shift applications yet')}
                description={t(
                  'worker.noApplicationsDesc',
                  'Browse available shifts and apply directly with one tap.'
                )}
                actionLabel={t('student.opportunitiesTab', 'Opportunities')}
                onAction={() => setActiveTab('jobs')}
                className="rounded-xl border border-dashed border-slate-200/80 bg-white"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myApplications.map((app) => {
                  const empName =
                    app.employer?.employerProfile?.companyName ||
                    app.employer?.name ||
                    t('overview.verifiedEmployer', 'Verified Employer');
                  const empId = app.employer?._id || app.employer;
                  const isCancelledSafely = app.status === 'cancelled_safety';
                  const isConfirmed = app.status === 'accepted' || app.status === 'completed';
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
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {app.job?.title || app.job?.requiredSkill || t('common.openStatus', 'Open')}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {empName} • ₹{app.job?.dailyWage?.toLocaleString('en-IN') || '—'}
                              {t('common.perDayShort', '/day')}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize shrink-0 ${isCancelledSafely
                                ? 'bg-emerald-50 border border-emerald-200 text-[#15803D]'
                                : app.status === 'completed'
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
                              : t(`common.${app.status}`, app.status)}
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
                        <OfferSummaryBlock application={app} viewerRole="applicant" />
                        <ApplicationPipelineStepper
                          pipelineStage={app.pipelineStage}
                          status={app.status}
                          interviewDetails={app.interviewDetails}
                          className="mt-2.5"
                        />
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
                                <Edit3 className="h-3.5 w-3.5" />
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
                                  // Fallback ignored if clipboard blocked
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
                                      jobTitle: app.job?.title || app.job?.requiredSkill || 'Internship / Shift',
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
                          <div className="text-[11px] text-slate-400">
                            {t('common.applied', 'Applied')}: {new Date(app.createdAt).toLocaleDateString('en-IN')}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {(app.status === 'completed' ||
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

        {/* ==================================================================== */}
        {/* TAB: GLOBAL COMMUNITY FEED                                           */}
        {/* ==================================================================== */}
        {activeTab === 'feed' && <GlobalFeedSection onStartChat={handleStartChat} />}

        {/* ==================================================================== */}
        {/* TAB: NOTIFICATIONS                                                   */}
        {/* ==================================================================== */}
        {activeTab === 'notifications' && <NotificationsSection />}

        {/* ==================================================================== */}
        {/* TAB: MESSAGES (1-on-1 Real-Time Chat)                                */}
        {/* ==================================================================== */}
        {activeTab === 'messages' && (
          <ChatSection
            initialRecipientId={chatRecipientId}
            onRecipientHandled={() => setChatRecipientId(null)}
          />
        )}

        {/* ==================================================================== */}
        {/* TAB 4: MY PROFILE                                                    */}
        {/* ==================================================================== */}
        {activeTab === 'profile' && (
          <div className="space-y-5">
            <StudentResumeCard
              user={user}
              updateUser={updateUser}
              onNotify={(type, message) => setBanner({ type, message })}
            />
            <StudentProfileSection
              user={user}
              profile={profile}
              updateUser={updateUser}
              onProfileUpdated={(updatedProfile) => {
                setProfile(updatedProfile);
                fetchLeaderboard();
              }}
              onGoToPortfolio={() => setActiveTab('portfolio')}
              onNotify={(type, message) => setBanner({ type, message })}
            />
          </div>
        )}

        <OfferNegotiationModal
          mode="apply"
          job={applyTargetJob}
          user={user}
          enableResume={true}
          isOpen={Boolean(applyTargetJob)}
          onClose={() => setApplyTargetJob(null)}
          onSubmit={handleModalApplySubmit}
        />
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
          onClose={() => setEmployerSafetyTarget(null)}
          onSubmitted={() => {
            setBanner({
              type: 'success',
              message: t('safety.safetyRatingSuccess', 'Employer safety rating submitted!'),
            });
            fetchMyApplications();
          }}
        />
        <SafetyReportModal
          isOpen={Boolean(safetyReportTarget)}
          reportedUserId={safetyReportTarget?.reportedUserId}
          reportedUserName={safetyReportTarget?.reportedUserName}
          jobId={safetyReportTarget?.jobId}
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
            if (targetAppId) {
              setMyApplications((prev) =>
                prev.map((a) =>
                  String(a._id) === String(targetAppId)
                    ? { ...a, status: 'cancelled_safety', safetyCancelled: true }
                    : a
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
            if (!dispute?.applicationId) return;
            setDisputesByApp((prev) => ({ ...prev, [String(dispute.applicationId)]: dispute }));
          }}
        />
        <PerformanceRatingModal
          target={perfRatingTarget}
          onClose={() => setPerfRatingTarget(null)}
          onNotify={(type, message) => setBanner({ type, message })}
          onSubmitted={(review) => {
            if (!review?.applicationId) return;
            setGivenReviewsByApp((prev) => ({ ...prev, [String(review.applicationId)]: review }));
          }}
        />

        {/* ==================================================================== */}
        {/* MODAL: EDIT PROFILE & CODING STATS                                   */}
        {/* ==================================================================== */}
        {editProfileModal && (
          <ModalPortal onClose={() => setEditProfileModal(false)}>
            <div
              onClick={() => setEditProfileModal(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-2xl rounded-2xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
              >
                <button
                  onClick={() => setEditProfileModal(false)}
                  className="absolute top-6 right-6 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>

                <h3 className="text-lg font-bold text-stone-900 pb-3 border-b border-stone-100">
                  Edit Developer Profile & Stats
                </h3>

                <form onSubmit={handleUpdateProfile} className="mt-5 space-y-4 text-xs sm:text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">College / University</label>
                      <CollegeAutocompleteSelector
                        value={profileForm.college}
                        onChange={(selected) => {
                          if (typeof selected === 'string') {
                            setProfileForm({ ...profileForm, college: selected });
                          } else if (selected) {
                            setProfileForm({
                              ...profileForm,
                              college: selected.name || '',
                              collegeState: selected.state || '',
                              university: selected.university || '',
                            });
                          } else {
                            setProfileForm({
                              ...profileForm,
                              college: '',
                              collegeState: '',
                              university: '',
                            });
                          }
                        }}
                        required={false}
                      />
                    </div>
                    {/* Program Category */}
                    <div>
                      <CustomSelect
                        label="Program Category"
                        value={editCategory}
                        onChange={(cat) => {
                          const firstDeg = DEGREE_CATEGORIES[cat][0];
                          setEditCategory(cat);
                          setEditDegreeTitle(firstDeg);
                          setEditSpecialization(getSpecializationsForDegree(firstDeg)[0]);
                        }}
                        options={ALL_CATEGORIES.map((cat) => ({ value: cat, label: cat }))}
                        placeholder={t('student.selectCategoryPlaceholder', 'Select Category')}
                      />
                    </div>
                  </div>

                  {/* Degree & Specialization */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <CustomSelect
                        label={t('profile.degreeQualification', 'Degree / Qualification')}
                        value={editDegreeTitle}
                        onChange={(deg) => {
                          setEditDegreeTitle(deg);
                          setEditSpecialization(getSpecializationsForDegree(deg)[0]);
                        }}
                        options={(DEGREE_CATEGORIES[editCategory] || []).map((deg) => ({
                          value: deg,
                          label: deg,
                        }))}
                        placeholder={t('student.selectDegreePlaceholder', 'Select Degree')}
                      />
                    </div>
                    <div>
                      <CustomSelect
                        label={t('profile.specializationBranch', 'Specialization / Branch')}
                        value={editSpecialization}
                        onChange={(sp) => setEditSpecialization(sp)}
                        options={getSpecializationsForDegree(editDegreeTitle).map((sp) => ({
                          value: sp,
                          label: sp,
                        }))}
                        placeholder={t('student.selectSpecPlaceholder', 'Select Specialization')}
                      />
                    </div>
                  </div>

                  {/* Live degree preview */}
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 py-2 px-3">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide shrink-0">{t('student.previewLabel', 'Preview:')}</span>
                    <span className="text-xs font-medium text-emerald-900 leading-tight">
                      {formatDegreeDisplay(editDegreeTitle, editSpecialization)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <CustomSelect
                        label={t('profile.graduationYear', 'Graduation Year')}
                        value={profileForm.graduationYear}
                        onChange={(yr) => setProfileForm({ ...profileForm, graduationYear: yr })}
                        options={[
                          { value: '', label: t('student.selectYearPlaceholder', 'Select year') },
                          ...GRADUATION_YEARS.map((yr) => ({ value: String(yr), label: String(yr) })),
                        ]}
                        placeholder={t('student.selectYearPlaceholder', 'Select year')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.cgpaLabel', 'CGPA / Percentage')}</label>
                      <input
                        type="text"
                        value={profileForm.cgpa}
                        onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })}
                        placeholder={t('student.cgpaPlaceholder', 'e.g. 8.9 / 10')}
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <CustomSelect
                        label={t('student.availability', 'Availability')}
                        value={profileForm.availability}
                        onChange={(val) => setProfileForm({ ...profileForm, availability: val })}
                        options={AVAILABILITY_SELECT_OPTIONS}
                        size="sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.headlineLabel', 'Headline (max 140 chars)')}</label>
                    <input
                      type="text"
                      maxLength={140}
                      value={profileForm.headline}
                      onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })}
                      placeholder={t('student.headlinePlaceholder', 'e.g. React & Node Developer • Open to Summer Internships')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.techSkillsLabel', 'Tech Skills (comma separated)')}</label>
                    <input
                      type="text"
                      value={profileForm.skills}
                      onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })}
                      placeholder={t('student.techSkillsPlaceholder', 'React, Node.js, Python, TypeScript, MongoDB')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  {/* LeetCode Profile Status in Edit Modal */}
                  <div className="pt-2 border-t border-stone-100">
                    <h4 className="font-bold text-xs text-stone-800 mb-1">{t('student.leetcodeProfileTitle', 'LeetCode Profile')}</h4>
                    {isLcVerifiedOwner && lcUsername ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>Verified Account: @{lcUsername}</span>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-lg border border-emerald-200 shadow-2xs">
                            {totalSolved} Solved
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-600">
                          Ownership is cryptographically verified via your portfolio website link. To refresh problem stats or unlink this account, use the LeetCode card on your main dashboard.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                          <LinkIcon className="h-3.5 w-3.5" />
                          <span>{t('student.portfolioVerifyBadge', 'Portfolio Website Link Verification')}</span>
                        </div>
                        <p className="text-[11px] text-stone-600">
                          To prevent false claims and fake statistics, link and verify your LeetCode handle using your clean portfolio verification link on your student dashboard.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* GitHub Profile Status in Edit Modal */}
                  <div className="pt-2 border-t border-stone-100">
                    <h4 className="font-bold text-xs text-stone-800 mb-1">{t('student.githubProfileTitle', 'GitHub Profile')}</h4>
                    {isGhVerifiedOwner && ghUsername ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>Verified Account: @{ghUsername}</span>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-lg border border-emerald-200 shadow-2xs">
                            {ghPublicRepos} Repos · {ghTotalStars} Stars
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-600">
                          Ownership is verified via GitHub Website link or LeetCode cross-link. To refresh stats or unlink this account, use the GitHub card on your main dashboard.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                          <LinkIcon className="h-3.5 w-3.5" />
                          <span>{t('student.portfolioVerifyBadge', 'Portfolio Website Link Verification')}</span>
                        </div>
                        <p className="text-[11px] text-stone-600">
                          To prevent false claims and fake statistics, link and verify your GitHub handle using your clean portfolio verification link on your student dashboard.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* External URLs */}
                  <div className="pt-2 border-t border-stone-100 space-y-2.5">
                    <h4 className="font-bold text-xs text-stone-800">{t('student.externalLinksTitle', 'External Links (+10 XP for LinkedIn)')}</h4>
                    <p className="text-[10px] text-stone-400">{t('student.githubAntiCheatNote', 'GitHub is now linked via the 2-step verified card on your dashboard (anti-cheat).')}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="url"
                        value={profileForm.linkedinUrl}
                        onChange={(e) => setProfileForm({ ...profileForm, linkedinUrl: e.target.value })}
                        placeholder="https://linkedin.com/in/..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="url"
                        value={profileForm.hackerrankUrl}
                        onChange={(e) => setProfileForm({ ...profileForm, hackerrankUrl: e.target.value })}
                        placeholder="https://hackerrank.com/..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs"
                      />
                      <input
                        type="url"
                        value={profileForm.resumeUrl}
                        onChange={(e) => setProfileForm({ ...profileForm, resumeUrl: e.target.value })}
                        placeholder={t('student.resumePdfUrlPlaceholder', 'Resume PDF URL (Google Drive / Cloudinary)')}
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setEditProfileModal(false)}
                      className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 rounded-xl bg-emerald-800 hover:bg-emerald-900 py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
                    >
                      {submitting ? 'Saving...' : 'Save & Recalculate XP'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </ModalPortal>
        )}

        {/* ==================================================================== */}
        {/* MODAL: ADD PROJECT                                                   */}
        {/* ==================================================================== */}
        {addProjectModal && (
          <ModalPortal onClose={() => setAddProjectModal(false)}>
            <div
              onClick={() => setAddProjectModal(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-lg rounded-2xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
              >
                <button
                  onClick={() => setAddProjectModal(false)}
                  className="absolute top-6 right-6 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>

                <h3 className="text-base font-bold text-stone-900 pb-3 border-b border-stone-100">
                  Add Shipped Project (+50 Arena XP)
                </h3>

                <form onSubmit={handleAddProject} className="mt-4 space-y-3.5 text-xs sm:text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Project Title *</label>
                    <input
                      type="text"
                      required
                      value={projectForm.title}
                      onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                      placeholder={t('student.projectTitlePlaceholder', 'e.g. Distributed Task Queue')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.descriptionLabel', 'Description')}</label>
                    <textarea
                      rows={3}
                      value={projectForm.description}
                      onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                      placeholder={t('student.descriptionPlaceholder', 'Key architecture decisions, results, or problem solved...')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.techStackLabel', 'Tech Stack (comma separated)')}</label>
                    <input
                      type="text"
                      value={projectForm.techStack}
                      onChange={(e) => setProjectForm({ ...projectForm, techStack: e.target.value })}
                      placeholder={t('student.techStackPlaceholder', 'React, Node.js, Redis, Docker, Tailwind')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.githubRepoUrlLabel', 'GitHub Repo URL')}</label>
                      <input
                        type="url"
                        value={projectForm.repoUrl}
                        onChange={(e) => setProjectForm({ ...projectForm, repoUrl: e.target.value })}
                        placeholder="https://github.com/..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.liveUrlOptionalLabel', 'Live URL (optional)')}</label>
                      <input
                        type="url"
                        value={projectForm.liveUrl}
                        onChange={(e) => setProjectForm({ ...projectForm, liveUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <div className="pt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setAddProjectModal(false)}
                      className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 rounded-xl bg-emerald-800 hover:bg-emerald-900 py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
                    >
                      {submitting ? 'Publishing...' : 'Add Project'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </ModalPortal>
        )}

        {/* ==================================================================== */}
        {/* MODAL: ADD ACHIEVEMENT                                               */}
        {/* ==================================================================== */}
        {addAchievementModal && (
          <ModalPortal
            onClose={() => {
              setAchievementFile(null);
              setAddAchievementModal(false);
            }}
          >
            <div
              onClick={() => {
                setAchievementFile(null);
                setAddAchievementModal(false);
              }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-md rounded-2xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
              >
                <button
                  onClick={() => setAddAchievementModal(false)}
                  className="absolute top-6 right-6 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>

                <h3 className="text-base font-bold text-stone-900 pb-3 border-b border-stone-100">
                  Add Certification / Hackathon (+30 Arena XP)
                </h3>

                <form onSubmit={handleAddAchievement} className="mt-4 space-y-3.5 text-xs sm:text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Title *</label>
                    <input
                      type="text"
                      required
                      value={achievementForm.title}
                      onChange={(e) => setAchievementForm({ ...achievementForm, title: e.target.value })}
                      placeholder={t('student.awardTitlePlaceholder', 'e.g. Winner - Smart India Hackathon 2025')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.issuerOrgLabel', 'Issuer / Organization')}</label>
                    <input
                      type="text"
                      value={achievementForm.issuer}
                      onChange={(e) => setAchievementForm({ ...achievementForm, issuer: e.target.value })}
                      placeholder={t('student.issuerOrgPlaceholder', 'e.g. AWS, HackerRank, College')}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.yearLabel', 'Year')}</label>
                      <input
                        type="text"
                        value={achievementForm.year}
                        onChange={(e) => setAchievementForm({ ...achievementForm, year: e.target.value })}
                        placeholder="2025"
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">{t('student.credentialUrlLabel', 'Credential URL')}</label>
                      <input
                        type="url"
                        value={achievementForm.credentialUrl}
                        onChange={(e) => setAchievementForm({ ...achievementForm, credentialUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2 text-xs text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <div>
                    <FileDropzone
                      compact
                      file={achievementFile}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      maxSizeMB={5}
                      uploading={submitting}
                      label={t('fileUpload.uploadCertificate', 'Upload Certificate File (Optional)')}
                      onFileSelect={setAchievementFile}
                      onRemove={() => setAchievementFile(null)}
                    />
                  </div>

                  <div className="pt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAchievementFile(null);
                        setAddAchievementModal(false);
                      }}
                      className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-600 py-2.5 text-xs font-semibold text-stone-950 shadow-sm disabled:opacity-60"
                    >
                      {submitting ? 'Adding...' : 'Add (+30 XP)'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </ModalPortal>
        )}

        {/* ==================================================================== */}
        {/* MODAL: VIEW PEER PORTFOLIO MODAL                                     */}
        {/* ==================================================================== */}
        {peerPortfolioModal && (
          <ModalPortal onClose={() => setPeerPortfolioModal(null)}>
            <div
              onClick={() => setPeerPortfolioModal(null)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-2xl rounded-2xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90dvh] overflow-y-auto"
              >
                <button
                  onClick={() => setPeerPortfolioModal(null)}
                  className="absolute top-6 right-6 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>

                {/* Header */}
                <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
                  <div className="h-12 w-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg">
                    {peerPortfolioModal.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900">{peerPortfolioModal.name}</h3>
                    <p className="text-xs text-stone-500">
                      {peerPortfolioModal.studentProfile?.college || 'University'} • {peerPortfolioModal.studentProfile?.degree}
                    </p>
                  </div>
                </div>

                {/* Metrics */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80">
                    <span className="block text-base font-extrabold text-amber-800">
                      #{peerPortfolioModal.rank}
                    </span>
                    <span className="text-[10px] text-amber-700 uppercase">{t('student.arenaRankLabel', 'Arena Rank')}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80">
                    <span className="block text-base font-extrabold text-emerald-800">
                      {peerPortfolioModal.studentProfile?.arenaScore || 0} XP
                    </span>
                    <span className="text-[10px] text-emerald-700 uppercase">{t('student.scoreLabel', 'Score')}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <span className="block text-base font-extrabold text-stone-800">
                      {(peerPortfolioModal.studentProfile?.endorsements || []).length}
                    </span>
                    <span className="text-[10px] text-stone-500 uppercase">{t('student.endorsedLabel', 'Endorsed')}</span>
                  </div>
                </div>

                {/* Headline & Skills */}
                {peerPortfolioModal.studentProfile?.headline && (
                  <p className="mt-3 text-xs text-stone-600 italic">
                    &ldquo;{peerPortfolioModal.studentProfile.headline}&rdquo;
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1">
                  {(peerPortfolioModal.studentProfile?.skills || []).map((sk, idx) => (
                    <span key={idx} className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                      {sk}
                    </span>
                  ))}
                </div>

                {/* Coding Links */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap gap-2 text-xs">
                  {Boolean(
                    peerPortfolioModal.studentProfile?.leetcode?.username ||
                    peerPortfolioModal.studentProfile?.codingProfiles?.leetcodeUsername
                  ) && (
                      <a
                        href={`https://leetcode.com/u/${peerPortfolioModal.studentProfile?.leetcode?.username ||
                          peerPortfolioModal.studentProfile?.codingProfiles?.leetcodeUsername
                          }`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg"
                      >
                        <Code2 className="h-3.5 w-3.5 text-amber-600" />
                        <span>
                          LeetCode: @
                          {peerPortfolioModal.studentProfile?.leetcode?.username ||
                            peerPortfolioModal.studentProfile?.codingProfiles?.leetcodeUsername}
                        </span>
                        {Boolean(
                          peerPortfolioModal.studentProfile?.leetcode?.ownershipVerified ||
                          peerPortfolioModal.studentProfile?.codingProfiles?.leetcodeVerified
                        ) && (
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" title={t('student.verifiedOwnerTitle', 'Verified Owner')} />
                          )}
                      </a>
                    )}
                  {Boolean(
                    peerPortfolioModal.studentProfile?.github?.profileUrl ||
                    peerPortfolioModal.studentProfile?.codingProfiles?.githubUrl
                  ) && (
                      <a
                        href={
                          peerPortfolioModal.studentProfile?.github?.profileUrl ||
                          peerPortfolioModal.studentProfile?.codingProfiles?.githubUrl
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold text-stone-800 bg-stone-100 px-2.5 py-1 rounded-lg"
                      >
                        <GithubIcon className="h-3.5 w-3.5" />
                        <span>
                          GitHub
                          {peerPortfolioModal.studentProfile?.github?.username && (
                            <span className="font-normal text-stone-600 ml-1">@{peerPortfolioModal.studentProfile.github.username}</span>
                          )}
                        </span>
                        {Boolean(peerPortfolioModal.studentProfile?.github?.ownershipVerified) && (
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" title="Verified Owner" />
                        )}
                      </a>
                    )}
                  {peerPortfolioModal.studentProfile?.codingProfiles?.linkedinUrl && (
                    <a
                      href={peerPortfolioModal.studentProfile.codingProfiles.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg"
                    >
                      <LinkedinIcon className="h-3.5 w-3.5" /> LinkedIn
                    </a>
                  )}
                  {peerPortfolioModal.studentProfile?.codingProfiles?.resumeUrl && (
                    <a
                      href={peerPortfolioModal.studentProfile.codingProfiles.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg"
                    >
                      <FileText className="h-3.5 w-3.5" /> Resume
                    </a>
                  )}
                </div>

                {/* Shipped Projects */}
                <div className="mt-5 pt-3 border-t border-stone-100">
                  <h4 className="font-bold text-xs text-stone-800 mb-2">Shipped Projects ({(peerPortfolioModal.studentProfile?.projects || []).length})</h4>
                  <div className="space-y-2.5">
                    {(peerPortfolioModal.studentProfile?.projects || []).map((proj) => (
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
                                Demo
                              </a>
                            )}
                          </div>
                        </div>
                        {proj.description && <p className="text-[11px] text-stone-500 mt-1">{proj.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-3 border-t border-stone-100 text-right">
                  <button
                    onClick={() => setPeerPortfolioModal(null)}
                    className="rounded-xl bg-stone-800 text-white text-xs font-semibold px-4 py-2 hover:bg-stone-900 transition"
                  >
                    Close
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
          onNavigateAction={() => setActiveTab('portfolio')}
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
