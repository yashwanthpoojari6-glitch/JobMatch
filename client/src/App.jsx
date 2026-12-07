import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Loader2 } from 'lucide-react';

import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import NotificationToastStack from './components/NotificationToastStack';
import ColdStartNotice from './components/ColdStartNotice';
import NotFoundPage from './pages/NotFoundPage';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const WorkerDashboard = lazy(() => import('./pages/WorkerDashboard'));
const EmployerDashboard = lazy(() => import('./pages/EmployerDashboard'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const VerifyProfileRedirect = lazy(() => import('./pages/VerifyProfileRedirect'));
const PublicWorkerPass = lazy(() => import('./pages/PublicWorkerPass'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));

const DASHBOARD_ROUTES = {
  worker: '/worker/dashboard',
  employer: '/employer/dashboard',
  student: '/student/dashboard',
  admin: '/admin/dashboard',
};

function GuestOnly({ user, children }) {
  if (user) return <Navigate to={DASHBOARD_ROUTES[user.role] || '/'} replace />;
  return children;
}

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#F8FAFC]">
      <Loader2 className="h-8 w-8 animate-spin text-[#16A34A]" />
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <Loader2 className="h-10 w-10 animate-spin text-[#16A34A]" />
      </div>
    );
  }

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* ---------- Public / Guest-only routes ---------- */}
        <Route
          path="/login"
          element={
            <GuestOnly user={user}>
              <Login key="user" defaultMode="user" />
            </GuestOnly>
          }
        />
        <Route
          path="/admin/login"
          element={
            <GuestOnly user={user}>
              <Login key="admin" defaultMode="admin" />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly user={user}>
              <Register />
            </GuestOnly>
          }
        />

        {/* ---------- Public Verification Route (LeetCode / GitHub Websites) ---------- */}
        <Route path="/verify/:slug" element={<VerifyProfileRedirect />} />

        {/* ---------- Public Worker Digital Work Pass ---------- */}
        <Route path="/worker/:id" element={<PublicWorkerPass />} />

        {/* ---------- Authenticated User Profile / Scorecard View ---------- */}
        <Route
          path="/profile/:userId"
          element={
            <ProtectedRoute allowedRoles={['worker', 'employer', 'student', 'admin']}>
              <UserProfilePage />
            </ProtectedRoute>
          }
        />

        {/* ---------- Worker routes ---------- */}
        <Route
          path="/worker/dashboard"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <WorkerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ---------- Employer routes ---------- */}
        <Route
          path="/employer/dashboard"
          element={
            <ProtectedRoute allowedRoles={['employer']}>
              <EmployerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ---------- Student routes ---------- */}
        <Route
          path="/student/dashboard"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        {/* ---------- Admin routes ---------- */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* ---------- Root redirect ---------- */}
        <Route
          path="/"
          element={
            user ? (
              <Navigate to={DASHBOARD_ROUTES[user.role] || '/login'} replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* ---------- Catch-all 404 ---------- */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const { user } = useAuth();
  const location = useLocation();
  const hideNavbar =
    ['/login', '/admin/login', '/register'].includes(location.pathname) ||
    location.pathname.startsWith('/verify/') ||
    location.pathname.startsWith('/worker/') ||
    location.pathname.startsWith('/profile/') ||
    [
      '/student/dashboard',
      '/worker/dashboard',
      '/employer/dashboard',
      '/admin/dashboard',
    ].includes(location.pathname);

  return (
    <div className="flex min-h-screen flex-col">
      {!hideNavbar && <Navbar />}
      <ColdStartNotice />
      {user && <NotificationToastStack />}
      <main className="flex-1">
        <AppRoutes />
      </main>
    </div>
  );
}
