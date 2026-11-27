import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import FeedbackModal from './FeedbackModal';
import SettingsModal from './SettingsModal';
import { applyAppTheme } from '../utils/theme';
import LanguageSwitcher from './LanguageSwitcher';
import UserAvatar from './UserAvatar';
import { getPublicDisplayName, getPublicAvatar } from '../utils/displayName';
import { useResolvedLocation } from '../utils/locationFormat';
import { toTitleCase } from '../utils/textFormat';
import {
  LogOut,
  Menu,
  X,
  Search,
  MapPin,
  Settings,
  UserCircle2,
  HelpCircle,
  Check,
} from 'lucide-react';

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

  // Sync persisted Light/Dark theme on mount or when user preferences load
  useEffect(() => {
    const saved = user?.preferences?.theme || localStorage.getItem('app_theme') || 'light';
    applyAppTheme(saved);
  }, [user?.preferences?.theme]);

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

  const resolvedLoc = useResolvedLocation(user, 'Location Verified');
  const topBarLocation = resolvedLoc.shortCity || resolvedLoc.label || 'Bengaluru';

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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex font-sans">
      {/* ── Mobile Backdrop ─────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] transition-opacity md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Pure White Left Rail (235px Desktop + Slide-Over Mobile) ────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[235px] flex-col justify-between bg-white border-r border-slate-200/85 shadow-[2px_0_16px_rgba(15,23,42,0.03)] transition-transform duration-200 ease-out
          ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Top: Brand Header */}
        <div className="relative flex h-15 shrink-0 items-center justify-between px-4 border-b border-slate-200/80 bg-white">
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
              {roleMeta.label}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="flex md:hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Middle: Navigation List */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Workspace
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
                    onClick={() => handleSelectTab(tab.id)}
                    className={`group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-all duration-150 ${isActive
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
                        Live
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

        {/* Bottom Rail Footer */}
        <div className="shrink-0 border-t border-slate-200/80 px-3 py-3 space-y-1">
          {hasProfileTab && (
            <button
              type="button"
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

          <button
            type="button"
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
            <span className="flex-1 truncate text-left">Settings</span>
          </button>

          <button
            type="button"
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
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition"
          >
            <LogOut strokeWidth={1.75} className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 truncate text-left">{t('common.logout', 'Logout')}</span>
          </button>

          <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-2 flex items-center gap-2 text-[10.5px] font-medium text-slate-600">
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]" />
            <span className="truncate">Verified Skill Hiring Network</span>
          </div>
        </div>
      </aside>

      {/* ── Main Area (Sticky Top Bar + Clean #F8FAFC Workspace) ─────────────── */}
      <div className="flex-1 min-w-0 flex flex-col md:pl-[235px]">
        {/* Sticky Top Utility Bar */}
        <header className="sticky top-0 z-30 h-15 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.03)] px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Global Search */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="md:hidden rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>

            {onSearchChange && (
              <div className="relative hidden sm:block group">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-700 transition-colors" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder || 'Search workers, skills, shifts...'}
                  className="w-56 lg:w-72 focus:lg:w-80 rounded-lg bg-slate-50/90 border border-slate-200/90 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-emerald-600 focus:ring-3 focus:ring-emerald-500/15 transition-all duration-200"
                />
              </div>
            )}
          </div>

          {/* Center: Location & Live Network Pill */}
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
              Live Network Active
            </span>
          </div>

          {/* Right: Primary Action + Language Switcher + User Chip */}
          <div className="flex items-center gap-2.5 shrink-0">
            {primaryAction}

            <LanguageSwitcher variant="light" />

            <button
              type="button"
              onClick={() => hasProfileTab && handleSelectTab('profile')}
              className="group flex items-center gap-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 pl-1.5 pr-2.5 py-1 transition-all text-left"
              title={hasProfileTab ? t('profile.myProfile', 'My Profile') : getPublicDisplayName(user, 'User')}
            >
              <UserAvatar
                src={getPublicAvatar(user)}
                name={getPublicDisplayName(user, 'User')}
                size="sm"
                className="group-hover:scale-105 transition-transform"
              />
              <div className="hidden sm:block leading-tight max-w-[130px]">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {getPublicDisplayName(user, 'User')}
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
            className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-7 space-y-5 animate-bento-in"
          >
            {children}
          </div>
        </main>
      </div>

      {/* Private Feedback Modal */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      {/* Workspace Settings & Privacy Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onGoToProfile={hasProfileTab ? () => handleSelectTab('profile') : undefined}
      />
    </div>
  );
}
