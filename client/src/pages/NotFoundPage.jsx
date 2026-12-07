import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, LayoutDashboard, LogIn, Compass } from 'lucide-react';

const DASHBOARD_BY_ROLE = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

export default function NotFoundPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const dashboardPath = user ? DASHBOARD_BY_ROLE[user.role] || '/login' : '/login';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xl text-center space-y-5">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#059669] text-white font-extrabold text-xl shadow-md">
            JM
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-extrabold text-emerald-700">
            <Compass className="h-3.5 w-3.5" />
            404
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            {t('common.errors.notFoundTitle', 'Page Not Found')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {t(
              'common.errors.notFoundDesc',
              "The page you're looking for doesn't exist or may have been moved."
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          {user ? (
            <Link
              to={dashboardPath}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>{t('common.errors.goDashboardBtn', 'Go to Dashboard')}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition"
            >
              <LogIn className="h-4 w-4" />
              <span>{t('common.errors.backHomeSignInBtn', 'Back to Home / Sign In')}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 transition"
          >
            <ArrowLeft className="h-4 w-4 text-slate-500" />
            <span>{t('common.back', 'Back')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
