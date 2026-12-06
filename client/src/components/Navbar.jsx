import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import FeedbackModal from './FeedbackModal';
import LanguageSwitcher from './LanguageSwitcher';
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Briefcase,
  User as UserIcon,
  MessageSquarePlus,
} from 'lucide-react';

const roleBadgeColors = {
  worker: 'bg-blue-100 text-blue-700',
  employer: 'bg-emerald-100 text-emerald-700',
  student: 'bg-indigo-100 text-indigo-700',
  admin: 'bg-purple-100 text-purple-700',
};

const roleDashboardPaths = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const canSubmitFeedback =
    user && (user.role === 'worker' || user.role === 'employer' || user.role === 'student');

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/login');
  };

  const dashboardPath = user ? roleDashboardPaths[user.role] : '/';

  return (
    <nav className="glass-nav sticky top-0 z-50">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* ---------- Logo ---------- */}
        <Link
          to={user ? dashboardPath : '/'}
          className="flex items-center gap-2 text-lg font-bold text-stone-900"
        >
          <Briefcase className="h-5 w-5 text-emerald-700" />
          <span className="hidden sm:inline">{t('common.appName', 'JobMatch')}</span>
        </Link>

        {/* ---------- Desktop Nav ---------- */}
        <div className="hidden items-center gap-4 md:flex">
          {/* Vernacular Language Switcher */}
          <LanguageSwitcher variant="light" />

          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('common.dashboard')}
              </Link>

              {canSubmitFeedback && (
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-50"
                  title={t('common.feedbackTooltip', 'Share suggestions or report bugs')}
                >
                  <MessageSquarePlus className="h-4 w-4 text-emerald-700" />
                  {t('common.feedback')}
                </button>
              )}

              <div className="flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1.5">
                <UserIcon className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">
                  {user.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                    roleBadgeColors[user.role]
                  }`}
                >
                  {t(`admin.role${user.role.charAt(0).toUpperCase()}${user.role.slice(1)}`, user.role)}
                </span>
              </div>

              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                {t('common.logout')}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                {t('common.login')}
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                {t('common.register')}
              </Link>
            </>
          )}
        </div>

        {/* ---------- Mobile Hamburger ---------- */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 md:hidden"
          aria-label={t('common.toggleMenu', 'Toggle menu')}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* ---------- Mobile Dropdown ---------- */}
      {menuOpen && (
        <div className="border-t border-stone-100 bg-[#F7F6F2]/95 backdrop-blur-xl px-4 pb-4 pt-2 md:hidden">
          <div className="mb-3 flex items-center justify-between pb-2 border-b border-stone-200/60">
            <span className="text-xs font-semibold text-stone-500">{t('common.languageLabel', 'Language')}:</span>
            <LanguageSwitcher variant="light" />
          </div>

          {user ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5">
                <UserIcon className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">
                  {user.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                    roleBadgeColors[user.role]
                  }`}
                >
                  {t(`admin.role${user.role.charAt(0).toUpperCase()}${user.role.slice(1)}`, user.role)}
                </span>
              </div>

              <Link
                to={dashboardPath}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('common.dashboard')}
              </Link>

              {canSubmitFeedback && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-50 text-left"
                >
                  <MessageSquarePlus className="h-4 w-4 text-emerald-700" />
                  {t('common.feedback')}
                </button>
              )}

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                {t('common.logout')}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-center text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                {t('common.login')}
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl bg-blue-600 px-3 py-2.5 text-center text-sm font-medium text-white transition hover:bg-blue-700"
              >
                {t('common.register')}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* User Feedback Modal */}
      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
      />
    </nav>
  );
}

