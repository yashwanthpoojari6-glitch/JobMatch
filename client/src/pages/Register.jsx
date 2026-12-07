import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import AuthSplitLayout from '../components/AuthSplitLayout';
import OtpInput from '../components/OtpInput';
import { GENDER_OPTIONS } from '../constants/tradeCategories';
import {
  User as UserIcon,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Briefcase,
  Wrench,
  GraduationCap,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';

const ROLE_TABS = [
  { key: 'worker', label: 'Worker', labelKey: 'sidebar.roleWorker', icon: Wrench },
  { key: 'employer', label: 'Employer', labelKey: 'sidebar.roleEmployer', icon: Briefcase },
  { key: 'student', label: 'Student', labelKey: 'sidebar.roleStudent', icon: GraduationCap },
];

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Minimal 4-field onboarding state + Role Switcher
  const [role, setRole] = useState('worker');
  const [gender, setGender] = useState('prefer_not_to_say');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const validateDetails = () => {
    const cleanName = name.trim();
    const cleanPhone = sanitizeIndianPhone(phone);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || cleanName.length < 2) {
      return { err: t('auth.errors.fullNameMin2', 'Please enter your full name (at least 2 characters).') };
    }
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      return { err: t('auth.errors.invalidPhoneIndia', 'Please enter a valid 10-digit Indian mobile number starting with 6–9.') };
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return { err: t('auth.errors.invalidEmail', 'Please enter a valid Gmail / Email address (e.g. name@gmail.com).') };
    }
    if (password.length < 6) {
      return { err: t('auth.errors.passwordMin6Err', 'Password must be at least 6 characters.') };
    }
    return { cleanName, cleanPhone, cleanEmail };
  };

  const handleSendVerificationCode = async (e) => {
    e?.preventDefault();
    if (sendingOtp) return;
    setError('');

    const validated = validateDetails();
    if (validated.err) {
      setError(validated.err);
      return;
    }

    setSendingOtp(true);
    try {
      const res = await API.post('/otp/send', {
        email: validated.cleanEmail,
        phone: validated.cleanPhone,
        purpose: 'signup',
      });
      if (res.data?.success) {
        setStep('otp');
        setOtpCode('');
        setCooldown(res.data.cooldownSeconds || 60);
      }
    } catch (err) {
      if (!err.response) {
        setError(t('auth.errors.backendUnavailable', 'Cannot connect to backend. Please ensure the backend server is running.'));
      } else {
        if (err.response.data?.retryAfterSeconds) {
          setCooldown(err.response.data.retryAfterSeconds);
          setStep('otp');
        }
        setError(err.response.data?.message || t('auth.errors.sendOtpFail', 'Failed to send verification code.'));
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyAndRegister = async (e) => {
    e.preventDefault();
    if (verifying) return;
    setError('');

    const validated = validateDetails();
    if (validated.err) {
      setError(validated.err);
      setStep('details');
      return;
    }

    if (!/^\d{6}$/.test(otpCode)) {
      setError(t('auth.errors.enter6DigitEmailOtp', 'Please enter the 6-digit verification code sent to your email.'));
      return;
    }

    setVerifying(true);
    try {
      const verifyRes = await API.post('/otp/verify', {
        email: validated.cleanEmail,
        code: otpCode,
        purpose: 'signup',
      });
      const verificationToken = verifyRes.data?.verificationToken;
      if (!verificationToken) {
        setError(t('auth.errors.emailVerifyFail', 'Email verification failed. Please try again.'));
        return;
      }

      const regRes = await API.post('/auth/register', {
        role,
        gender,
        name: validated.cleanName,
        phone: validated.cleanPhone,
        email: validated.cleanEmail,
        password,
        verificationToken,
      });

      const { token, ...userData } = regRes.data.data;
      login(userData, token);

      const dashboards = {
        worker: '/worker/dashboard',
        employer: '/employer/dashboard',
        student: '/student/dashboard',
        admin: '/admin/dashboard',
      };
      navigate(dashboards[role] || '/');
    } catch (err) {
      if (!err.response) {
        setError(t('auth.errors.backendUnavailable', 'Cannot connect to backend. Please ensure the backend server is running.'));
      } else {
        setError(err.response.data?.message || t('auth.errors.regFail', 'Verification or registration failed. Please try again.'));
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AuthSplitLayout mode="register">
      {/* Card Brand Header */}
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-full bg-[#16A34A] text-white font-bold text-xs flex items-center justify-center shadow-xs">
          JM
        </span>
        <span className="text-[15px] font-extrabold text-slate-900 tracking-tight">
          {t('common.appName', 'JobMatch')}
        </span>
        <span className="bg-emerald-100/90 text-emerald-700 border border-emerald-200/70 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full">
          {t('common.register', 'REGISTER')}
        </span>
      </div>

      {/* Heading & Subtitle */}
      <h2 className="text-[22px] font-extrabold text-slate-900 tracking-tight mt-3.5">
        {t('auth.registerTitle', 'Create Your Account')}
      </h2>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
        {t('auth.quickSignupNote', 'Quick 30-second signup — complete your profile inside the dashboard anytime.')}
      </p>

      {/* Error Alert */}
      {error && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span className="font-medium leading-snug">{error}</span>
        </div>
      )}

      {/* Step 1: Details OR Step 2: 6-Digit Email OTP */}
      {step === 'details' ? (
        <>
          {/* 3-Tab Role Switcher */}
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = role === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setRole(tab.key);
                    setError('');
                  }}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 whitespace-normal leading-tight text-center rounded-lg px-1.5 sm:px-2 py-2 text-[11px] sm:text-xs transition ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <span>{t(tab.labelKey, tab.label)}</span>
                </button>
              );
            })}
          </div>

          {/* Minimal 4-Field Form */}
          <form onSubmit={handleSendVerificationCode} className="mt-5 space-y-3.5">
            {/* 1. Full Name */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
                {t('auth.fullName', 'FULL NAME')}
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <UserIcon className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                <input
                  data-bare-input="true"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('auth.namePlaceholder', 'e.g. Ramesh Kumar')}
                  required
                  autoFocus
                  className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
                />
              </div>
            </div>

            {/* 2. 10-Digit Mobile Number */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
                {t('auth.phone', '10-DIGIT MOBILE NUMBER')}
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <div className="flex items-center gap-1.5 border-r border-slate-200 pr-2.5 mr-3 py-1 text-xs font-semibold text-slate-700 shrink-0 select-none">
                  <IndiaFlagIcon />
                  <span>{t('common.phonePrefix', 'IN +91')}</span>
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
                  className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
                />
                <Phone className="w-4 h-4 text-slate-400 ml-2.5 shrink-0" />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                <span>{t('auth.strictly10Digits', 'Strictly 10 digits without country code')}</span>
                <span className={phone.length === 10 ? 'text-emerald-600 font-bold' : ''}>
                  {phone.length}/10
                </span>
              </div>
            </div>

            {/* 3. Gmail / Email ID */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
                {t('auth.email', 'GMAIL / EMAIL ID')}
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <Mail className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                <input
                  data-bare-input="true"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.enterEmail', 'e.g. name@gmail.com')}
                  autoComplete="email"
                  required
                  className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
                />
              </div>
            </div>

            {/* 4. Password (min 6 characters) */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
                {t('auth.passwordMin6', 'PASSWORD (MIN 6 CHARACTERS)')}
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                <input
                  data-bare-input="true"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.createPassword', 'Create a strong password')}
                  minLength={6}
                  required
                  className="w-full py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border-0 bg-transparent outline-none focus:outline-none focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 pl-2.5 ml-1 text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 transition"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showPassword ? t('common.hide', 'Hide') : t('common.show', 'Show')}</span>
                </button>
              </div>
            </div>

            {/* 5. Gender (Optional 1-row pill selector) */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">
                {t('gender.label', 'Gender (Optional)')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GENDER_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setGender(opt.key)}
                    className={`min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                      gender === opt.key
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {t(opt.labelKey, opt.fallback)}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Emerald CTA Button */}
            <button
              type="submit"
              disabled={sendingOtp}
              className="w-full mt-5 min-h-[44px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm shadow-[0_4px_14px_rgba(22,163,74,0.28)] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {sendingOtp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('auth.sendingVerificationCode', 'Sending Verification Code…')}</span>
                </>
              ) : (
                <>
                  <span>{t('auth.sendVerificationCode', 'Send Verification Code')}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={handleVerifyAndRegister} className="mt-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{t('auth.otpRequiredTitle', 'Email Verification Required')}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t('auth.otpPrompt', 'Enter the 6-digit code sent to')}{' '}
              <span className="inline-block font-bold text-slate-900 break-words max-w-full">
                {email.trim().toLowerCase()}
              </span>
            </p>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 block">
              {t('auth.otpCodeLabel', '6-DIGIT VERIFICATION CODE')}
            </label>
            <OtpInput value={otpCode} onChange={setOtpCode} disabled={verifying} />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setStep('details');
                setOtpCode('');
                setError('');
              }}
              disabled={verifying}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t('auth.editEmail', 'Edit Email')}</span>
            </button>

            {cooldown > 0 ? (
              <span className="font-medium text-slate-500">{t('auth.resendInSeconds', { seconds: cooldown, defaultValue: `Resend code in ${cooldown}s` })}</span>
            ) : (
              <button
                type="button"
                onClick={handleSendVerificationCode}
                disabled={sendingOtp || verifying}
                className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline disabled:opacity-60"
              >
                {sendingOtp ? t('auth.sendingShort', 'Sending…') : t('auth.resendCode', 'Resend Code')}
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={verifying || otpCode.length < 6}
            className="w-full min-h-[44px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm shadow-[0_4px_14px_rgba(22,163,74,0.28)] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {verifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('auth.creatingAccount', 'Creating Account…')}</span>
              </>
            ) : (
              <>
                <span>{t('auth.verifyAndCreateAccount', 'Verify & Create Account')}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      {/* Bottom Link */}
      <div className="text-xs text-slate-500 text-center mt-4">
        {t('auth.haveAccount', 'Already have an account?')}{' '}
        <Link to="/login" className="font-bold text-[#16A34A] hover:text-[#15803D] hover:underline">
          {t('auth.signIn', 'Sign in')}
        </Link>
      </div>

      {/* Hairline Security Micro-Line */}
      <div className="border-t border-slate-100 mt-4 pt-3.5 text-center text-[10px] text-slate-400">
        {t('auth.securityMicroLine', 'Secure 256-bit SSL • Verified Local & Skill Hiring Network • Terms & Privacy')}
      </div>
    </AuthSplitLayout>
  );
}
