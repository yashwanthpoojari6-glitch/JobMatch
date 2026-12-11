import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import FeedbackModal from './FeedbackModal';
import SettingsModal from './SettingsModal';
import WorkerWelfareModal from './WorkerWelfareModal';
import { applyAppTheme } from '../utils/theme';
import LanguageSwitcher from './LanguageSwitcher';
import UserAvatar from './UserAvatar';
import GlobalSearchBar from './GlobalSearchBar';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { useResolvedLocation } from '../utils/locationFormat';
import { toTitleCase } from '../utils/textFormat';
import {
  LogOut,
  Menu,
  X,
  MapPin,
  Settings,
  UserCircle2,
  HelpCircle,
  Check,
  Bell,
  ShieldCheck,
} from 'lucide-react';

const BOTTOM_TAB_PRIORITY = [
  'overview',
  'nearby',
  'liveRadar',
  'arena',
  'verifications',
  'feed',
  'messages',
  'notifications',
];

const BOTTOM_TAB_LABELS = {
  overview: 'Overview',
  nearby: 'Shifts',
  liveRadar: 'Radar',
  readyToday: 'Ready',
  arena: 'Arena',
  verifications: 'Verify',
  feed: 'Feed',
  messages: 'Messages',
  notifications: 'Alerts',
  workpass: 'Pass',
  jobs: 'Jobs',
  saved: 'Saved',
  applications: 'Apps',
  users: 'Users',
  feedback: 'Feedback',
};

const ROLE_LABELS = {
  worker: {
    label: 'WORKER',
    labelKey: 'sidebar.roleWorker',
    cls: 'bg-slate-100 border-slate-200 text-slate-700',
  },
  employer: {
    label: 'EMPLOYER',
    labelKey: 'sidebar.roleEmployer',
    cls: 'bg-blue-50 border-blue-200 text-blue-700',
  },
  student: {
    label: 'STUDENT',
    labelKey: 'sidebar.roleStudent',
    cls: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  },
  admin: {
    label: 'ADMIN',
    labelKey: 'sidebar.roleAdmin',
    cls: 'bg-amber-50 border-amber-200 text-amber-800',
  },
};

/**
 * SidebarLayout — Clean Light-Mode Executive SaaS Shell
 * Pure White Left Rail (235px) + Sticky Top Utility Bar + #F8FAFC Bento Canvas
 */
