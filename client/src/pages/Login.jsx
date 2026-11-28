import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import AuthSplitLayout from '../components/AuthSplitLayout';
import {
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  Smartphone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

const IndiaFlagIcon = () => (
  <svg viewBox="0 0 21 15" className="w-4 h-3 rounded-[2px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.12)]" aria-hidden="true">
    <rect width="21" height="5" fill="#FF9933" />
    <rect y="5" width="21" height="5" fill="#FFFFFF" />
    <rect y="10" width="21" height="5" fill="#138808" />
    <circle cx="10.5" cy="7.5" r="1.7" fill="none" stroke="#000080" strokeWidth="0.6" />
  </svg>
);

const sanitizeIndianPhone = (raw) => {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
};

export default function Login({ defaultMode = 'user' }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // 'mobile' | 'email' | 'admin'
  const [loginTab, setLoginTab] = useState(defaultMode === 'admin' ? 'admin' : 'mobile');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  useEffect(() => {
    if (!loading) return undefined;
    const timer = setTimeout(() => {
      setWakingServer(true);
    }, 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  const navigateToDashboard = (role) => {
    const dashboards = {
      worker: '/worker/dashboard',
      employer: '/employer/dashboard',
      student: '/student/dashboard',
      admin: '/admin/dashboard',
    };
    navigate(dashboards[role] || '/');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!password.trim()) {
      setError('Please enter your password.');
      return;
    }

    let payload = null;

    if (loginTab === 'mobile') {
      const cleanPhone = sanitizeIndianPhone(phone);
      if (!/^\d{10}$/.test(cleanPhone)) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
      payload = { phone: cleanPhone, password };
    } else if (loginTab === 'email') {
      const cleanEmail = email.trim();
      if (!cleanEmail) {
        setError('Please enter your Gmail / Email ID.');
        return;
      }
      // Supports both standard email login and Master Admin email/username login
      if (cleanEmail.includes('@')) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail.toLowerCase())) {
          setError('Please enter a valid email address (e.g. name@gmail.com).');
          return;
        }
        payload = { email: cleanEmail.toLowerCase(), password };
      } else {
        payload = { name: cleanEmail, password };
      }
    } else {
      // Master Admin Login tab
      const cleanAdmin = adminName.trim();
      if (!cleanAdmin) {
        setError('Please enter your Admin Name or Email.');
        return;
      }
      payload = cleanAdmin.includes('@')
        ? { email: cleanAdmin.toLowerCase(), password }
        : { name: cleanAdmin, password };
    }

    setLoading(true);
    try {
      const res = await API.post('/auth/login', payload);
      const { token, ...userData } = res.data.data;
      login(userData, token);
      navigateToDashboard(userData.role);
    } catch (err) {
      if (!err.response) {
        setError('Cannot connect to backend. Please ensure the backend server is running.');
      } else {
        setError(err.response.data?.message || 'Invalid credentials. Please check and try again.');
      }
    } finally {
      setLoading(false);
      setWakingServer(false);
    }
  };

  return (
    <AuthSplitLayout mode="login">
      {/* Card Brand Header */}
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-full bg-[#16A34A] text-white font-bold text-xs flex items-center justify-center shadow-xs">
          JM
        </span>
        <span className="text-[15px] font-extrabold text-slate-900 tracking-tight">
          {t('common.appName', 'JobMatch')}
        </span>
        <span className="bg-emerald-100/90 text-emerald-700 border border-emerald-200/70 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full">
          {loginTab === 'admin' ? t('auth.adminAccess', 'ADMIN') : t('auth.signIn', 'SIGN IN')}
        </span>
      </div>

      {/* Heading & Subtitle */}
      <h2 className="text-[22px] font-extrabold text-slate-900 tracking-tight mt-3.5">
        {loginTab === 'admin' ? 'Admin Governance Sign In' : t('auth.loginTitle', 'Welcome Back')}
      </h2>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
        {loginTab === 'admin'
          ? 'Sign in with your Master Administrator credentials.'
          : 'Sign in with your 10-digit mobile number or Gmail ID to enter your workspace.'}
      </p>

      {/* Error Alert */}
      {error && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span className="font-medium leading-snug">{error}</span>
        </div>
      )}

      {/* Segmented Login Method Switcher (Mobile Number / Gmail / Email ID) */}
      {loginTab !== 'admin' && (
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setLoginTab('mobile');
              setError('');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs sm:text-sm transition ${
              loginTab === 'mobile'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <Smartphone className={`h-3.5 w-3.5 shrink-0 ${loginTab === 'mobile' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>Mobile Number</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginTab('email');
              setError('');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs sm:text-sm transition ${
              loginTab === 'email'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <Mail className={`h-3.5 w-3.5 shrink-0 ${loginTab === 'email' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>{t('auth.email', 'Gmail / Email ID')}</span>
          </button>
        </div>
      )}

      {/* Sign In Form */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {loginTab === 'mobile' && (
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
              {t('auth.phone', '10-DIGIT MOBILE NUMBER')}
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
              <div className="flex items-center gap-1.5 border-r border-slate-200 pr-2.5 mr-3 py-1 text-xs font-semibold text-slate-700 shrink-0 select-none">
                <IndiaFlagIcon />
                <span>IN +91</span>
              </div>
              <input
                data-bare-input="true"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(sanitizeIndianPhone(e.target.value))}
                placeholder="9876543210"
                required
                autoFocus
                className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
              />
              <Phone className="w-4 h-4 text-slate-400 ml-2.5 shrink-0" />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
              <span>Strictly 10 digits without country code</span>
              <span className={phone.length === 10 ? 'text-emerald-600 font-bold' : ''}>
                {phone.length}/10
              </span>
            </div>
          </div>
        )}

        {loginTab === 'email' && (
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
              {t('auth.email', 'GMAIL / EMAIL ID')}
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
              <Mail className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
              <input
                data-bare-input="true"
                type="text"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.enterEmail', 'e.g. name@gmail.com')}
                required
                autoFocus
                className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
              />
            </div>
          </div>
        )}

        {loginTab === 'admin' && (
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
              ADMIN USERNAME OR EMAIL
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
              <UserIcon className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
              <input
                data-bare-input="true"
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. MasterAdmin"
                required
                autoFocus
                className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
              />
            </div>
          </div>
        )}

        {/* Password Field */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
            {t('auth.password', 'PASSWORD')}
          </label>
          <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
            <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
            <input
              data-bare-input="true"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.enterPassword', 'Enter your password')}
              required
              className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex items-center gap-1.5 pl-2.5 ml-1 text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 transition"
            >
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
        </div>

        {/* Primary Emerald CTA Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full mt-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm shadow-[0_4px_14px_rgba(22,163,74,0.28)] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{wakingServer ? 'Waking up server...' : 'Signing in...'}</span>
            </>
          ) : (
            <>
              <span>{loginTab === 'admin' ? 'Sign In as Admin' : 'Sign In to JobMatch'}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {/* Bottom Links */}
      <div className="text-xs text-slate-500 text-center mt-4 flex flex-col gap-1.5">
        <div>
          {t('auth.noAccount', "Don't have an account?")}{' '}
          <Link to="/register" className="font-bold text-[#16A34A] hover:text-[#15803D] hover:underline">
            Create account
          </Link>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoginTab((prev) => (prev === 'admin' ? 'mobile' : 'admin'));
            setError('');
          }}
          className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 transition"
        >
          <ShieldCheck className="h-3 w-3" />
          <span>{loginTab === 'admin' ? 'Back to User Sign In' : t('auth.adminAccess', 'Admin Access')}</span>
        </button>
      </div>

      {/* Hairline Security Micro-Line */}
      <div className="border-t border-slate-100 mt-4 pt-3.5 text-center text-[10px] text-slate-400">
        Secure 256-bit SSL • Verified Local &amp; Skill Hiring Network • Terms &amp; Privacy
      </div>
    </AuthSplitLayout>
  );
}
