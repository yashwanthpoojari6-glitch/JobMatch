import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SOCKET_URL } from '../utils/mediaUrl';
import {
  ArrowLeft,
  MapPin,
  GraduationCap,
  Check,
  X,
} from 'lucide-react';
import AuthHeroIllustration from './AuthHeroIllustration';
import LanguageSwitcher from './LanguageSwitcher';

/**
 * AuthSplitLayout — Crisp 50/50 split-screen SaaS auth shell
 * Shared by Login.jsx (mode="login") and Register.jsx (mode="register")
 */
export default function AuthSplitLayout({ mode = 'login', children }) {
  const { t } = useTranslation();
  const [supportOpen, setSupportOpen] = useState(false);

  // Silent non-blocking backend pre-warm ping to reduce cold-start login delays
  useEffect(() => {
    fetch(`${SOCKET_URL}/api/health`, { method: 'GET', cache: 'no-store' }).catch(() => {});
  }, []);

  const modeBadge =
    mode === 'register'
      ? t('common.register', 'REGISTER')
      : t('auth.signIn', 'SIGN IN');

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#F8FAF9] font-sans selection:bg-emerald-600 selection:text-white">
      {/* ================================================================ */}
      {/* LEFT 50%: MINT-IVORY EDITORIAL SHOWCASE PANEL                    */}
      {/* ================================================================ */}
      <aside className="hidden lg:flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#E6F6EE] via-[#F2FAF6] to-[#F8FCFA] border-r border-slate-200/80 px-8 xl:px-12 py-6">
        {/* Atmospheric Architectural Grid + Ambient Mint Depth Orbs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#0F766E0A_1px,transparent_1px),linear-gradient(to_bottom,#0F766E0A_1px,transparent_1px)] [background-size:36px_36px]" />
          <div className="absolute -top-24 -right-20 h-80 w-80 rounded-full bg-emerald-300/25 blur-3xl" />
          <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-teal-200/30 blur-3xl" />
          {/* Subtle Dot-Matrix Accent (Mid-Right Edge) */}
          <div
            className="absolute right-4 top-40 w-16 h-24 opacity-55"
            style={{
              backgroundImage: 'radial-gradient(#10B98155 1.2px, transparent 1.2px)',
              backgroundSize: '11px 11px',
            }}
          />
        </div>

        {/* 1. Top Brand Row */}
        <div className="relative z-10 flex items-center gap-2.5">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <span className="w-7 h-7 rounded-full bg-[#16A34A] text-white font-bold text-xs flex items-center justify-center shadow-xs">
              JM
            </span>
            <span className="text-[17px] font-extrabold text-slate-900 tracking-tight">
              {t('common.appName', 'JobMatch')}
            </span>
          </Link>
          <span className="bg-emerald-100/90 text-emerald-700 border border-emerald-200/70 text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full">
            {modeBadge}
          </span>
        </div>

        {/* 2. Hero Copy Block */}
        <div className="relative z-10 mt-3">
          <div className="inline-flex items-center gap-1.5 bg-[#0F7645] text-white text-[10px] font-bold tracking-wider uppercase px-3 py-1 rounded-full shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            <span>{t('auth.networkPill', 'VERIFIED LOCAL & SKILL HIRING NETWORK')}</span>
          </div>

          <h1 className="text-[28px] xl:text-[33px] font-extrabold text-slate-900 leading-[1.12] tracking-tight mt-2.5 max-w-lg">
            {t('auth.heroTitle', 'Connecting Local Talent & Verified Shifts in Minutes.')}
          </h1>

          <p className="text-[13px] text-slate-600 leading-relaxed mt-2 max-w-lg">
            {t(
              'auth.heroSubtitle',
              'Empowering daily-wage trades and student freshers with direct, zero-broker matchmaking, live GPS dispatch, and verified profiles.'
            )}
          </p>
        </div>

        {/* 3. Center Editorial Vector Illustration with Radial Spotlight */}
        <div className="relative z-10 my-1 flex items-center justify-center max-h-[215px] xl:max-h-[235px]">
          <div
            className="pointer-events-none absolute -inset-x-4 -inset-y-3 rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(255,255,255,0.92) 0%, rgba(167,243,208,0.34) 48%, transparent 76%)',
            }}
          />
          <AuthHeroIllustration />
        </div>

        {/* 4. Two Stacked Feature Highlight Cards */}
        <div className="relative z-10 space-y-2 mt-1">
          <div className="bg-white/90 backdrop-blur-sm border border-slate-200/75 rounded-xl px-3.5 py-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-emerald-300/80 hover:shadow-[0_6px_20px_rgba(6,78,59,0.07)] transition-all flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[12.5px] font-bold text-slate-900 leading-snug">
                {t('auth.featureHyperlocalTitle', 'Hyperlocal Daily-Wage Shifts (<5 km)')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {t('auth.featureHyperlocalDesc', 'Instant matchmaking for electricians, plumbers, masons, and local service pros with live GPS proximity.')}
              </p>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm border border-slate-200/75 rounded-xl px-3.5 py-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-emerald-300/80 hover:shadow-[0_6px_20px_rgba(6,78,59,0.07)] transition-all flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[12.5px] font-bold text-slate-900 leading-snug">
                {t('auth.featureArenaTitle', 'Student & Fresher Arena (Live Leaderboard)')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {t('auth.featureArenaDesc', 'Showcase skills, projects, and connect directly with verified hiring teams.')}
              </p>
            </div>
          </div>
        </div>

        {/* 5. Bottom Trust & Compliance Footer */}
        <div className="relative z-10 mt-3 pt-1">
          <div className="text-[11.5px] font-bold text-slate-800 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{t('auth.statWorkers', '250,000+ Verified Workers')}</span>
            <span className="text-slate-400">•</span>
            <span>{t('auth.statEmployers', '15,000+ Registered Employers')}</span>
            <span className="text-slate-400">•</span>
            <span>{t('auth.statNetworks', 'Bengaluru & National Networks')}</span>
          </div>
          <div className="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>{t('auth.complianceLine', 'Aadhaar Verified • Zero-Broker Matchmaking • ISO 27001 Certified')}</span>
          </div>
        </div>
      </aside>

      {/* ================================================================ */}
      {/* RIGHT 50%: LAYERED ARCHITECTURAL AUTH CARD STAGE                 */}
      {/* ================================================================ */}
      <div className="relative overflow-hidden flex flex-col justify-between min-h-screen bg-gradient-to-b from-[#F8FAF9] via-[#F4F7F6] to-[#EEF3F1]">
        {/* Architectural Dot-Grid Texture + Soft Ambient Depth Glows */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(#0F766E_1px,transparent_1px)] [background-size:20px_20px] opacity-[0.07] [mask-image:radial-gradient(ellipse_70%_65%_at_50%_50%,#000_40%,transparent_100%)]" />
          <div className="absolute top-14 -right-12 w-80 h-80 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="absolute bottom-14 -left-12 w-72 h-72 rounded-full bg-teal-200/20 blur-3xl" />
        </div>

        {/* Top Utility Bar (No Horizontal Clipping) */}
        <header className="relative z-20 flex items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-6 py-3.5 border-b border-slate-200/60 bg-white/70 backdrop-blur-md min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>{t('auth.backToHome', 'Back to home')}</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <div className="shrink-0">
              <LanguageSwitcher variant="light" />
            </div>

            <button
              type="button"
              onClick={() => setSupportOpen((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 hidden sm:inline-flex transition shrink-0 whitespace-nowrap"
            >
              {t('auth.helpSupport', 'Help & Support')}
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 bg-emerald-50/90 border border-emerald-200/80 text-emerald-700 text-[11px] font-medium px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] shrink-0" />
              <span className="hidden xl:inline">{t('auth.allSystemsOperational', 'All systems operational')}</span>
              <span className="xl:hidden">{t('sidebar.live', 'Live')}</span>
            </span>
          </div>
        </header>

        {/* Compact Help & Support Info Popover */}
        {supportOpen && (
          <div className="absolute right-4 sm:right-6 top-14 z-30 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-4 text-xs text-slate-600">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-slate-900">{t('auth.supportTitle', 'JobMatch Support')}</span>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="leading-relaxed">
              {t('auth.supportDesc', 'Need help signing in or verifying your 10-digit mobile number? Contact us at')}{' '}
              <span className="font-semibold text-emerald-700">support@jobmatch.in</span>{' '}
              {t('auth.supportDescAfter', 'or sign in to send private feedback directly to the admin.')}
            </p>
          </div>
        )}

        {/* Center Floating Auth Card + Lower Trust & Capability Strip */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-5">
          {/* Frosted Glass Halo Frame */}
          <div className="w-full max-w-[440px] p-1.5 rounded-[22px] bg-white/55 backdrop-blur-md border border-white/80 shadow-[0_2px_8px_rgba(15,23,42,0.04),0_24px_60px_-15px_rgba(6,78,59,0.14)]">
            <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
              {/* Top Emerald Gradient Bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[#059669] via-[#16A34A] to-[#34D399]" />
              {/* Inner Body */}
              <div className="p-5 sm:p-8">{children}</div>
            </div>
          </div>

          {/* 3-Pill Trust & Capability Strip */}
          <div className="mt-4 max-w-[440px] w-full grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="bg-white/75 backdrop-blur-sm border border-slate-200/70 rounded-lg py-2 px-2.5 text-center text-[10.5px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] leading-snug whitespace-normal">
              {t('auth.trustDualTrack', '🎯 Dual-Track: Students & Trades')}
            </div>
            <div className="bg-white/75 backdrop-blur-sm border border-slate-200/70 rounded-lg py-2 px-2.5 text-center text-[10.5px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] leading-snug whitespace-normal">
              {t('auth.trust4Languages', '🌐 4 Indian Languages')}
            </div>
            <div className="bg-white/75 backdrop-blur-sm border border-slate-200/70 rounded-lg py-2 px-2.5 text-center text-[10.5px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] leading-snug whitespace-normal">
              {t('auth.trustSafetyShield', '🛡️ Two-Way Safety Shield')}
            </div>
          </div>
        </div>

        {/* Bottom Copyright Footer */}
        <footer className="relative z-10 border-t border-slate-200/70 bg-white/45 backdrop-blur-xs py-3 px-6 text-center text-[11px] text-slate-400">
          {t('auth.footerCopyright', '© 2026 JobMatch Inc. • All rights reserved • Privacy Policy • Terms of Service • System Status')}
        </footer>
      </div>
    </div>
  );
}