export default function SidebarLayout({
  tabs = [],
  activeTab,
  onTabChange,
  searchValue = '',
  onSearchChange,
  searchPlaceholder,
  primaryAction = null,
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [welfareOpen, setWelfareOpen] = useState(false);

  // Sync persisted Light/Dark theme on mount or when user preferences load
  useEffect(() => {
    const saved = user?.preferences?.theme || localStorage.getItem('app_theme') || 'light';
    applyAppTheme(saved);
  }, [user?.preferences?.theme]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleSelectTab = (tabId) => {
    if (onTabChange) onTabChange(tabId);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleMeta = ROLE_LABELS[user?.role] || ROLE_LABELS.worker;
  const hasProfileTab = tabs.some((tab) => tab.id === 'profile');
  const notifTab = tabs.find((tab) => tab.id === 'notifications');

  const navTabs = tabs.filter((tab) => tab.id !== 'profile');
  const prioritizedBottomTabs = [];
  for (const preferredId of BOTTOM_TAB_PRIORITY) {
    if (prioritizedBottomTabs.length >= 5) break;
    const match = navTabs.find((tItem) => tItem.id === preferredId);
    if (match) prioritizedBottomTabs.push(match);
  }
  for (const fallbackTab of navTabs) {
    if (prioritizedBottomTabs.length >= 5) break;
    if (!prioritizedBottomTabs.some((tItem) => tItem.id === fallbackTab.id)) {
      prioritizedBottomTabs.push(fallbackTab);
    }
  }

  const resolveSearchTargetTab = (kind = 'job') => {
    const tabIds = new Set(tabs.map((item) => item.id));
    if (user?.role === 'worker') {
      if (kind === 'shift' && tabIds.has('liveRadar')) return 'liveRadar';
      if (tabIds.has('nearby')) return 'nearby';
      if (tabIds.has('jobs')) return 'jobs';
    } else if (user?.role === 'student') {
      if (tabIds.has('jobs')) return 'jobs';
      if (tabIds.has('arena')) return 'arena';
    } else if (user?.role === 'employer') {
      if (kind === 'shift' && tabIds.has('liveRadar')) return 'liveRadar';
      if (kind === 'job' && tabIds.has('jobs')) return 'jobs';
      if (tabIds.has('talent')) return 'talent';
      if (tabIds.has('readyToday')) return 'readyToday';
    }
    return null;
  };

  const handleGlobalSearchSubmit = (q) => {
    onSearchChange?.(q);
    const targetTab = resolveSearchTargetTab('submit');
    if (targetTab && activeTab === 'overview') {
      handleSelectTab(targetTab);
    } else {
      setMobileOpen(false);
    }
  };

  const handleGlobalSearchSelectJob = (item, filterTerm) => {
    onSearchChange?.(filterTerm);
    const targetTab = resolveSearchTargetTab(item?.kind === 'shift' ? 'shift' : 'job');
    if (targetTab) {
      handleSelectTab(targetTab);
    } else {
      setMobileOpen(false);
    }
  };

  const resolvedLoc = useResolvedLocation(user, t('common.locationVerified', 'Location Verified'));
  const topBarLocation = resolvedLoc.shortCity || resolvedLoc.label || t('common.locationVerified', 'Location Verified');

  const userSublabel =
    toTitleCase(user?.employerProfile?.companyName) ||
    toTitleCase(user?.studentProfile?.college) ||
    (user?.role === 'worker'
      ? user?.workerProfile?.workerType === 'skilled'
        ? t('worker.skilledTrack', 'Skilled & Technical')
        : t('worker.localTrack', 'Local Daily-Wage')
      : user?.role === 'admin'
        ? t('sidebar.roleAdmin', 'System Admin')
        : '');

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F8FAFC] text-slate-900 flex font-sans">
      {/* ── Mobile Backdrop ─────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] transition-opacity md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Pure White Left Rail (235px Desktop + Slide-Over Mobile Drawer) ──── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 md:w-[235px] flex-col justify-between bg-white border-r border-slate-200/85 shadow-xl md:shadow-[2px_0_16px_rgba(15,23,42,0.03)] transition-transform duration-200 ease-out
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Top: Brand Header */}
        <div className="relative flex h-14 md:h-15 shrink-0 items-center justify-between px-4 border-b border-slate-200/80 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white font-bold text-xs shadow-xs transition-transform duration-200 hover:scale-105">
              JM
            </div>
            <span className="text-[15px] font-extrabold tracking-tight text-slate-900 truncate">
              {t('common.appName', 'JobMatch')}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 ${roleMeta.cls}`}
            >
              {t(roleMeta.labelKey, roleMeta.label)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('sidebar.closeSidebar', 'Close sidebar')}
            className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Middle: Navigation List + Mobile Drawer Quick Utilities */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
          {/* Mobile/Tablet Utilities moved from decluttered mobile top bar */}
          <div className="lg:hidden space-y-2.5 pb-3 border-b border-slate-100">
            <GlobalSearchBar
              value={onSearchChange ? searchValue : undefined}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              onSelectJob={handleGlobalSearchSelectJob}
              onSubmitSearch={handleGlobalSearchSubmit}
              inputClassName="w-full rounded-lg bg-slate-50 border border-slate-200 py-2 pl-8 pr-16 text-base sm:text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-emerald-600"
            />

            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate font-medium">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{topBarLocation}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {t('sidebar.live', 'Live')}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              {primaryAction && <div className="shrink-0">{primaryAction}</div>}
              <LanguageSwitcher variant="light" />
            </div>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {t('sidebar.workspace', 'Workspace')}
            </div>
            <nav className="space-y-1" aria-label="Dashboard navigation">
              {tabs
                .filter((tab) => tab.id !== 'profile')
                .map((tab) => {
                  const TabIcon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const tabTitle = tab.labelKey ? t(tab.labelKey, tab.label) : tab.label;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      title={tabTitle}
                      onClick={() => handleSelectTab(tab.id)}
                      className={`group relative flex w-full min-h-[42px] md:min-h-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-all duration-150 ${isActive
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                        }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-600" />
                      )}
                      {TabIcon && (
                        <TabIcon
                          strokeWidth={1.75}
                          className={`h-4 w-4 shrink-0 transition-colors duration-150 ${isActive
                            ? 'text-emerald-600'
                            : 'text-slate-400 group-hover:text-slate-700'
                            }`}
                        />
                      )}

                      <span className="flex-1 truncate text-left">{tabTitle}</span>

                      {tab.liveDot ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 shrink-0">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          {t('sidebar.live', 'Live')}
                        </span>
                      ) : tab.badge !== undefined && tab.badge !== null ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 transition-colors ${
                            tab.badgeVariant === 'danger'
                              ? 'bg-rose-600 text-white'
                              : isActive
                                ? 'bg-white border border-slate-200 text-slate-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </nav>
          </div>
        </div>

        {/* Bottom Rail Footer */}
        <div className="shrink-0 border-t border-slate-200/80 px-3 py-3 space-y-1">
          {hasProfileTab && (
            <button
              type="button"
              title={t('profile.myProfile', 'My Profile')}
              onClick={() => handleSelectTab('profile')}
              className={`group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${activeTab === 'profile'
                ? 'bg-slate-100 text-slate-900 font-semibold'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
            >
              {activeTab === 'profile' && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-600" />
              )}
              {user?.avatarUrl ? (
                <UserAvatar src={user.avatarUrl} name={user?.name} size="xs" />
              ) : (
                <UserCircle2
                  strokeWidth={1.75}
                  className={`h-4 w-4 shrink-0 transition-colors ${activeTab === 'profile' ? 'text-emerald-600' : 'text-slate-400 group-hover:text-slate-700'
                    }`}
                />
              )}
              <span className="flex-1 truncate text-left">
                {t('profile.myProfile', 'My Profile')}
              </span>
            </button>
          )}

          {(user?.role === 'worker' || user?.role === 'student') && (
            <button
              type="button"
              title={t('welfare.sidebarBtn', 'Benefits & Rights')}
              onClick={() => {
                setWelfareOpen(true);
                setMobileOpen(false);
              }}
              className="group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-emerald-700 hover:bg-emerald-50 transition"
            >
              <ShieldCheck
                strokeWidth={1.75}
                className="h-4 w-4 shrink-0 text-emerald-600"
              />
              <span className="flex-1 truncate text-left">
                {t('welfare.sidebarBtn', 'Benefits & Rights')}
              </span>
            </button>
          )}

          <button
            type="button"
            title={t('sidebar.settings', 'Settings')}
            onClick={() => {
              setSettingsOpen(true);
              setMobileOpen(false);
            }}
            className="group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <Settings
              strokeWidth={1.75}
              className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-700 group-hover:rotate-45 transition-all duration-200"
            />
            <span className="flex-1 truncate text-left">{t('sidebar.settings', 'Settings')}</span>
          </button>

          <button
            type="button"
            title={t('common.feedback', 'Help & Feedback')}
            onClick={() => {
              setFeedbackOpen(true);
              setMobileOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <HelpCircle strokeWidth={1.75} className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 truncate text-left">
              {t('common.feedback', 'Help & Feedback')}
            </span>
          </button>

          <button
            type="button"
            title={t('common.logout', 'Logout')}
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition"
          >
            <LogOut strokeWidth={1.75} className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 truncate text-left">{t('common.logout', 'Logout')}</span>
          </button>

          <div
            title={t('sidebar.verifiedNetwork', 'Verified Skill Hiring Network')}
            className="mt-2 rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-2 flex items-center gap-2 text-[10.5px] font-medium text-slate-600"
          >
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]" />
            <span className="truncate">{t('sidebar.verifiedNetwork', 'Verified Skill Hiring Network')}</span>
          </div>
        </div>
      </aside>

      {/* ── Main Area (Sticky Top Bar + Clean #F8FAFC Workspace) ─────────────── */}
      <div className="flex-1 min-w-0 flex flex-col md:pl-[235px]">
        {/* Sticky Top Utility Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-15 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.03)] px-3.5 sm:px-6 flex items-center justify-between gap-2 min-w-0">
          {/* Left: Mobile Menu + Mobile Brand Logo + Desktop Global Search */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('sidebar.openMenu', 'Open menu')}
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="md:hidden flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white font-bold text-xs shadow-xs">
                JM
              </div>
              <span className="text-sm font-extrabold tracking-tight text-slate-900 truncate">
                {t('common.appName', 'JobMatch')}
              </span>
            </div>

            <GlobalSearchBar
              value={onSearchChange ? searchValue : undefined}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              onSelectJob={handleGlobalSearchSelectJob}
              onSubmitSearch={handleGlobalSearchSubmit}
              containerClassName="hidden lg:block"
            />
          </div>

          {/* Center: Desktop Location & Live Network Pill */}
          <div className="hidden xl:flex items-center gap-2 rounded-full bg-slate-100/90 border border-slate-200/80 px-3 py-1 text-xs text-slate-700">
            {resolvedLoc.mapsUrl ? (
              <a
                href={resolvedLoc.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={
                  resolvedLoc.label
                    ? `${resolvedLoc.label} — ${t('worker.viewOnMap', 'View on Google Maps')}`
                    : t('worker.viewOnMap', 'View on Google Maps')
                }
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 max-w-[190px] truncate transition-colors"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{topBarLocation}</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 max-w-[190px] truncate">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{topBarLocation}</span>
              </span>
            )}
            <span className="h-3 w-px bg-slate-200 mx-0.5" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t('sidebar.liveNetworkActive', 'Live Network Active')}
            </span>
          </div>

          {/* Right: Desktop Primary Action + Language Switcher + Mobile Bell + User Avatar */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-2.5">
              {primaryAction}
              <LanguageSwitcher variant="light" />
            </div>

            {notifTab && (
              <button
                type="button"
                onClick={() => handleSelectTab('notifications')}
                aria-label={t('sidebar.notifications', 'Notifications')}
                className="lg:hidden relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
              >
                <Bell className="h-4 w-4" />
                {notifTab.badge > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {notifTab.badge > 99 ? '99+' : notifTab.badge}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => hasProfileTab && handleSelectTab('profile')}
              className="group flex items-center gap-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 pl-1 pr-1 sm:pr-2.5 py-1 transition-all text-left"
              title={hasProfileTab ? t('profile.myProfile', 'My Profile') : getPublicDisplayName(user, t('common.user', 'User'))}
            >
              <UserAvatar
                src={getPublicAvatar(user)}
                name={getPublicDisplayName(user, t('common.user', 'User'))}
                size="sm"
                className="group-hover:scale-105 transition-transform"
              />
              <div className="hidden sm:block leading-tight max-w-[130px]">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {getPublicDisplayName(user, t('common.user', 'User'))}
                </div>
                {userSublabel && (
                  <div className="text-[10.5px] text-slate-400 truncate">
                    {userSublabel}
                  </div>
                )}
              </div>
            </button>
          </div>
        </header>

        {/* Main Bento Canvas — keyed by activeTab for crisp entrance transition */}
        <main className="flex-1 min-w-0">
          <div
            key={activeTab}
            className="mx-auto max-w-[1440px] w-full min-w-0 px-3.5 py-4 sm:px-6 lg:px-7 pb-24 md:pb-6 space-y-5 animate-bento-in"
          >
            {children}
          </div>
        </main>
      </div>

      {/* ── Fixed Mobile Bottom Navigation Bar ───────────────────────────────── */}
      {prioritizedBottomTabs.length > 0 && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur border-t border-slate-200 px-1.5 py-1 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${prioritizedBottomTabs.length}, minmax(0, 1fr))` }}
        >
          {prioritizedBottomTabs.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            const shortLabel = t(`sidebar.bottomTabs.${tab.id}`, BOTTOM_TAB_LABELS[tab.id] || tab.label);

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-lg px-1 py-1 text-[10.5px] font-semibold transition ${
                  isActive ? 'text-emerald-600 bg-slate-100/80' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  {TabIcon && <TabIcon className="h-4 w-4" />}
                  {tab.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  ) : tab.liveDot ? (
                    <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-emerald-500" />
                  ) : null}
                </div>
                <span className="mt-0.5 truncate max-w-full">{shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Private Feedback Modal */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      {/* Workspace Settings & Privacy Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onGoToProfile={hasProfileTab ? () => handleSelectTab('profile') : undefined}
      />

      {/* Worker Welfare & Rights Modal */}
      <WorkerWelfareModal
        open={welfareOpen}
        onClose={() => setWelfareOpen(false)}
        initialTab={user?.role === 'student' ? 'posh' : 'eshram'}
      />
    </div>
  );
}
